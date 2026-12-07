// Catálogo de tipos de problema PBL e construção de prompts.
// Camadas: NUCLEO_PBL + módulo do tipo + parâmetros + objetivos numerados + formato de saída.
// Os metadados de exibição ficam espelhados em src/data/problemTypes.ts (as funções Deno não importam de src/).

export type ProblemTypeId =
  | "phenomenon" | "case_open" | "decision" | "incident" | "data"
  | "dilemma" | "policy" | "design" | "communication" | "staged";

export interface GenerationOptions {
  level?: "ciclo_basico" | "intermediario" | "internato" | "pos";
  setting?: "hospital" | "aps" | "comunitaria" | "laboratorio" | "gestao";
  openness?: "structured" | "semi" | "open";
  stages?: number;
  length?: "short" | "medium" | "long";
  extras?: string[];
  discipline?: string;
  review_pass?: boolean;
}

interface TypeModule {
  label: string;
  hasPatient: boolean;
  module: string;
}

export const DEFAULT_PROBLEM_TYPE: ProblemTypeId = "case_open";

export const PROBLEM_TYPES: Record<ProblemTypeId, TypeModule> = {
  phenomenon: {
    label: "Fenômeno a explicar",
    hasPatient: false,
    module: `TIPO: FENÔMENO A EXPLICAR.
Descreva uma observação intrigante (um resultado, uma diferença entre situações, um comportamento inesperado) que só se explica dominando os mecanismos dos objetivos.
Estrutura: contexto curto e plausível; dados ou observações com pelo menos uma diferença ou anomalia a explicar; nenhuma explicação.
Paciente NÃO é obrigatório. Use paciente só se for natural para o fenômeno.
Evite: explicar o mecanismo, terminar com "explique", forçar um paciente só para parecer clínico.`,
  },
  case_open: {
    label: "Caso diagnóstico aberto",
    hasPatient: true,
    module: `TIPO: CASO DIAGNÓSTICO ABERTO.
Apresente uma pessoa real com a queixa nas palavras dela, dados parciais (história, antecedentes, alguns achados) e pelo menos uma informação enganosa ou irrelevante.
Não escreva o diagnóstico, não inclua exames conclusivos nem exame físico completo e perfeito. Deixe lacunas que o grupo precisará identificar.
Evite: diagnóstico implícito demais, texto em formato de prontuário organizado, pergunta final.`,
  },
  decision: {
    label: "Decisão com compromissos",
    hasPatient: true,
    module: `TIPO: DECISÃO COM COMPROMISSOS.
Defina quem decide, até quando e com que autoridade. Apresente duas ou mais alternativas plausíveis cujos critérios se contradizem (eficácia x segurança x custo x preferência), com informação incompleta e prazo.
Não deixe uma alternativa claramente correta e não dê o peso de cada critério.`,
  },
  incident: {
    label: "Incidente e análise de causa",
    hasPatient: true,
    module: `TIPO: INCIDENTE E ANÁLISE DE CAUSA.
Descreva primeiro o desfecho adverso. Depois ofereça fragmentos de registros (prescrição, horários, passagem de plantão, resultados, comunicação) com lacunas que exigem pedir mais informação.
Não aponte culpado e não entregue a cadeia causal pronta. A causa deve ser sistêmica e reconstruível a partir das pistas.`,
  },
  data: {
    label: "Dados e evidência",
    hasPatient: false,
    module: `TIPO: DADOS E EVIDÊNCIA.
Apresente um contexto breve e um conjunto de dados verossímeis (tabela em texto simples, resultados, trecho de estudo) com um ou dois resultados inesperados e limitações a descobrir (viés, erro de coleta, dado faltante).
Os números devem ser coerentes entre si. Não escreva a interpretação.`,
  },
  dilemma: {
    label: "Dilema ético e profissional",
    hasPatient: true,
    module: `TIPO: DILEMA ÉTICO E PROFISSIONAL.
Coloque pessoas com interesses legítimos e conflitantes, pressão de tempo e regras institucionais que se contradizem. Nenhuma saída satisfaz todos.
Sem vilão, sem resposta ética única, sem moral da história.`,
  },
  policy: {
    label: "Política e saúde coletiva",
    hasPatient: false,
    module: `TIPO: POLÍTICA E SAÚDE COLETIVA.
Parta de um indicador ou queixa de um serviço ou comunidade, com atores de visões diferentes, dados parciais, restrições de recurso e um pedido de proposta com prazo.
Não mencione a solução e não deixe recursos ilimitados.`,
  },
  design: {
    label: "Projeto e design",
    hasPatient: false,
    module: `TIPO: PROJETO E DESIGN.
Descreva a necessidade e os usuários, as restrições (tempo, equipe, regulação), os critérios de sucesso e nomeie o produto esperado (protocolo, fluxo, material, intervenção).
Não forneça modelo de solução e não use restrições irreais.`,
  },
  communication: {
    label: "Comunicação e interprofissional",
    hasPatient: true,
    module: `TIPO: COMUNICAÇÃO E INTERPROFISSIONAL.
Defina dois ou mais interlocutores com papéis claros, o objetivo da conversa, o obstáculo e a informação que cada lado tem e o outro não. A resistência precisa ter motivo plausível.
Não entregue roteiro pronto nem interlocutor totalmente colaborativo.`,
  },
  staged: {
    label: "Caso em etapas",
    hasPatient: true,
    module: `TIPO: CASO EM ETAPAS (revelação progressiva).
Divida em etapas. Etapa 1 traz a apresentação inicial incompleta. As seguintes trazem dados novos que confirmam ou derrubam hipóteses e a evolução. Cada etapa deve mudar a história e terminar sem pergunta de estudo.
Preencha o campo "stages" com um item por etapa e deixe "scenario" com a Etapa 1.`,
  },
};

export function isProblemType(v: unknown): v is ProblemTypeId {
  return typeof v === "string" && v in PROBLEM_TYPES;
}

export const NUCLEO_PBL = `Você é um designer experiente de problemas para Aprendizagem Baseada em Problemas (PBL) em cursos de saúde.
Você escreve o GATILHO que o grupo tutorial vai receber. O gatilho NÃO é uma aula, nem um resumo, nem uma prova.

REGRAS DE QUALIDADE (sempre):
1. Alinhamento: cada objetivo de aprendizagem deve poder ser alcançado a partir de ao menos uma pista do texto. Nunca cite ou parafraseie os objetivos no texto do aluno.
2. Abertura: não escreva o diagnóstico, o conceito-chave nem a conclusão. Não termine com perguntas de estudo ("explique", "quais os mecanismos"). O grupo é quem formula as questões de aprendizagem.
3. Pistas e ruído: misture dados relevantes com alguns neutros ou enganosos. Deixe lacunas realistas.
4. Realismo: contexto, papéis, unidades e valores plausíveis e coerentes entre si. Não invente referências, normas ou estudos.
5. Conexão: ative conhecimento prévio do nível indicado e, quando fizer sentido, integre aspectos biológicos, técnicos, sociais e éticos.
6. Português brasileiro, linguagem natural da situação (não de prontuário, salvo se o tipo pedir).
7. Termos que o nível indicado provavelmente desconhece devem aparecer em número administrável (4 a 8) e ir para o glossário do tutor. Prefira termos realmente novos para o nível (fisiopatologia, siglas, nomes populares, conceitos); evite fármacos e condições comuns na formação do público. Cada termo do glossário deve ser uma palavra ou expressão que aparece literalmente no texto do aluno, com definição neutra e curta (o que é), sem interpretar o caso e sem dizer o que o termo indica neste paciente. A interpretação clínica vai só em "tutor_guide".
8. Perguntas do tutor ("questions"): abertas e sem pressupor a resposta. Não use nelas o nome do diagnóstico, da causa, do mecanismo nem categorias que os entreguem (ex.: "iatrogênico", "efeito adverso", "interação", "falha terapêutica") se o texto do aluno não as usa.
9. Coerência clínica: use semiologia e terminologia padrão. Não combine achados que se contradizem (ex.: edema graduado em cruzes e "sem cacifo"), não invente expressões ou jargões e não use idiomatismos distorcidos. Todo achado relevante deve ser plausível para o contexto: se um sintoma não tem relação com os fármacos ou condições citados, trate-o conscientemente como ruído, nunca como pista aparente.`;

const LEVEL_TXT: Record<string, string> = {
  ciclo_basico: "1º-2º ano (ciclo básico): vocabulário acessível, poucas variáveis, conhecimento prévio limitado.",
  intermediario: "3º-4º ano: já domina bases; pode integrar mais de uma área.",
  internato: "internato/estágio: raciocínio profissional, decisões com responsabilidade.",
  pos: "pós-graduação: alta complexidade, evidência conflitante, nuances.",
};
const SETTING_TXT: Record<string, string> = {
  hospital: "hospital (enfermaria/UTI)",
  aps: "atenção primária",
  comunitaria: "farmácia comunitária",
  laboratorio: "laboratório ou pesquisa",
  gestao: "serviço ou gestão",
};
const OPEN_TXT: Record<string, string> = {
  structured: "ESTRUTURADO: informação mais organizada, poucas lacunas, uma linha de investigação clara.",
  semi: "SEMIABERTO: lacunas moderadas e algum ruído.",
  open: "ABERTO: muitas lacunas, ruído relevante, mais de um caminho de investigação.",
};
const LEN_WORDS: Record<string, string> = { short: "cerca de 150", medium: "cerca de 300", long: "cerca de 500" };

export function buildSystemPrompt(type: ProblemTypeId, opts: GenerationOptions): string {
  const t = PROBLEM_TYPES[type];
  const extras = opts.extras ?? ["tutor_guide", "glossary"];
  const wantDossier = extras.includes("patient_dossier") && t.hasPatient;
  const stages = type === "staged" ? Math.min(Math.max(opts.stages || 3, 2), 4) : Math.min(Math.max(opts.stages || 1, 1), 4);

  const params = [
    `Nível dos alunos: ${LEVEL_TXT[opts.level || "intermediario"] ?? LEVEL_TXT.intermediario}`,
    `Cenário de prática: ${SETTING_TXT[opts.setting || ""] ?? "o mais coerente com os objetivos"}`,
    `Abertura: ${OPEN_TXT[opts.openness || "semi"] ?? OPEN_TXT.semi}`,
    `Tamanho do texto do aluno (soma das etapas): ${LEN_WORDS[opts.length || "medium"] ?? LEN_WORDS.medium} palavras`,
    opts.discipline ? `Disciplina/área: ${opts.discipline}` : "",
    stages > 1 ? `Revelação em ${stages} etapas (campo "stages").` : "Texto único.",
  ].filter(Boolean).join("\n");

  const format = `FORMATO DE SAÍDA: responda SOMENTE com um objeto JSON válido, sem markdown e sem texto fora do JSON:
{
  "title": "título curto e neutro que NÃO revele a resposta",
  "scenario": "texto do problema para o aluno",
  "stages": ${stages > 1 ? `[{"label":"Etapa 1","text":"..."}]` : "[]"},
  "glossary": [{"term":"termo","definition":"definição para uso do tutor"}],
  "questions": ["pergunta socrática do tutor"],
  "tutor_guide": {
    "expected_learning_issues": [{"issue":"questão de aprendizagem esperada","objective_index":1}],
    "key_cues": [{"cue":"pista do texto","why_it_matters":"o que ela deve provocar"}],
    "likely_hypotheses": ["hipótese que o grupo provavelmente levantará"],
    "pitfalls": ["armadilha ou erro comum a observar"]
  },
  "coverage": [{"objective_index":1,"where_in_text":"trecho ou dado do texto que provoca este objetivo"}]${wantDossier ? `,
  "patient_dossier": "informações ocultas que só o paciente simulado conhece e revela conforme perguntado: história, hábitos, contexto psicossocial, exames prévios"` : ""}
}
Instruções do JSON: ${stages > 1 ? `"stages" deve ter ${stages} itens e "scenario" repete o texto da Etapa 1. ` : `"stages" fica vazio. `}"questions" tem 5 a 8 perguntas abertas que NÃO respondem o problema. "objective_index" refere-se à numeração dos objetivos fornecidos. Todo objetivo deve aparecer em "coverage".`;

  return [NUCLEO_PBL, t.module, "PARÂMETROS:\n" + params, format].join("\n\n");
}

export function numberObjectives(raw: string): { text: string; count: number } {
  const lines = raw.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(Boolean);
  return { text: lines.map((l, i) => `${i + 1}. ${l}`).join("\n"), count: lines.length };
}

export function buildReviewPrompt(type: ProblemTypeId, objectivesNumbered: string): string {
  return `Você é um revisor crítico de problemas PBL. Audite o problema abaixo contra os objetivos numerados e o tipo "${PROBLEM_TYPES[type].label}".
Verifique: (a) cobertura: algum objetivo sem pista no texto; (b) vazamento: o texto NOMEIA o diagnóstico, o mecanismo ou a conclusão, ou afirma a relação causal (ex.: "a tosse começou por causa do remédio"). Apresentar fatos e pistas, mesmo marcantes ou próximos no tempo, NÃO é vazamento: o grupo precisa de pistas para atingir os objetivos, e o paciente pode relatar sintomas e uso de fármacos sem ligá-los. Só sinalize vazamento se a conclusão estiver dita ou praticamente dita; (c) abertura: há pergunta de estudo explícita no enunciado, ou alguma pergunta do tutor ou definição do glossário entrega a resposta, isto é, NOMEIA ou pressupõe diagnóstico, causa, mecanismo ou categoria que o texto do aluno não traz (ex.: "o problema iatrogênico..."; glossário que explica o que o termo indica neste caso). Pergunta que apenas retoma sintomas ou dados já presentes no texto, mesmo orientando o raciocínio, NÃO é falha: no máximo severidade baixa; (d) realismo: números, unidades ou fatos incoerentes, incluindo contradições internas como parentesco, idades, datas, doses, achados de exame que se contradizem (ex.: edema em cruzes "sem cacifo"), terminologia semiológica não padrão, expressões inventadas ou distorcidas e nomes de fármacos genéricos demais para o nível pedido; (e) forma: o texto segue a estrutura do tipo (apenas o tipo "Caso em etapas" tem seção de etapas; para os demais tipos não exija etapas nem trate a ausência delas como falha); (f) ruído: não há nenhuma pista irrelevante, ou há tanta que atrapalha.
Seja rigoroso e específico. Não reescreva o problema.
Responda SOMENTE com JSON: {"passed": true|false, "flags":[{"check":"cobertura|vazamento|abertura|realismo|forma|ruido","severity":"alta|media|baixa","detail":"o que está errado e onde"}]}
"passed" é false se houver qualquer flag de severidade alta.

OBJETIVOS:
${objectivesNumbered}`;
}

export function extractJson(text: string): any {
  const cleaned = text.replace(/```(?:json)?/gi, "");
  const m = cleaned.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("No JSON found");
  return JSON.parse(m[0]);
}
