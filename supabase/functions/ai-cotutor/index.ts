import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sortProviderKeys } from "../_shared/aiProviders.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Provider endpoints (all OpenAI-compatible except Anthropic)
const PROVIDER_ENDPOINTS: Record<string, { url: string; format: string; defaultModel: string }> = {
  openai: {
    url: "https://api.openai.com/v1/chat/completions",
    format: "openai",
    defaultModel: "gpt-4o-mini",
  },
  groq: {
    url: "https://api.groq.com/openai/v1/chat/completions",
    format: "openai",
    defaultModel: "llama-3.3-70b-versatile",
  },
  anthropic: {
    url: "https://api.anthropic.com/v1/messages",
    format: "anthropic",
    defaultModel: "claude-sonnet-5-5",
  },
  openrouter: {
    url: "https://openrouter.ai/api/v1/chat/completions",
    format: "openai",
    defaultModel: "google/gemini-2.5-flash",
  },
  google: {
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    format: "openai",
    defaultModel: "gemini-2.5-flash",
  },
};

interface AIMessage {
  role: string;
  content: string;
}

interface AIResult {
  content: string;
  provider: string;
  model: string;
  tokens_input: number;
  tokens_output: number;
}

async function callExternalProvider(
  provider: string,
  apiKey: string,
  messages: AIMessage[]
): Promise<AIResult | null> {
  const config = PROVIDER_ENDPOINTS[provider];
  if (!config) return null;

  try {
    console.log(`[AI] Trying provider: ${provider}`);

    if (config.format === "anthropic") {
      const systemMsg = messages.find((m) => m.role === "system");
      const nonSystemMsgs = messages.filter((m) => m.role !== "system");

      const res = await fetch(config.url, {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: config.defaultModel,
          max_tokens: 4096,
          system: systemMsg?.content || "",
          messages: nonSystemMsgs,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        console.error(`[AI] ${provider} error ${res.status}:`, errText);
        return null;
      }

      const data = await res.json();
      const content = (data.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("") || null;
      if (!content) console.error("[AI] anthropic empty text; stop_reason:", data.stop_reason, "blocks:", (data.content || []).map((b: any) => b.type));
      if (!content) return null;
      return {
        content,
        provider,
        model: config.defaultModel,
        tokens_input: data.usage?.input_tokens ?? 0,
        tokens_output: data.usage?.output_tokens ?? 0,
      };
    }

    // OpenAI-compatible format
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    };

    const res = await fetch(config.url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: config.defaultModel,
        messages,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`[AI] ${provider} error ${res.status}:`, errText);
      return null;
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content || null;
    if (!content) return null;
    return {
      content,
      provider,
      model: config.defaultModel,
      tokens_input: data.usage?.prompt_tokens ?? 0,
      tokens_output: data.usage?.completion_tokens ?? 0,
    };
  } catch (err) {
    console.error(`[AI] ${provider} exception:`, err);
    return null;
  }
}

async function callLovableAI(apiKey: string, messages: AIMessage[]): Promise<AIResult> {
  console.log("[AI] Using Lovable AI (fallback)");
  const model = "google/gemini-3-flash-preview";
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, messages }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("[AI] Lovable AI error:", res.status, errText);
    if (res.status === 429) throw { status: 429, message: "Rate limit exceeded." };
    if (res.status === 402) throw { status: 402, message: "Payment required." };
    throw { status: 500, message: "AI gateway error" };
  }

  const data = await res.json();
  return {
    content: data.choices?.[0]?.message?.content || "",
    provider: "lovable",
    model,
    tokens_input: data.usage?.prompt_tokens ?? 0,
    tokens_output: data.usage?.completion_tokens ?? 0,
  };
}

async function callAIWithFallback(
  adminClient: any,
  lovableApiKey: string | undefined,
  messages: AIMessage[]
): Promise<AIResult> {
  const { data: providerKeysRaw } = await adminClient
    .from("ai_provider_keys")
    .select("provider, api_key, is_active")
    .eq("is_active", true)
    .order("updated_at", { ascending: false });
  const providerKeys = sortProviderKeys(providerKeysRaw);

  if (providerKeys && providerKeys.length > 0) {
    for (const pk of providerKeys) {
      if (!pk.api_key) continue;
      const result = await callExternalProvider(pk.provider, pk.api_key, messages);
      if (result) {
        console.log(`[AI] Success with provider: ${pk.provider}`);
        return result;
      }
      console.log(`[AI] Provider ${pk.provider} failed, trying next...`);
    }
  }

  if (!lovableApiKey) {
    throw { status: 500, message: "Nenhum provedor de IA configurado. Peça ao administrador para cadastrar uma chave em Admin > API Keys IA." };
  }
  return callLovableAI(lovableApiKey, messages);
}

// Cost estimation per 1M tokens (approximate)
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No auth header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? serviceRoleKey;

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user: caller },
    } = await callerClient.auth.getUser();
    if (!caller) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: roleCheck } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id)
      .in("role", ["professor", "admin"])
      .limit(1);

    if (!roleCheck || roleCheck.length === 0) {
      return new Response(
        JSON.stringify({ error: "Professor access required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    const { room_id, session_id, mode, module_id } = await req.json();

    if (!room_id || !session_id) {
      return new Response(
        JSON.stringify({ error: "room_id and session_id are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // --- Check AI interaction limits ---
    const { data: roomData } = await adminClient
      .from("rooms")
      .select("group_id")
      .eq("id", room_id)
      .single();

    let institutionId: string | null = null;
    let maxAiInteractions = 99999;

    if (roomData) {
      const { data: groupData } = await adminClient
        .from("groups")
        .select("course_id")
        .eq("id", roomData.group_id)
        .single();

      if (groupData?.course_id) {
        const { data: courseData } = await adminClient
          .from("courses")
          .select("institution_id")
          .eq("id", groupData.course_id)
          .single();

        if (courseData?.institution_id) {
          institutionId = courseData.institution_id;

          const { data: sub } = await adminClient
            .from("subscriptions")
            .select("max_ai_interactions")
            .eq("institution_id", institutionId)
            .limit(1)
            .maybeSingle();

          maxAiInteractions = sub?.max_ai_interactions ?? 99999;

          const monthYear = new Date().toISOString().slice(0, 7);
          const { data: usage } = await adminClient
            .from("ai_interaction_counts")
            .select("interaction_count")
            .eq("institution_id", institutionId)
            .eq("month_year", monthYear)
            .maybeSingle();

          const currentCount = usage?.interaction_count ?? 0;
          if (currentCount >= maxAiInteractions) {
            return new Response(
              JSON.stringify({
                error: `Limite de ${maxAiInteractions} interações IA/mês atingido. Faça upgrade do seu plano para continuar usando o Co-tutor IA.`,
                limit_reached: true,
                current: currentCount,
                max: maxAiInteractions,
              }),
              { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
        }
      }
    }

    // Fetch session data
    const [stepItemsRes, scenarioRes, chatRes] = await Promise.all([
      adminClient
        .from("step_items")
        .select("step, content, profiles!step_items_author_id_profiles_fkey(full_name)")
        .eq("room_id", room_id)
        .eq("session_id", session_id)
        .order("created_at"),
      adminClient
        .from("room_scenarios")
        .select("scenario_content, tutor_glossary, tutor_questions")
        .eq("room_id", room_id)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle(),
      adminClient
        .from("chat_messages")
        .select("content, profiles!chat_messages_user_id_profiles_fkey(full_name)")
        .eq("room_id", room_id)
        .eq("session_id", session_id)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    const stepItems = stepItemsRes.data || [];
    const scenario = scenarioRes.data;
    const recentChat = (chatRes.data || []).reverse();

    const stepGroups: Record<number, string[]> = {};
    for (const item of stepItems) {
      if (!stepGroups[item.step]) stepGroups[item.step] = [];
      const name = (item.profiles as any)?.full_name || "Anônimo";
      stepGroups[item.step].push(`${name}: ${item.content}`);
    }

    const contributionsSummary = Object.entries(stepGroups)
      .map(([step, items]) => {
        const stepNames: Record<string, string> = {
          "0": "Cenário",
          "1": "Termos Desconhecidos",
          "2": "Definição do Problema",
          "3": "Brainstorming/Hipóteses",
          "5": "Objetivos de Aprendizagem",
          "7": "Síntese",
        };
        return `### ${stepNames[step] || `Passo ${step}`}\n${items.join("\n")}`;
      })
      .join("\n\n");

    const chatSummary = recentChat
      .map((m: any) => `${(m.profiles as any)?.full_name || "?"}: ${m.content}`)
      .join("\n");

    if (mode === "gap_analysis" && module_id) {
      const { data: objectives } = await adminClient
        .from("learning_objectives")
        .select("content, is_essential")
        .eq("module_id", module_id);

      const { data: covered } = await adminClient
        .from("objective_sessions")
        .select("objective_id, learning_objectives(content)")
        .eq("session_id", session_id);

      const allObjectives = (objectives || [])
        .map((o: any) => `${o.is_essential ? "⭐ [ESSENCIAL] " : ""}${o.content}`)
        .join("\n");

      const coveredList = (covered || [])
        .map((c: any) => (c.learning_objectives as any)?.content || "")
        .filter(Boolean)
        .join("\n");

      const systemPrompt = `Você é um co-tutor especialista em PBL para educação médica.
Analise as contribuições dos alunos na sessão e compare com os objetivos de aprendizagem do módulo.

Sua tarefa:
1. Identificar quais objetivos de aprendizagem estão sendo abordados nas contribuições (mesmo que parcialmente)
2. Identificar LACUNAS: objetivos que ainda NÃO foram abordados, especialmente os essenciais (⭐)
3. Sugerir 2-3 perguntas que o tutor pode fazer para direcionar a discussão para os objetivos não cobertos

Responda em JSON:
{
  "addressed": ["objetivo abordado 1", ...],
  "gaps": ["objetivo não coberto 1", ...],
  "essential_gaps": ["objetivo essencial não coberto 1", ...],
  "suggested_questions": ["pergunta 1", "pergunta 2", ...],
  "summary": "Breve resumo da cobertura curricular (2-3 frases)"
}`;

      const userPrompt = `## Objetivos do Módulo
${allObjectives || "Nenhum objetivo cadastrado."}

## Objetivos já confirmados nesta sessão
${coveredList || "Nenhum ainda."}

## Contribuições dos Alunos
${contributionsSummary || "Nenhuma contribuição ainda."}

## Chat Recente
${chatSummary || "Sem mensagens."}`;

      try {
        const aiResult = await callAIWithFallback(
          adminClient,
          LOVABLE_API_KEY,
          [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ]
        );

        // Log AI usage
        await logAIUsage(adminClient, caller.id, aiResult, "cotutor_gap_analysis");

        let parsed;
        try {
          const jsonMatch = aiResult.content.match(/\{[\s\S]*\}/);
          parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
        } catch {
          parsed = { summary: aiResult.content, gaps: [], essential_gaps: [], suggested_questions: [], addressed: [] };
        }

        // Increment AI interaction count
        if (institutionId) {
          const monthYear = new Date().toISOString().slice(0, 7);
          const { data: existing } = await adminClient
            .from("ai_interaction_counts")
            .select("id, interaction_count")
            .eq("institution_id", institutionId)
            .eq("month_year", monthYear)
            .maybeSingle();
          if (existing) {
            await adminClient.from("ai_interaction_counts").update({ interaction_count: existing.interaction_count + 1, updated_at: new Date().toISOString() }).eq("id", existing.id);
          } else {
            await adminClient.from("ai_interaction_counts").insert({ institution_id: institutionId, month_year: monthYear, interaction_count: 1 });
          }
        }

        return new Response(JSON.stringify({ mode: "gap_analysis", ...parsed }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (err: any) {
        return new Response(
          JSON.stringify({ error: err.message || "AI error" }),
          { status: err.status || 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Default mode: suggest questions
    const systemPrompt = `Você é um co-tutor IA especialista em PBL (Problem-Based Learning) para educação médica.

Analise as contribuições dos alunos e o andamento da sessão para sugerir ao tutor/professor:

1. **Perguntas Socráticas** (3-5): Perguntas que estimulem pensamento crítico, baseadas no que os alunos já discutiram.

2. **Menções importantes** (0-3): Alunos que merecem atenção especial.

3. **Observações pedagógicas** (1-2): Insights sobre a dinâmica da sessão.

Responda em JSON:
{
  "questions": [{"question": "...", "rationale": "Por que fazer esta pergunta agora"}],
  "mentions": [{"student": "nome", "type": "highlight|redirect", "reason": "..."}],
  "observations": ["observação 1", "observação 2"]
}`;

    const userPrompt = `## Cenário Clínico
${scenario?.scenario_content || "Não disponível."}

## Contribuições por Passo
${contributionsSummary || "Nenhuma contribuição ainda."}

## Chat Recente (últimas 30 mensagens)
${chatSummary || "Sem mensagens."}`;

    try {
      const aiResult = await callAIWithFallback(
        adminClient,
        LOVABLE_API_KEY,
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ]
      );

      // Log AI usage
      await logAIUsage(adminClient, caller.id, aiResult, "cotutor_suggestions");

      let parsed;
      try {
        const jsonMatch = aiResult.content.match(/\{[\s\S]*\}/);
        parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
      } catch {
        parsed = { questions: [], mentions: [], observations: [aiResult.content] };
      }

      // Increment AI interaction count
      if (institutionId) {
        const monthYear = new Date().toISOString().slice(0, 7);
        const { data: existing } = await adminClient
          .from("ai_interaction_counts")
          .select("id, interaction_count")
          .eq("institution_id", institutionId)
          .eq("month_year", monthYear)
          .maybeSingle();
        if (existing) {
          await adminClient.from("ai_interaction_counts").update({ interaction_count: existing.interaction_count + 1, updated_at: new Date().toISOString() }).eq("id", existing.id);
        } else {
          await adminClient.from("ai_interaction_counts").insert({ institution_id: institutionId, month_year: monthYear, interaction_count: 1 });
        }
      }

      return new Response(
        JSON.stringify({ mode: "suggestions", ...parsed }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } catch (err: any) {
      return new Response(
        JSON.stringify({ error: err.message || "AI error" }),
        { status: err.status || 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
  } catch (err) {
    console.error("ai-cotutor error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
