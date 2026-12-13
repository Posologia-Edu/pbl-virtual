// Ordem e chamadas dos provedores de IA cadastrados em ai_provider_keys.
// Prioridade: Anthropic (Claude) primeiro; Google (Gemini) como secundário; demais depois;
// o gateway Lovable continua sendo o último recurso em cada função.

export const ANTHROPIC_MODEL = "claude-sonnet-5-5";

const PROVIDER_PRIORITY = ["anthropic", "google"];

const OPENAI_COMPAT: Record<string, { url: string; model: string }> = {
  openai: { url: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini" },
  groq: { url: "https://api.groq.com/openai/v1/chat/completions", model: "llama-3.3-70b-versatile" },
  openrouter: { url: "https://openrouter.ai/api/v1/chat/completions", model: "google/gemini-2.5-flash" },
  google: { url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", model: "gemini-2.5-flash" },
};

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";

export interface ProviderKey { provider: string; api_key: string }

/** Ordena linhas de ai_provider_keys: anthropic → google → demais (mantém a ordem original dentro do grupo). */
export function sortProviderKeys<T extends { provider: string; api_key?: string | null }>(rows: T[] | null | undefined): T[] {
  const rank = (p: string) => {
    const i = PROVIDER_PRIORITY.indexOf(p);
    return i === -1 ? PROVIDER_PRIORITY.length : i;
  };
  return (rows || [])
    .filter((k) => k.api_key)
    .map((k, idx) => ({ k, idx }))
    .sort((a, b) => rank(a.k.provider) - rank(b.k.provider) || a.idx - b.idx)
    .map(({ k }) => k);
}

/** Chaves ativas, já ordenadas por prioridade. */
export async function getOrderedProviderKeys(adminClient: any): Promise<ProviderKey[]> {
  const { data } = await adminClient
    .from("ai_provider_keys")
    .select("provider, api_key, is_active")
    .eq("is_active", true)
    .order("updated_at", { ascending: false });
  return sortProviderKeys(data as any[]).map((k: any) => ({ provider: k.provider, api_key: k.api_key }));
}

function splitSystem(messages: any[]) {
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const rest = messages.filter((m) => m.role !== "system");
  return { system, rest };
}

/** Chamada de tool forçada (saída estruturada). Retorna null se o provedor falhar. */
export async function callProviderWithTool(
  pk: ProviderKey,
  messages: any[],
  tool: any,
  maxTokens = 8192,
): Promise<{ args: any; provider: string; model: string; usage: any } | null> {
  try {
    if (pk.provider === "anthropic") {
      const { system, rest } = splitSystem(messages);
      const res = await fetch(ANTHROPIC_URL, {
        method: "POST",
        headers: { "x-api-key": pk.api_key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
        body: JSON.stringify({
          model: ANTHROPIC_MODEL,
          max_tokens: maxTokens,
          system,
          messages: rest,
          tools: [{ name: tool.function.name, description: tool.function.description || "", input_schema: tool.function.parameters }],
          tool_choice: { type: "tool", name: tool.function.name },
        }),
      });
      if (!res.ok) { console.error(`[AI] anthropic ${res.status}:`, await res.text()); return null; }
      const d = await res.json();
      const block = (d.content || []).find((b: any) => b.type === "tool_use");
      if (!block?.input) return null;
      return {
        args: block.input,
        provider: "anthropic",
        model: ANTHROPIC_MODEL,
        usage: { prompt_tokens: d.usage?.input_tokens ?? 0, completion_tokens: d.usage?.output_tokens ?? 0 },
      };
    }
    const cfg = OPENAI_COMPAT[pk.provider];
    if (!cfg) return null;
    const res = await fetch(cfg.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${pk.api_key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: cfg.model,
        messages,
        tools: [tool],
        tool_choice: { type: "function", function: { name: tool.function.name } },
      }),
    });
    if (!res.ok) { console.error(`[AI] ${pk.provider} ${res.status}`); return null; }
    const d = await res.json();
    const call = d.choices?.[0]?.message?.tool_calls?.[0];
    if (!call?.function?.arguments) return null;
    return { args: JSON.parse(call.function.arguments), provider: pk.provider, model: cfg.model, usage: d.usage || {} };
  } catch (e) {
    console.error(`[AI] ${pk.provider} error:`, e);
    return null;
  }
}

/** Tenta cada provedor na ordem de prioridade; retorna o primeiro que responder, ou null. */
export async function callExternalWithTool(adminClient: any, messages: any[], tool: any, maxTokens?: number) {
  for (const pk of await getOrderedProviderKeys(adminClient)) {
    const r = await callProviderWithTool(pk, messages, tool, maxTokens);
    if (r) return r;
  }
  return null;
}

/** Chamada de texto simples. Retorna null se o provedor falhar. */
export async function callProviderChat(
  pk: ProviderKey,
  messages: any[],
  maxTokens = 4096,
): Promise<{ content: string; provider: string; model: string; usage: any } | null> {
  try {
    if (pk.provider === "anthropic") {
      const { system, rest } = splitSystem(messages);
      const res = await fetch(ANTHROPIC_URL, {
        method: "POST",
        headers: { "x-api-key": pk.api_key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
        body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: maxTokens, system, messages: rest }),
      });
      if (!res.ok) { console.error(`[AI] anthropic ${res.status}:`, await res.text()); return null; }
      const d = await res.json();
      const content = (d.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
      if (!content) { console.error("[AI] anthropic empty text; stop_reason:", d.stop_reason, "blocks:", (d.content || []).map((b: any) => b.type)); return null; }
      return { content, provider: "anthropic", model: ANTHROPIC_MODEL, usage: { prompt_tokens: d.usage?.input_tokens ?? 0, completion_tokens: d.usage?.output_tokens ?? 0 } };
    }
    const cfg = OPENAI_COMPAT[pk.provider];
    if (!cfg) return null;
    const res = await fetch(cfg.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${pk.api_key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: cfg.model, messages }),
    });
    if (!res.ok) { console.error(`[AI] ${pk.provider} ${res.status}`); return null; }
    const d = await res.json();
    const content = d.choices?.[0]?.message?.content;
    if (!content) return null;
    return { content, provider: pk.provider, model: cfg.model, usage: d.usage || {} };
  } catch (e) {
    console.error(`[AI] ${pk.provider} error:`, e);
    return null;
  }
}
