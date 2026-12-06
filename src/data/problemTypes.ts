// Metadados de exibição dos tipos de problema. Os prompts ficam em
// supabase/functions/_shared/problemTypes.ts (manter os ids em sincronia).

export type ProblemTypeId =
  | "phenomenon" | "case_open" | "decision" | "incident" | "data"
  | "dilemma" | "policy" | "design" | "communication" | "staged";

export interface ProblemTypeMeta {
  id: ProblemTypeId;
  name: string;
  short: string;
  useWhen: string;
  avoid: string;
  hasPatient: boolean;
  verbs: RegExp;
}

export const PROBLEM_TYPES: ProblemTypeMeta[] = [
  { id: "phenomenon", name: "Fenômeno a explicar", short: "Observação intrigante, sem paciente obrigatório", hasPatient: false,
    useWhen: "Objetivos de mecanismo, fisiopatologia, farmacocinética e ciências básicas.",
    avoid: "Explicar o mecanismo no texto ou terminar com 'explique'.",
    verbs: /\b(explicar|descrever|relacionar|justificar|compreender)\b/i },
  { id: "case_open", name: "Caso diagnóstico aberto", short: "Vinheta clínica com lacunas e ruído", hasPatient: true,
    useWhen: "Raciocínio diagnóstico: hipóteses, padrões, escolha de investigação.",
    avoid: "Diagnóstico implícito, prontuário organizado, pergunta final.",
    verbs: /\b(diagnosticar|diferenciar|reconhecer|identificar o quadro)\b/i },
  { id: "decision", name: "Decisão com compromissos", short: "Escolha entre opções com perdas e ganhos", hasPatient: true,
    useWhen: "Escolher, indicar, ajustar, priorizar, recomendar com justificativa.",
    avoid: "Alternativa claramente certa ou pesos dos critérios dados.",
    verbs: /\b(escolher|decidir|indicar|ajustar|priorizar|recomendar|selecionar)\b/i },
  { id: "incident", name: "Incidente e análise de causa", short: "Erro ou falha a investigar", hasPatient: true,
    useWhen: "Segurança do paciente, qualidade e farmacovigilância.",
    avoid: "Apontar culpado ou entregar a cadeia causal pronta.",
    verbs: /\b(analisar erro|investigar|rastrear|causa raiz|incidente)\b/i },
  { id: "data", name: "Dados e evidência", short: "Tabelas, exames ou trecho de estudo", hasPatient: false,
    useWhen: "Interpretar exames, avaliar estudo, calcular, comparar condutas.",
    avoid: "Dados perfeitos ou interpretação já escrita.",
    verbs: /\b(interpretar|avaliar dados|avaliar evid|calcular|comparar resultados)\b/i },
  { id: "dilemma", name: "Dilema ético e profissional", short: "Conflito de valores sem saída limpa", hasPatient: true,
    useWhen: "Ética, autonomia, comunicação de risco, responsabilidade profissional.",
    avoid: "Vilão claro ou moral da história.",
    verbs: /\b(dilema|autonomia|conflito|ética|argumentar)\b/i },
  { id: "policy", name: "Política e saúde coletiva", short: "Problema de serviço ou população", hasPatient: false,
    useWhen: "Gestão, uso racional de medicamentos, vigilância e programas.",
    avoid: "Mencionar a solução ou recursos ilimitados.",
    verbs: /\b(programa|gest[aã]o|pol[ií]tica|vigil[aâ]ncia|coletiv)/i },
  { id: "design", name: "Projeto e design", short: "Criar protocolo, fluxo ou intervenção", hasPatient: false,
    useWhen: "Elaborar, planejar, construir protocolo, fluxograma ou material.",
    avoid: "Modelo de solução no texto.",
    verbs: /\b(elaborar|projetar|protocolo|fluxograma|construir)\b/i },
  { id: "communication", name: "Comunicação e interprofissional", short: "Conversa difícil ou transição de cuidado", hasPatient: true,
    useWhen: "Orientar, aconselhar, negociar, passar plantão, trabalhar em equipe.",
    avoid: "Roteiro pronto ou interlocutor totalmente colaborativo.",
    verbs: /\b(comunicar|orientar|aconselhar|negociar)\b/i },
  { id: "staged", name: "Caso em etapas", short: "Informação liberada por rodadas", hasPatient: true,
    useWhen: "Raciocínio longitudinal, reavaliação, acompanhamento de evolução.",
    avoid: "Etapa 1 que já resolve ou mais de quatro etapas.",
    verbs: /\b(acompanhar|reavaliar|evolu[cç][aã]o|monitorar ao longo)/i },
];

export const DEFAULT_TYPE: ProblemTypeId = "case_open";

/** Sugere um tipo pelo verbo que aparece primeiro nos objetivos. Retorna null se nada casar. */
export function suggestProblemType(objectives: string): ProblemTypeId | null {
  let best: { id: ProblemTypeId; at: number } | null = null;
  for (const t of PROBLEM_TYPES) {
    const m = t.verbs.exec(objectives);
    if (m && (best === null || m.index < best.at)) best = { id: t.id, at: m.index };
  }
  return best?.id ?? null;
}

export interface GenerationOptions {
  level: "ciclo_basico" | "intermediario" | "internato" | "pos";
  setting: "" | "hospital" | "aps" | "comunitaria" | "laboratorio" | "gestao";
  openness: "structured" | "semi" | "open";
  stages: number;
  length: "short" | "medium" | "long";
  extras: string[];
  review_pass: boolean;
}

export const DEFAULT_OPTIONS: GenerationOptions = {
  level: "intermediario", setting: "", openness: "semi", stages: 1, length: "medium",
  extras: ["tutor_guide", "glossary"], review_pass: true,
};

export interface ScenarioStage { label?: string; text: string }

/** Texto das etapas 1..upTo no formato exibido na sala. */
export function joinStages(stages: ScenarioStage[], upTo: number = stages.length): string {
  return stages.slice(0, upTo).map((st, i) => `— ${st.label || `Etapa ${i + 1}`} —\n${st.text}`).join("\n\n");
}
