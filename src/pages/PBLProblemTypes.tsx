import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowUp, GraduationCap } from "lucide-react";
import { PROBLEM_TYPES } from "@/data/problemTypes";
import "./pbl-guide.css";

type Tone = "blue" | "orange" | "green" | "dark";

// Conteúdo didático de cada tipo. Os ids seguem src/data/problemTypes.ts.
// Os exemplos são ilustrativos (mesmo objetivo de farmacologia em todos) e devem ser revisados antes de uso em aula.
const DOCS: Record<string, { structure: string[]; tutor: string; example: string }> = {
  phenomenon: {
    structure: ["Descrição neutra de uma observação ou fenômeno", "Dados com uma diferença ou anomalia a explicar", "Contexto curto e plausível", "Nenhum diagnóstico e nenhuma pergunta de estudo"],
    tutor: "O que sabemos? Que mecanismos poderiam explicar a diferença? O que precisamos estudar?",
    example: "Na enfermaria, dois pacientes recebem a mesma dose de gentamicina por quilo. No quinto dia, a concentração antes da dose seguinte é 0,4 mg/L em um e 3,1 mg/L no outro. O segundo teve a creatinina subindo no período e diz que 'o ouvido está apitando'.",
  },
  case_open: {
    structure: ["Pessoa com a queixa nas próprias palavras", "Dados parciais de história, antecedentes e achados", "Ao menos uma informação enganosa ou irrelevante", "Sem diagnóstico e sem exames conclusivos"],
    tutor: "Que hipóteses explicam o quadro? Que dado falta? Que dado não encaixa?",
    example: "Homem de 72 anos, internado há cinco dias por infecção urinária, diz à enfermeira que anda com 'um chiado no ouvido' e enjoo ao levantar. Está mais sonolento à tarde. Não há exames novos desde a admissão.",
  },
  decision: {
    structure: ["Quem decide, até quando e com que autoridade", "Duas ou mais alternativas plausíveis", "Critérios que se contradizem (eficácia, segurança, custo)", "Informação incompleta e prazo"],
    tutor: "Que critérios importam? Que informação mudaria a decisão? Que risco aceitamos?",
    example: "A farmácia clínica deve recomendar, em duas horas, entre um aminoglicosídeo e um beta-lactâmico para um paciente de 78 anos com bacteremia por bacilo gram-negativo e função renal reduzida. O paciente já tem leve perda auditiva.",
  },
  incident: {
    structure: ["Desfecho adverso descrito primeiro", "Fragmentos de registros, horários e comunicação", "Lacunas que exigem pedir mais informação", "Nenhum culpado óbvio"],
    tutor: "O que aconteceu? Em que ponto o sistema falhou? Que barreira poderia ter funcionado?",
    example: "Uma paciente de 80 anos recebeu gentamicina por três dias e foi encontrada com diurese reduzida. Trechos do prontuário: troca de plantão no segundo dia, creatinina colhida no segundo dia e liberada no terceiro, alerta de função renal desativado na unidade.",
  },
  data: {
    structure: ["Contexto breve de quem gerou os dados", "Tabela, resultado ou trecho de estudo", "Um ou dois resultados inesperados", "Limitações do dado a descobrir"],
    tutor: "O que os dados mostram? O que não mostram? Que viés ou erro de medida pode existir?",
    example: "A farmácia reuniu o monitoramento de seis pacientes em gentamicina: dose por quilo, concentração antes da dose, creatinina inicial e no quinto dia. Os dois pacientes com maior concentração têm creatinina em elevação. Em dois registros falta o horário real da coleta.",
  },
  dilemma: {
    structure: ["Pessoas com interesses legítimos e conflitantes", "Pressão de tempo", "Regras institucionais que se contradizem", "Nenhuma saída que satisfaça todos"],
    tutor: "Quem é afetado? Que valores estão em jogo? Que direito é limitado em cada saída?",
    example: "Um músico de 60 anos com bacteremia grave recusa o aminoglicosídeo porque teme perder a audição. A equipe diz que a alternativa cobre pior o agente. A família pede que ele aceite. O paciente tem capacidade de decisão.",
  },
  policy: {
    structure: ["Indicador ou queixa de um serviço ou comunidade", "Atores com visões diferentes", "Dados parciais e restrições de recurso", "Pedido de uma proposta com prazo"],
    tutor: "Qual é o problema real? Quem decide? Que dado falta? Que efeito colateral a proposta pode ter?",
    example: "A comissão de controle de infecção notou aumento de insuficiência renal aguda em pacientes que usaram aminoglicosídeo no semestre. A direção pede uma proposta em trinta dias, sem aumentar a equipe. A farmácia diz que não consegue monitorar tudo.",
  },
  design: {
    structure: ["Necessidade e usuários", "Restrições de tempo, equipe e regulação", "Critérios de sucesso declarados", "Produto esperado nomeado"],
    tutor: "Para quem é? O que precisa fazer? Como vamos saber que funciona?",
    example: "A clínica médica quer uma rotina de uma página para ajustar a dose e monitorar pacientes em aminoglicosídeo. Hoje cada plantonista faz de um jeito. A rotina será usada por enfermagem e médicos e precisa de uma medida de que funcionou.",
  },
  communication: {
    structure: ["Dois ou mais interlocutores com papéis claros", "Objetivo da conversa e obstáculo", "Informação que cada lado tem e o outro não", "Material para ensaiar a conversa"],
    tutor: "O que precisa ser dito? O que a outra pessoa já sabe? Como checar se entendeu?",
    example: "Você vai orientar um paciente em gentamicina que diz que 'não vai mais deixar colherem sangue'. A enfermeira diz que o horário da coleta precisa ser respeitado. Planeje a conversa com os dois.",
  },
  staged: {
    structure: ["Etapa 1: apresentação inicial incompleta", "Etapa 2: dados novos que confirmam ou derrubam hipóteses", "Etapa 3: evolução ou desfecho", "Cada etapa termina sem pergunta de estudo"],
    tutor: "Que hipóteses mantemos depois deste dado novo? Que informação pedimos agora?",
    example: "Etapa 1: idoso em tratamento de infecção urinária com gentamicina queixa-se de zumbido. Etapa 2: creatinina sobe de 1,0 para 1,6 mg/dL em 72 horas. Etapa 3: o fármaco é suspenso e a creatinina estabiliza em 1,4.",
  },
};

const VERB_TABLE: Array<[string, string]> = [
  ["explicar, descrever, relacionar, justificar", "Fenômeno a explicar"],
  ["diagnosticar, diferenciar, reconhecer o quadro", "Caso diagnóstico aberto"],
  ["escolher, decidir, indicar, ajustar, priorizar", "Decisão com compromissos"],
  ["analisar erro, investigar causa, rastrear falha", "Incidente e análise de causa"],
  ["interpretar, avaliar dados ou evidência, calcular", "Dados e evidência"],
  ["argumentar, ponderar valores, lidar com conflito", "Dilema ético e profissional"],
  ["propor programa, planejar ação coletiva, gerir", "Política e saúde coletiva"],
  ["elaborar protocolo, projetar, construir fluxo", "Projeto e design"],
  ["comunicar, orientar, aconselhar, negociar", "Comunicação e interprofissional"],
  ["acompanhar evolução, reavaliar ao longo do tempo", "Caso em etapas"],
];

function Heading({ n, tone = "blue", eyebrow, title }: { n: string; tone?: Tone; eyebrow: string; title: string }) {
  return <div className="pbl-section-heading"><span className={`pbl-section-number ${tone}`}>{n}</span><div><div className="pbl-eyebrow">{eyebrow}</div><h2>{title}</h2></div></div>;
}

function Notice({ tone, icon, title, children }: { tone: "blue" | "green" | "amber"; icon: string; title: string; children: React.ReactNode }) {
  return <div className={`pbl-notice pbl-notice-${tone}`}><span className="pbl-notice-icon">{icon}</span><div><strong>{title}</strong><p>{children}</p></div></div>;
}

export default function PBLProblemTypes() {
  const navigate = useNavigate();
  return <div className="pbl-doc">
    <a className="pbl-skip-link" href="#pbl-tipos-conteudo">Pular para o conteúdo</a>
    <header className="pbl-topbar"><div className="pbl-topbar-inner">
      <button className="pbl-brand" onClick={() => navigate("/")} aria-label="PBL Virtual — início"><span className="pbl-brand-mark"><GraduationCap className="h-4 w-4" /></span><span>PBL Virtual</span></button>
      <div className="pbl-topbar-actions"><span className="pbl-status-dot"><i aria-hidden="true" /> Guia do professor</span><button className="pbl-home-button" onClick={() => navigate("/como-funciona")}>Voltar ao guia</button><button className="pbl-print-button" onClick={() => window.print()}>Imprimir página</button></div>
    </div></header>

    <main id="pbl-tipos-conteudo">
      <section className="pbl-hero"><div className="pbl-hero-inner">
        <button className="pbl-detail-back" onClick={() => navigate("/como-funciona#professor-prepara")}><ArrowLeft className="h-4 w-4" /> Preparar a sala e o cenário</button>
        <div className="pbl-eyebrow">Criação de problemas com IA</div>
        <h1>Tipos de problema PBL</h1>
        <p className="pbl-hero-lead">Nem todo problema de PBL precisa ser um caso clínico. Este guia mostra os dez tipos que o gerador oferece, quando usar cada um e como revisar o texto antes de levá-lo à turma.</p>
      </div></section>

      <div className="pbl-page-shell">
        <aside className="pbl-side-nav" aria-label="Navegação desta página"><div className="pbl-side-nav-title">Nesta página</div><nav>
          <a href="#por-que">Por que escolher um tipo</a>
          <a href="/como-funciona/metodologia">Metodologia de geração</a>
          <a href="#como-gerar">Como gerar um problema</a>
          <a href="#escolher">Como escolher o tipo</a>
          <a href="#tipos">Os dez tipos</a>
          <a href="#parametros">Parâmetros</a>
          <a href="#revisao">Revisão e guia do tutor</a>
          <a href="#boas-praticas">Boas práticas</a>
          <a href="#duvidas">Dúvidas comuns</a>
        </nav></aside>

        <div className="pbl-content-column">
          <section className="pbl-content-section" id="por-que"><Heading n="01" eyebrow="Ideia central" title="Por que escolher um tipo de problema" />
            <p>Um bom gatilho de PBL deixa o grupo descobrir o que precisa estudar. Quando o texto já traz diagnóstico, dados organizados e uma pergunta final, ele vira um caso para aplicar conhecimento, e não um problema para investigar. A literatura de PBL descreve esses dois métodos como diferentes e trata a abertura do problema como uma escolha de desenho.</p>
            <p>Por isso o gerador pede que você diga <strong>qual tipo de problema</strong> quer a partir dos mesmos objetivos de aprendizagem. Um objetivo de "decidir entre condutas" pede um problema de decisão. Um objetivo de "entender um mecanismo" pede um fenômeno a explicar. Um caso clínico continua disponível, mas passa a ser uma entre várias opções.</p>
            <Notice tone="blue" icon="i" title="O texto gerado é um rascunho">A IA monta a estrutura e as pistas. Quem confere a correção técnica, o realismo dos números e a adequação à sua turma é você, antes de enviar às salas. Quer saber em que a geração se baseia? Leia a <a href="/como-funciona/metodologia" onClick={(e) => { e.preventDefault(); navigate("/como-funciona/metodologia"); }}>metodologia de geração de problemas</a>.</Notice>
          </section>

          <section className="pbl-content-section" id="como-gerar"><Heading n="02" tone="green" eyebrow="Passo a passo" title="Como gerar um problema" />
            <div className="pbl-step-list">
              {[
                ["Abra Cenários", "No painel administrativo, escolha a instituição e o curso e abra a aba Cenários. A opção Gerar com IA aparece quando o plano da instituição inclui geração por IA."],
                ["Escreva os objetivos", "Liste os objetivos de aprendizagem, um por linha. Use verbos claros, como explicar, decidir ou analisar. Eles orientam a sugestão de tipo."],
                ["Escolha o tipo", "Clique em um dos tipos. Se os objetivos indicarem um tipo diferente do escolhido, aparece uma sugestão acima da lista. Você pode aceitar ou ignorar."],
                ["Ajuste os parâmetros", "Defina nível, cenário de prática, abertura e tamanho. Em Caso em etapas, escolha o número de etapas."],
                ["Gere e revise", "Clique em Gerar Problema. Leia o texto, a revisão automática, a cobertura dos objetivos e o guia do tutor. Edite o que precisar."],
                ["Salve e libere", "Dê um título, associe a um módulo e salve na biblioteca. Depois use Liberar para turmas, como nos demais cenários."],
              ].map(([t, d], i) => <div className="pbl-step-row" key={t}><span className="pbl-step-badge">{i + 1}</span><div><strong>{t}</strong><p>{d}</p></div></div>)}
            </div>
          </section>

          <section className="pbl-content-section" id="escolher"><Heading n="03" tone="orange" eyebrow="Decisão" title="Como escolher o tipo" />
            <p>Comece pelo verbo principal do seu objetivo de aprendizagem. A tabela mostra a correspondência que o sistema usa para sugerir o tipo.</p>
            <div className="pbl-principles">{VERB_TABLE.map(([verbs, type]) => <div key={type}><b>{type}</b><span>Verbos nos objetivos: {verbs}.</span></div>)}</div>
            <Notice tone="amber" icon="!" title="Objetivos de naturezas diferentes">Se os objetivos pedem processos muito diferentes (por exemplo, explicar um mecanismo e decidir uma conduta), prefira o tipo que corresponde ao objetivo mais importante, ou gere dois problemas separados.</Notice>
          </section>

          <section className="pbl-content-section" id="tipos"><Heading n="04" eyebrow="Catálogo" title="Os dez tipos de problema" />
            <p>Cada tipo tem uma estrutura própria. Os exemplos abaixo usam o mesmo objetivo (ajuste de gentamicina na insuficiência renal) para mostrar como a forma muda. São textos ilustrativos, não saída garantida do sistema.</p>
            <div className="pbl-faq">
              {PROBLEM_TYPES.map((t, i) => {
                const d = DOCS[t.id];
                return <details key={t.id}>
                  <summary>{String(i + 1).padStart(2, "0")} · {t.name}: {t.short.toLowerCase()}</summary>
                  <p><strong>Quando usar.</strong> {t.useWhen}</p>
                  <p><strong>Estrutura do texto.</strong></p>
                  <ul style={{ margin: "0 0 10px", paddingLeft: 20, fontSize: 13, lineHeight: 1.6 }}>{d.structure.map((s) => <li key={s}>{s}</li>)}</ul>
                  <p><strong>O que o gerador evita.</strong> {t.avoid}</p>
                  <p><strong>Perguntas do tutor.</strong> {d.tutor}</p>
                  <p><strong>Exemplo ilustrativo.</strong> {d.example}</p>
                </details>;
              })}
            </div>
          </section>

          <section className="pbl-content-section" id="parametros"><Heading n="05" tone="green" eyebrow="Configuração" title="Parâmetros da geração" />
            <div className="pbl-principles">
              <div><b>Nível</b><span>Ajusta o vocabulário e a complexidade: 1º-2º ano, 3º-4º ano, internato ou pós-graduação.</span></div>
              <div><b>Cenário de prática</b><span>Hospital, atenção primária, farmácia comunitária, laboratório ou gestão. Em Automático, a IA escolhe o mais coerente.</span></div>
              <div><b>Abertura</b><span>Estruturado traz mais organização e menos lacunas. Aberto traz mais lacunas e ruído, com mais de um caminho de investigação.</span></div>
              <div><b>Tamanho</b><span>Curto (cerca de 150 palavras), médio (300) ou longo (500).</span></div>
              <div><b>Etapas</b><span>Só no Caso em etapas: de 2 a 4 etapas, reveladas em rodadas.</span></div>
              <div><b>Dossiê do paciente</b><span>Nos tipos com paciente, gera as informações ocultas para o simulador de paciente com IA.</span></div>
            </div>
            <Notice tone="blue" icon="i" title="Caso em etapas na sala">Ao enviar o cenário para a sala, os alunos veem só a Etapa 1. Na tela da sessão, o tutor usa o botão "Liberar etapa N" quando a turma terminar de discutir a etapa anterior, e o texto novo aparece para todos em tempo real. Cenários em etapas salvos antes desta versão continuam como texto único.</Notice>
          </section>

          <section className="pbl-content-section" id="revisao"><Heading n="06" tone="orange" eyebrow="Qualidade" title="Revisão automática e guia do tutor" />
            <p>Depois de gerar, a tela mostra quatro blocos além do texto do problema.</p>
            <div className="pbl-principles">
              <div><b>Revisão automática</b><span>Uma segunda leitura confere cobertura dos objetivos, vazamento do diagnóstico ou conceito, pergunta de estudo no enunciado, realismo e forma do tipo. Se reprovar, o texto é regenerado uma vez.</span></div>
              <div><b>Cobertura dos objetivos</b><span>Para cada objetivo, o trecho do texto que o provoca. Objetivo sem trecho é um aviso para ajustar o problema.</span></div>
              <div><b>Guia do tutor</b><span>Questões de aprendizagem esperadas, pistas-chave, hipóteses prováveis e armadilhas. Fica oculto do aluno.</span></div>
              <div><b>Perguntas para o tutor</b><span>Perguntas abertas para mediar a discussão sem entregar a resposta.</span></div>
            </div>
            <Notice tone="amber" icon="!" title="A revisão automática não substitui a sua">Ela encontra vazamentos e lacunas com boa frequência, mas não garante a correção clínica ou farmacológica. Confira doses, valores e condutas antes de usar em aula.</Notice>
          </section>

          <section className="pbl-content-section" id="boas-praticas"><Heading n="07" tone="dark" eyebrow="Prática" title="Boas práticas ao usar o gerador" />
            <div className="pbl-principles">
              <div><b>Escreva objetivos específicos</b><span>"Explicar por que a gentamicina exige ajuste na insuficiência renal" gera um problema melhor do que "estudar aminoglicosídeos".</span></div>
              <div><b>Comece pela abertura semiaberta</b><span>Se o grupo ficar perdido, gere de novo com Estruturado. Se ficar fácil demais, use Aberto.</span></div>
              <div><b>Edite o texto</b><span>Troque nomes, contexto e dados pela realidade da sua instituição. Problemas com contexto local engajam mais.</span></div>
              <div><b>Não revele os objetivos</b><span>Se o texto citar o que o grupo deve estudar, reescreva. O grupo define as questões de aprendizagem.</span></div>
              <div><b>Teste com um colega</b><span>Peça a outro professor para ler o problema sem os objetivos e dizer o que estudaria. Compare com o que você pretendia.</span></div>
              <div><b>Varie os tipos ao longo do módulo</b><span>Alternar fenômeno, decisão e caso treina formas diferentes de raciocínio.</span></div>
            </div>
          </section>

          <section className="pbl-content-section pbl-faq" id="duvidas"><Heading n="?" eyebrow="Ajuda rápida" title="Dúvidas comuns" />
            <details><summary>Não vejo a opção Gerar com IA. O que fazer?</summary><p>A geração por IA depende do plano da instituição. Se o plano não inclui, a opção não aparece. Fale com o administrador da instituição.</p></details>
            <details><summary>O sistema sugeriu um tipo diferente do que eu queria. Preciso aceitar?</summary><p>Não. A sugestão vem do verbo dos objetivos e serve de atalho. A escolha final é sua.</p></details>
            <details><summary>Posso gerar sem ser caso clínico em uma disciplina de saúde?</summary><p>Sim. Fenômeno, decisão, incidente, dados, política, projeto e comunicação funcionam sem um paciente. Cada um tem o foco no tipo de raciocínio do objetivo.</p></details>
            <details><summary>O texto saiu parecido com um caso clínico, mesmo escolhendo outro tipo.</summary><p>Tente reduzir a abertura para Aberto ou refaça os objetivos com um verbo mais característico do tipo. Se persistir, informe a equipe com o objetivo e o texto gerado.</p></details>
            <details><summary>Os cenários antigos mudam?</summary><p>Não. Cenários já salvos continuam como estão. Só os novos gerados guardam o tipo, o guia do tutor e o mapa de cobertura.</p></details>
            <details><summary>O que acontece se a revisão automática falhar?</summary><p>O problema é entregue normalmente, sem o relatório de qualidade. A revisão é opcional e você pode desligá-la antes de gerar.</p></details>
          </section>

          <div className="pbl-end-note"><span aria-hidden="true">✦</span><p>Escolha o tipo pelo raciocínio que quer treinar, escreva objetivos específicos e use o texto gerado como ponto de partida para o seu próprio problema.</p></div>
        </div>
      </div>
    </main>
    <footer className="pbl-footer"><div><b>PBL Virtual</b><span>Tipos de problema PBL</span></div><button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Voltar ao início <ArrowUp className="inline h-3 w-3" /></button></footer>
  </div>;
}
