import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PROBLEM_TYPES, NUCLEO_PBL, isProblemType, type ProblemTypeId } from "../_shared/problemTypes.ts";
import { resolveInstitutionIdFromCourse, checkAiQuota, incrementAiQuota, aiQuotaExceededResponse } from "../_shared/planLimits.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const PROVIDER_ENDPOINTS: Record<string, { url: string; defaultModel: string }> = {
  openai: { url: "https://api.openai.com/v1/chat/completions", defaultModel: "gpt-4o-mini" },
  groq: { url: "https://api.groq.com/openai/v1/chat/completions", defaultModel: "llama-3.3-70b-versatile" },
  openrouter: { url: "https://openrouter.ai/api/v1/chat/completions", defaultModel: "google/gemini-2.5-flash" },
  google: { url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", defaultModel: "gemini-2.5-flash" },
};

// "staged" fica de fora: o fluxo adaptativo gera um texto único, sem liberação por etapas.
const ADAPTIVE_TYPES = (Object.keys(PROBLEM_TYPES) as ProblemTypeId[]).filter((t) => t !== "staged");

// Qual tipo ataca qual lacuna (usado só no modo automático).
const GAP_TO_TYPE = `ESCOLHA DO TIPO (modo automático): escolha UM tipo conforme a natureza da lacuna dominante.
- Lacuna de mecanismo, fisiopatologia ou farmacocinética (critérios de compreensão, objetivos básicos pendentes) → phenomenon.
- Lacuna de raciocínio diagnóstico ou de levantamento de hipóteses → case_open.
- Lacuna de justificar escolha, priorizar ou ponderar alternativas → decision.
- Lacuna de segurança, monitoramento, erros ou qualidade → incident.
- Lacuna de interpretação de exames, números ou evidência → data.
- Lacuna de ética, autonomia ou profissionalismo → dilemma.
- Lacuna de gestão, programas ou saúde coletiva → policy.
- Lacuna de planejar, elaborar protocolo ou fluxo → design.
- Lacuna de comunicação, trabalho em equipe ou orientação → communication.
Prefira um tipo DIFERENTE do dos cenários já cursados quando mais de um servir. Preencha "problem_type" e "type_rationale".`;

const ADAPTIVE_TOOL = {
  type: "function",
  function: {
    name: "create_adaptive_scenario",
    description: "Cria um cenário PBL adaptativo focado nas lacunas de aprendizagem.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        content: { type: "string", description: "Texto narrativo do caso." },
        tutor_questions: { type: "array", items: { type: "string" } },
        tutor_glossary: { type: "array", items: { type: "object", properties: { term: { type: "string" }, definition: { type: "string" } }, required: ["term", "definition"] } },
        targeted_objectives: { type: "array", items: { type: "string" } },
        targeted_criteria: { type: "array", items: { type: "string" } },
        problem_type: { type: "string", enum: ADAPTIVE_TYPES, description: "Tipo de problema efetivamente usado." },
        type_rationale: { type: "string", description: "Em uma frase, por que este tipo ataca a lacuna." },
      },
      required: ["title", "content", "tutor_questions", "problem_type"],
      additionalProperties: false,
    },
  },
};

async function callAI(adminClient: any, lovableKey: string | undefined, messages: any[]): Promise<any> {
  const tools = [ADAPTIVE_TOOL];
  const tool_choice = { type: "function", function: { name: "create_adaptive_scenario" } };

  const { data: keys } = await adminClient.from("ai_provider_keys").select("provider, api_key, is_active").eq("is_active", true).order("updated_at", { ascending: false });
  for (const pk of keys || []) {
    const cfg = PROVIDER_ENDPOINTS[pk.provider];
    if (!cfg || !pk.api_key) continue;
    try {
      const res = await fetch(cfg.url, {
        method: "POST",
        headers: { Authorization: `Bearer ${pk.api_key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: cfg.defaultModel, messages, tools, tool_choice }),
      });
      if (!res.ok) { console.error(`[AI] ${pk.provider} ${res.status}`); continue; }
      const d = await res.json();
      const call = d.choices?.[0]?.message?.tool_calls?.[0];
      if (call?.function?.arguments) {
        return { args: JSON.parse(call.function.arguments), provider: pk.provider, model: cfg.defaultModel, usage: d.usage || {} };
      }
    } catch (e) { console.error(`[AI] ${pk.provider} error:`, e); }
  }

  if (!lovableKey) throw { status: 500, message: "Nenhum provedor de IA disponível." };
  const model = "google/gemini-3-flash-preview";
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${lovableKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, tools, tool_choice }),
  });
  if (!res.ok) {
    if (res.status === 429) throw { status: 429, message: "Limite de requisições da IA excedido. Aguarde alguns instantes." };
    if (res.status === 402) throw { status: 402, message: "Créditos da IA esgotados. Adicione créditos no workspace ou configure uma API key." };
    throw { status: 500, message: "Erro ao chamar IA." };
  }
  const d = await res.json();
  const call = d.choices?.[0]?.message?.tool_calls?.[0];
  if (!call?.function?.arguments) throw { status: 500, message: "IA não retornou cenário estruturado." };
  return { args: JSON.parse(call.function.arguments), provider: "lovable", model, usage: d.usage || {} };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const lovableKey = Deno.env.get("LOVABLE_API_KEY");

    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: userData } = await userClient.auth.getUser();
    const user = userData?.user;
    if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const admin = createClient(supabaseUrl, serviceKey);

    const { data: roleCheck } = await admin.from("user_roles").select("role").eq("user_id", user.id).in("role", ["admin", "professor", "institution_admin"]);
    if (!roleCheck || roleCheck.length === 0) {
      return new Response(JSON.stringify({ error: "Acesso não autorizado" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const body = await req.json();
    const { source_type, target_type, target_id, base_scenario_id, gaps_payload, course_id, module_id, problem_type } = body || {};
    // "auto" (ou ausente) deixa a IA escolher; um tipo válido é imposto.
    const forcedType: ProblemTypeId | null = isProblemType(problem_type) && problem_type !== "staged" ? problem_type : null;

    if (!["variation", "subscenario"].includes(source_type)) return new Response(JSON.stringify({ error: "source_type inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (!["group", "student"].includes(target_type) || !target_id) return new Response(JSON.stringify({ error: "target inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    // Resolve base scenario (optional)
    let baseScenario: any = null;
    if (base_scenario_id) {
      const { data } = await admin.from("scenarios").select("title, content, course_id, module_id, tutor_glossary, tutor_questions").eq("id", base_scenario_id).maybeSingle();
      baseScenario = data;
    }

    const finalCourseId = course_id || baseScenario?.course_id || null;
    const finalModuleId = module_id || baseScenario?.module_id || null;

    const institutionId = finalCourseId ? await resolveInstitutionIdFromCourse(admin, finalCourseId) : null;

    if (institutionId) {
      const { data: sub } = await admin
        .from("subscriptions")
        .select("ai_scenario_generation")
        .eq("institution_id", institutionId)
        .in("status", ["active", "trialing"])
        .maybeSingle();
      if (sub && !sub.ai_scenario_generation) {
        return new Response(JSON.stringify({ error: "A geração de cenários com IA não está disponível no seu plano atual. Faça upgrade para o plano Professional ou superior." }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    const quota = await checkAiQuota(admin, institutionId);
    if (!quota.allowed) return aiQuotaExceededResponse(quota, corsHeaders);

    const weak =(gaps_payload?.weakCriteria || []).map((c: any) => `- ${c.label} (média ${c.average}/100, ${c.samples} avaliações, fase ${c.phase})`).join("\n") || "Nenhum crítico.";
    const pending = (gaps_payload?.pendingObjectives || []).map((o: any) => `- ${o.content}${o.is_essential ? " (essencial)" : ""}`).join("\n") || "Nenhum pendente.";
    const covered = (gaps_payload?.coveredScenarios || []).map((s: any) => `- ${s.label || "Cenário"}: ${s.snippet || ""}`).join("\n") || "Nenhum cenário prévio.";

    const styleInstruction = source_type === "subscenario"
      ? "Gere um SUB-CENÁRIO curto (no máximo 2 parágrafos) com UMA pergunta-chave central, focado exclusivamente nas lacunas mais urgentes."
      : "Gere uma VARIAÇÃO completa do caso com novo contexto clínico/situacional, mantendo os objetivos de aprendizagem-alvo mas trocando totalmente o cenário narrativo.";

    const typeBlock = forcedType
      ? `${PROBLEM_TYPES[forcedType].module}
Use este tipo e devolva "problem_type": "${forcedType}".`
      : `${GAP_TO_TYPE}

MÓDULOS DISPONÍVEIS (siga o módulo do tipo escolhido):
${ADAPTIVE_TYPES.map((t) => `[${t}] ${PROBLEM_TYPES[t].module}`).join("\n\n")}`;

    const systemPrompt = `${NUCLEO_PBL}

Sua tarefa agora: gerar um cenário ADAPTATIVO baseado no desempenho real dos alunos.
${styleInstruction}
NUNCA repita literalmente cenários já cursados. Garanta que o caso provoque as lacunas listadas, sem nomeá-las no texto.
Se o cenário-base não for clínico, mantenha o mesmo tipo de situação.

${typeBlock}

Responda SEMPRE através da função create_adaptive_scenario.`;

    const userPrompt = `## Lacunas a serem trabalhadas

### Critérios fracos (escala O=0 / I=25 / PS=50 / S=75 / MS=100)
${weak}

### Objetivos de aprendizagem pendentes
${pending}

### Cenários já cursados (NÃO repetir)
${covered}

${baseScenario ? `### Cenário-base de referência (use como inspiração, mas adapte)\nTítulo: ${baseScenario.title}\n${baseScenario.content}` : ""}

Gere agora o cenário adaptativo seguindo as regras.`;

    const result = await callAI(admin, lovableKey, [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ]);

    const a = result.args;

    // Insert scenario
    const { data: scenario, error: scErr } = await admin.from("scenarios").insert({
      title: a.title,
      content: a.content,
      course_id: finalCourseId,
      module_id: finalModuleId,
      tutor_questions: a.tutor_questions || null,
      tutor_glossary: a.tutor_glossary || null,
      is_adaptive: true,
      problem_type: isProblemType(a.problem_type) ? a.problem_type : (forcedType ?? null),
      generation_params: { adaptive: true, source_type, mode: forcedType ? "fixed" : "auto" },
    }).select("*").single();
    if (scErr) throw scErr;

    // Insert adaptive_scenarios linkage
    await admin.from("adaptive_scenarios").insert({
      scenario_id: scenario.id,
      source_type,
      target_type,
      target_id,
      base_scenario_id: base_scenario_id || null,
      gaps_payload: { ...gaps_payload, targeted_objectives: a.targeted_objectives || [], targeted_criteria: a.targeted_criteria || [], problem_type: a.problem_type || forcedType, type_rationale: a.type_rationale || null },
      created_by: user.id,
    });

    // Log AI usage
    await admin.from("ai_usage_log").insert({
      user_id: user.id,
      provider: result.provider,
      model: result.model,
      prompt_type: "adaptive_scenario",
      tokens_input: result.usage?.prompt_tokens || result.usage?.input_tokens || 0,
      tokens_output: result.usage?.completion_tokens || result.usage?.output_tokens || 0,
    });
    await incrementAiQuota(admin, institutionId);

    return new Response(JSON.stringify({ scenario, source_type, provider: result.provider }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    console.error("generate-adaptive-scenario error:", e);
    const status = e?.status || 500;
    return new Response(JSON.stringify({ error: e?.message || "Erro desconhecido" }), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
