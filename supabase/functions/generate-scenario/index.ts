import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkAiQuota, incrementAiQuota, aiQuotaExceededResponse } from "../_shared/planLimits.ts";
import { buildSystemPrompt, buildReviewPrompt, numberObjectives, extractJson, isProblemType, DEFAULT_PROBLEM_TYPE, type ProblemTypeId, type GenerationOptions } from "../_shared/problemTypes.ts";
import { sortProviderKeys } from "../_shared/aiProviders.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const PROVIDER_ENDPOINTS: Record<string, { url: string; format: string; defaultModel: string }> = {
  openai: { url: "https://api.openai.com/v1/chat/completions", format: "openai", defaultModel: "gpt-4o-mini" },
  groq: { url: "https://api.groq.com/openai/v1/chat/completions", format: "openai", defaultModel: "llama-3.3-70b-versatile" },
  anthropic: { url: "https://api.anthropic.com/v1/messages", format: "anthropic", defaultModel: "claude-sonnet-5-5" },
  openrouter: { url: "https://openrouter.ai/api/v1/chat/completions", format: "openai", defaultModel: "google/gemini-2.5-flash" },
  google: { url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", format: "openai", defaultModel: "gemini-2.5-flash" },
};

interface AIMsg { role: string; content: string; }
interface AIResult { content: string; provider: string; model: string; tokens_input: number; tokens_output: number; }

async function callExternalProvider(provider: string, apiKey: string, messages: AIMsg[]): Promise<AIResult | null> {
  const c = PROVIDER_ENDPOINTS[provider];
  if (!c) return null;
  try {
    console.log(`[AI] Trying ${provider}`);
    if (c.format === "anthropic") {
      const sys = messages.find(m => m.role === "system");
      const res = await fetch(c.url, { method: "POST", headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "Content-Type": "application/json" }, body: JSON.stringify({ model: c.defaultModel, max_tokens: 16000, system: sys?.content || "", messages: messages.filter(m => m.role !== "system") }) });
      if (!res.ok) { console.error(`[AI] ${provider} ${res.status}:`, await res.text()); return null; }
      const d = await res.json();
      const content = (d.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("") || null;
      if (!content) console.error("[AI] anthropic empty text; stop_reason:", d.stop_reason, "blocks:", (d.content || []).map((b: any) => b.type));
      if (d.stop_reason === "max_tokens") console.error("[AI] anthropic output truncated (max_tokens)");
      if (!content) return null;
      return { content, provider, model: c.defaultModel, tokens_input: d.usage?.input_tokens ?? 0, tokens_output: d.usage?.output_tokens ?? 0 };
    }
    const res = await fetch(c.url, { method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: c.defaultModel, messages }) });
    if (!res.ok) { console.error(`[AI] ${provider} ${res.status}:`, await res.text()); return null; }
    const d = await res.json();
    const content = d.choices?.[0]?.message?.content || null;
    if (!content) return null;
    return { content, provider, model: c.defaultModel, tokens_input: d.usage?.prompt_tokens ?? 0, tokens_output: d.usage?.completion_tokens ?? 0 };
  } catch (e) { console.error(`[AI] ${provider} error:`, e); return null; }
}

async function callAIWithFallback(adminClient: any, lovableKey: string | undefined, messages: AIMsg[], validate?: (content: string) => void): Promise<AIResult> {
  const { data: keysRaw } = await adminClient.from("ai_provider_keys").select("provider, api_key, is_active").eq("is_active", true).order("updated_at", { ascending: false });
  const keys = sortProviderKeys(keysRaw);
  for (const pk of (keys || [])) {
    if (!pk.api_key) continue;
    const r = await callExternalProvider(pk.provider, pk.api_key, messages);
    if (r) {
      if (validate) { try { validate(r.content); } catch (e) { console.error(`[AI] ${pk.provider} returned unusable output, trying next:`, (e as Error).message); continue; } }
      console.log(`[AI] Success: ${pk.provider}`); return r;
    }
  }
  if (!lovableKey) throw { status: 500, message: "Nenhum provedor de IA configurado. Peça ao administrador para cadastrar uma chave em Admin > API Keys IA." };
  console.log("[AI] Using Lovable AI fallback");
  const model = "google/gemini-3-flash-preview";
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${lovableKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ model, messages }) });
  if (!res.ok) { const t = await res.text(); console.error("[AI] Lovable error:", res.status, t); if (res.status === 429) throw { status: 429, message: "Rate limit exceeded." }; if (res.status === 402) throw { status: 402, message: "Payment required." }; throw { status: 500, message: "AI error" }; }
  const d = await res.json();
  return { content: d.choices?.[0]?.message?.content || "", provider: "lovable", model, tokens_input: d.usage?.prompt_tokens ?? 0, tokens_output: d.usage?.completion_tokens ?? 0 };
}

const COST_PER_1M: Record<string, { input: number; output: number }> = {
  "gpt-4o-mini": { input: 0.15, output: 0.60 },
  "llama-3.3-70b-versatile": { input: 0.59, output: 0.79 },
  "claude-sonnet-5-5": { input: 3.0, output: 15.0 },
  "google/gemini-2.5-flash": { input: 0.15, output: 0.60 },
  "gemini-2.5-flash": { input: 0.15, output: 0.60 },
  "google/gemini-3-flash-preview": { input: 0.15, output: 0.60 },
};

function estimateCost(model: string, tokensIn: number, tokensOut: number): number {
  const rates = COST_PER_1M[model] || { input: 0.5, output: 1.5 };
  return (tokensIn * rates.input + tokensOut * rates.output) / 1_000_000;
}

async function logAIUsage(adminClient: any, userId: string, aiResult: AIResult, promptType: string) {
  try {
    await adminClient.from("ai_usage_log").insert({
      user_id: userId,
      provider: aiResult.provider,
      model: aiResult.model,
      prompt_type: promptType,
      tokens_input: aiResult.tokens_input,
      tokens_output: aiResult.tokens_output,
      estimated_cost_usd: estimateCost(aiResult.model, aiResult.tokens_input, aiResult.tokens_output),
    });
  } catch (e) {
    console.error("[AI] Failed to log usage:", e);
  }
}

// Resolve the caller's institution regardless of whether they're the
// institution owner, a professor teaching a group, or just a course member —
// this function has no room_id/course_id param, so it can't chain through a
// session like the other AI functions do.
async function resolveCallerInstitutionId(admin: any, callerId: string): Promise<string | null> {
  const { data: owned } = await admin.from("institutions").select("id").eq("owner_id", callerId).maybeSingle();
  if (owned) return owned.id;

  const { data: taught } = await admin.from("groups").select("course_id").eq("professor_id", callerId).not("course_id", "is", null).limit(1).maybeSingle();
  if (taught?.course_id) {
    const { data: course } = await admin.from("courses").select("institution_id").eq("id", taught.course_id).maybeSingle();
    if (course?.institution_id) return course.institution_id;
  }

  const { data: member } = await admin.from("course_members").select("course_id").eq("user_id", callerId).limit(1).maybeSingle();
  if (member?.course_id) {
    const { data: course } = await admin.from("courses").select("institution_id").eq("id", member.course_id).maybeSingle();
    if (course?.institution_id) return course.institution_id;
  }

  return null;
}

// Rate limiting
const rateLimitMap = new Map<string, number[]>();
function checkRateLimit(userId: string): boolean {
  const now = Date.now(); const w = 60_000; const max = 3;
  const ts = (rateLimitMap.get(userId) || []).filter(t => now - t < w);
  if (ts.length >= max) return false; ts.push(now); rateLimitMap.set(userId, ts); return true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "No auth header" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? serviceRoleKey;

    const callerClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: { user: caller } } = await callerClient.auth.getUser();
    if (!caller) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: roleCheck } = await adminClient.from("user_roles").select("role").eq("user_id", caller.id).in("role", ["admin", "professor", "institution_admin"]);
    if (!roleCheck || roleCheck.length === 0) return new Response(JSON.stringify({ error: "Acesso não autorizado" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    if (!checkRateLimit(caller.id)) return new Response(JSON.stringify({ error: "Limite de requisições excedido. Aguarde 1 minuto." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    // Check if user's institution has AI scenario generation enabled
    const institutionId = await resolveCallerInstitutionId(adminClient, caller.id);

    if (institutionId) {
      const { data: sub } = await adminClient
        .from("subscriptions")
        .select("ai_scenario_generation")
        .eq("institution_id", institutionId)
        .in("status", ["active", "trialing"])
        .maybeSingle();

      if (sub && !sub.ai_scenario_generation) {
        return new Response(JSON.stringify({ error: "A geração de cenários com IA não está disponível no seu plano atual. Faça upgrade para o plano Professional ou superior." }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    const quota = await checkAiQuota(adminClient, institutionId);
    if (!quota.allowed) return aiQuotaExceededResponse(quota, corsHeaders);

    const body = await req.json();
    const rawObjectives = Array.isArray(body.objectives) ? body.objectives.join("\n") : body.objectives;
    if (!rawObjectives || typeof rawObjectives !== "string" || rawObjectives.trim().length < 5) {
      return new Response(JSON.stringify({ error: "Objetivos de aprendizagem são obrigatórios (mínimo 5 caracteres)" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    // Sem problem_type (clientes antigos) usa o caso diagnóstico aberto.
    const problemType: ProblemTypeId = isProblemType(body.problem_type) ? body.problem_type : DEFAULT_PROBLEM_TYPE;
    const options: GenerationOptions = (body.options && typeof body.options === "object") ? body.options : {};
    const reviewPass = options.review_pass !== false;
    const { text: objectivesNumbered } = numberObjectives(rawObjectives);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const systemPrompt = buildSystemPrompt(problemType, options);

    const generate = async (feedback?: string) => {
      const userContent = `Objetivos de aprendizagem:\n${objectivesNumbered}` +
        (feedback ? `\n\nUma versão anterior foi reprovada na revisão. Corrija estes problemas na nova versão:\n${feedback}` : "");
      const r = await callAIWithFallback(adminClient, LOVABLE_API_KEY, [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ], extractJson);
      await logAIUsage(adminClient, caller.id, r, "generate_scenario");
      return { ai: r, parsed: extractJson(r.content) };
    };

    const review = async (parsed: any) => {
      try {
        const r = await callAIWithFallback(adminClient, LOVABLE_API_KEY, [
          { role: "system", content: buildReviewPrompt(problemType, objectivesNumbered) },
          { role: "user", content: `PROBLEMA:\n${parsed.scenario || ""}\n\n${problemType === "staged" ? `ETAPAS:\n${JSON.stringify(parsed.stages || [])}\n\n` : ""}MAPA DE COBERTURA DECLARADO:\n${JSON.stringify(parsed.coverage || [])}\n\nPERGUNTAS DO TUTOR:\n${JSON.stringify(parsed.questions || [])}\n\nGLOSSÁRIO:\n${JSON.stringify(parsed.glossary || [])}` },
        ]);
        await logAIUsage(adminClient, caller.id, r, "review_scenario");
        const rep = extractJson(r.content);
        return { passed: rep.passed !== false, flags: Array.isArray(rep.flags) ? rep.flags : [] };
      } catch (e) {
        console.error("[review] failed:", e);
        return null; // revisão é opcional: falha não bloqueia a geração
      }
    };

    try {
      let first;
      try {
        first = await generate();
      } catch (e: any) {
        if (e?.status) throw e;
        console.error("Failed to parse AI response:", e);
        return new Response(JSON.stringify({ error: "Erro ao processar resposta da IA. Tente novamente." }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      let { ai, parsed } = first;
      let quality: { passed: boolean; flags: any[]; regenerated?: boolean } | null = null;

      if (reviewPass) {
        quality = await review(parsed);
        if (quality && !quality.passed) {
          try {
            const retry = await generate(quality.flags.map((f: any) => `- [${f.check}] ${f.detail}`).join("\n"));
            const retryQuality = await review(retry.parsed);
            // Só troca se a nova versão não for pior.
            if (!retryQuality || retryQuality.passed || retryQuality.flags.length <= quality.flags.length) {
              ai = retry.ai; parsed = retry.parsed;
              quality = retryQuality ? { ...retryQuality, regenerated: true } : { passed: false, flags: quality.flags, regenerated: true };
            }
          } catch (e) { console.error("[regenerate] failed:", e); }
        }
      }

      await incrementAiQuota(adminClient, institutionId);

      return new Response(JSON.stringify({
        title: parsed.title || "",
        scenario: parsed.scenario || "",
        stages: Array.isArray(parsed.stages) ? parsed.stages : [],
        glossary: parsed.glossary || [],
        questions: parsed.questions || [],
        tutor_guide: parsed.tutor_guide || null,
        coverage: Array.isArray(parsed.coverage) ? parsed.coverage : [],
        patient_dossier: (() => {
          const d = parsed.patient_dossier;
          if (typeof d === "string") return d;
          if (d && typeof d === "object") {
            const flat = (v: any): string => Array.isArray(v) ? v.map(flat).join("; ") : (v && typeof v === "object") ? Object.entries(v).map(([k, x]) => `${k}: ${flat(x)}`).join("\n") : String(v ?? "");
            return flat(d);
          }
          return null;
        })(),
        quality_report: quality,
        problem_type: problemType,
        model: ai.model,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    } catch (err: any) {
      return new Response(JSON.stringify({ error: err.message || "Erro ao gerar cenário" }), { status: err.status || 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
  } catch (err) {
    console.error("generate-scenario error:", err);
    return new Response(JSON.stringify({ error: "Erro interno do servidor" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
