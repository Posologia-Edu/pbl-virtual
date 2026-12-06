import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowUp, GraduationCap } from "lucide-react";
import { PROBLEM_TYPES } from "@/data/problemTypes";
import "./pbl-guide.css";

type Tone = "blue" | "orange" | "green" | "dark";

const METHODOLOGY_VERSION = "v1 · dezembro de 2026";

// Fontes. "checked" descreve o que foi de fato lido: resumo/registro, nunca o texto integral, salvo indicação.
const SOURCES: Array<{ who: string; finding: string; use: string; checked: string }> = [
  { who: "Barrows (1986)", finding: "\"PBL\" reúne métodos diferentes: aulas com casos, casos como método, casos modificados, PBL e PBL de ciclo fechado. Eles diferem nos objetivos educacionais que atingem.", use: "Um caso fechado e completo se aproxima do método de caso, não do gatilho de PBL. O gerador oferece os dois e deixa claro qual está produzindo.", checked: "Resumo" },
  { who: "Thistlethwaite et al. (2012), BEME 23", finding: "Revisão sistemática de aprendizagem baseada em casos. Não há definição internacional consensual; a aprendizagem baseada em casos e o PBL formam um continuum, do mais estruturado ao mais guiado.", use: "A abertura do problema (estruturado, semiaberto, aberto) é um parâmetro do gerador.", checked: "Resumo" },
  { who: "Jonassen (2000)", finding: "Propõe uma tipologia de problemas que varia em estrutura, complexidade e domínio, de problemas bem estruturados a mal estruturados. Entre os tipos estão tomada de decisão, diagnóstico-solução, análise de falhas (troubleshooting), dilemas, política e projeto.", use: "É a base do catálogo de tipos. Cada tipo pede um processo cognitivo e uma estrutura de texto diferentes.", checked: "Resumo e registros secundários; definições completas de cada tipo não conferidas" },
  { who: "Jonassen & Hung (2008)", finding: "Descrevem três tipos (decisão, diagnóstico-solução e política) e discutem a dificuldade do problema como fator de desenho curricular.", use: "Decisão, diagnóstico e política estão no catálogo. Nível e abertura funcionam como controles de dificuldade.", checked: "Resumo" },
  { who: "Hung (2006), modelo 3C3R", finding: "Componentes centrais do problema: conteúdo, contexto e conexão. Componentes de processamento: pesquisar, raciocinar e refletir.", use: "Inspira a estrutura do guia do tutor e da revisão: conteúdo mapeado, contexto plausível e conexão com o que o aluno já sabe.", checked: "Resumo" },
  { who: "Azer et al. (2012), 12 tips", finding: "Construir casos é um trabalho de equipe e de várias disciplinas. Os autores recomendam um modelo (template) que reflita os objetivos do programa.", use: "Cada tipo de problema tem um modelo próprio de estrutura. A revisão por um professor continua obrigatória.", checked: "Resumo; as doze dicas individuais não foram lidas" },
  { who: "Sockalingam & Schmidt (2011)", finding: "Estudantes (N = 34) apontaram 11 características de bons problemas. A mais importante foi o problema levar aos resultados de aprendizagem desejados.", use: "A cobertura dos objetivos é uma etapa obrigatória e visível ao professor.", checked: "Resumo" },
  { who: "Schmidt, Rotgans & Yew (2011)", finding: "O PBL funciona por ativação do conhecimento prévio e elaboração em grupo, com interesse situacional como segundo mecanismo.", use: "O gatilho deve ativar o que o aluno já sabe e deixar lacunas que exijam elaboração, sem entregar a resposta.", checked: "Resumo" },
  { who: "Dolmans, Snellen-Balendong & van der Vleuten (1997)", finding: "A qualidade dos casos orienta o estudo independente dos alunos. Os autores derivam sete princípios de desenho de casos a partir da pesquisa sobre aprendizagem.", use: "Apoia a ideia de que a qualidade do problema merece uma etapa própria de controle. Os sete princípios não são reproduzidos aqui porque o texto integral não foi lido.", checked: "Resumo; os sete princípios não foram lidos" },
];

const PRINCIPLES: Array<[string, string]> = [
  ["1 · Alinhado aos objetivos", "Cada objetivo precisa poder ser alcançado a partir de uma pista do texto. O gatilho nunca cita os objetivos."],
  ["2 · Aberto, sem enunciar a resposta", "Sem diagnóstico declarado, sem rótulo de conceito e sem pergunta de estudo. Os alunos formulam as questões de aprendizagem."],
  ["3 · Pistas, não resumo", "Dados relevantes misturados a dados neutros ou enganosos, com ruído suficiente para exigir seleção e hipótese."],
  ["4 · Contexto plausível e profissional", "Ambiente, papéis e restrições reais da área, com números e unidades coerentes entre si."],
  ["5 · Conexão e integração", "Liga conhecimento prévio a conhecimento novo e junta aspectos biológicos, técnicos, sociais e éticos quando fizer sentido."],
  ["6 · Adequado ao nível", "Complexidade e vocabulário para o ano do curso. Termos desconhecidos existem, em número administrável (4 a 8)."],
  ["7 · Tipo adequado ao verbo do objetivo", "\"Decidir\" pede um problema de decisão; \"analisar um erro\" pede análise de falha. A forma segue o processo cognitivo."],
  ["8 · Guia do tutor separado", "Questões de aprendizagem esperadas, pistas-chave e armadilhas ficam fora do texto do aluno."],
];

const BASIS: Record<string, string> = {
  phenomenon: "Gatilho clássico de PBL",
  case_open: "Diagnóstico-solução (Jonassen & Hung, 2008)",
  decision: "Tomada de decisão (Jonassen & Hung, 2008)",
  incident: "Análise de falhas (Jonassen, 2000)",
  data: "Análise de dados e evidência",
  dilemma: "Dilemas (Jonassen, 2000)",
  policy: "Política (Jonassen & Hung, 2008)",
  design: "Problemas de projeto (Jonassen, 2000)",
  communication: "Prática de comunicação interprofissional",
  staged: "Revelação progressiva (Barrows, 1986)",
};

const VERB_TABLE: Array<[string, string, string]> = [
  ["explicar, descrever, relacionar, justificar", "Compreender e explicar", "Fenômeno a explicar"],
  ["diagnosticar, diferenciar, reconhecer o quadro", "Raciocínio diagnóstico", "Caso diagnóstico aberto"],
  ["escolher, decidir, indicar, ajustar, priorizar", "Julgamento e decisão", "Decisão com compromissos"],
  ["analisar erro, investigar causa, rastrear falha", "Análise de falhas", "Incidente e análise de causa"],
  ["interpretar, avaliar dados ou evidência, calcular", "Análise de dados", "Dados e evidência"],
  ["argumentar, ponderar valores, lidar com conflito", "Julgamento ético", "Dilema ético e profissional"],
  ["propor programa, planejar ação coletiva, gerir", "Política e gestão", "Política e saúde coletiva"],
  ["elaborar protocolo, projetar, construir fluxo", "Criação", "Projeto e design"],
  ["comunicar, orientar, aconselhar, negociar", "Comunicação", "Comunicação e interprofissional"],
  ["acompanhar evolução, reavaliar ao longo do tempo", "Raciocínio longitudinal", "Caso em etapas"],
];

const REFS: Array<[string, string, string]> = [
  ["Barrows HS. A taxonomy of problem-based learning methods. Medical Education. 1986;20(6):481-486.", "registro", "https://www.bohrium.com/paper-details/a-taxonomy-of-problem-based-learning-methods/811875871789940737-11621"],
  ["Thistlethwaite JE, et al. The effectiveness of case-based learning in health professional education. A BEME systematic review: BEME Guide No. 23. Medical Teacher. 2012;34(6):e421-e444.", "doi", "https://doi.org/10.3109/0142159X.2012.680939"],
  ["Jonassen DH. Toward a design theory of problem solving. Educational Technology Research and Development. 2000;48(4):63-85.", "doi", "https://doi.org/10.1007/BF02300500"],
  ["Jonassen DH, Hung W. All problems are not equal: implications for problem-based learning. Interdisciplinary Journal of Problem-based Learning. 2008;2(2).", "doi", "https://doi.org/10.7771/1541-5015.1080"],
  ["Hung W. The 3C3R model: a conceptual framework for designing problems in PBL. Interdisciplinary Journal of Problem-based Learning. 2006;1(1):55-77.", "doi", "https://doi.org/10.7771/1541-5015.1006"],
  ["Azer SA, Peterson R, Guerrero APS, Edgren G. Twelve tips for constructing problem-based learning cases. Medical Teacher. 2012;34(5):361-367.", "PubMed", "https://pubmed.ncbi.nlm.nih.gov/22452277/"],
  ["Sockalingam N, Schmidt HG. Characteristics of problems for problem-based learning: the students' perspective. Interdisciplinary Journal of Problem-based Learning. 2011;5(1):6-33.", "doi", "https://doi.org/10.7771/1541-5015.1135"],
  ["Schmidt HG, Rotgans JI, Yew EHJ. The process of problem-based learning: what works and why. Medical Education. 2011;45(8):792-806.", "doi", "https://doi.org/10.1111/j.1365-2923.2011.04035.x"],
  ["Dolmans DHJM, Snellen-Balendong H, van der Vleuten CPM. Seven principles of effective case design for a problem-based curriculum. Medical Teacher. 1997;19(3):185-189.", "doi", "https://doi.org/10.3109/01421599709019379"],
];

function Heading({ n, tone = "blue", eyebrow, title }: { n: string; tone?: Tone; eyebrow: string; title: string }) {
  return <div className="pbl-section-heading"><span className={`pbl-section-number ${tone}`}>{n}</span><div><div className="pbl-eyebrow">{eyebrow}</div><h2>{title}</h2></div></div>;
}

function Notice({ tone, icon, title, children }: { tone: "blue" | "green" | "amber"; icon: string; title: string; children: React.ReactNode }) {
  return <div className={`pbl-notice pbl-notice-${tone}`}><span className="pbl-notice-icon">{icon}</span><div><strong>{title}</strong><p>{children}</p></div></div>;
}

export default function PBLMethodology() {
  const navigate = useNavigate();
  return <div className="pbl-doc">
    <a className="pbl-skip-link" href="#pbl-metodologia-conteudo">Pular para o conteúdo</a>
    <header className="pbl-topbar"><div className="pbl-topbar-inner">
      <button className="pbl-brand" onClick={() => navigate("/")} aria-label="PBL Virtual — início"><span className="pbl-brand-mark"><GraduationCap className="h-4 w-4" /></span><span>PBL Virtual</span></button>
      <div className="pbl-topbar-actions"><span className="pbl-status-dot"><i aria-hidden="true" /> Metodologia</span><button className="pbl-home-button" onClick={() => navigate("/como-funciona")}>Voltar ao guia</button><button className="pbl-print-button" onClick={() => window.print()}>Imprimir página</button></div>
    </div></header>

    <main id="pbl-metodologia-conteudo">
      <section className="pbl-hero"><div className="pbl-hero-inner">
        <button className="pbl-detail-back" onClick={() => navigate("/como-funciona/tipos-de-problema")}><ArrowLeft className="h-4 w-4" /> Guia dos tipos de problema</button>
        <div className="pbl-eyebrow">Criação de problemas com IA</div>
        <h1>Como os problemas são gerados</h1>
        <p className="pbl-hero-lead">A base teórica, as regras de redação e os controles de qualidade por trás do gerador de problemas. Esta página explica por que o sistema oferece dez tipos de problema, o que a IA recebe e o que ela não garante.</p>
        <p className="pbl-hero-lead" style={{ fontSize: 13 }}>Metodologia {METHODOLOGY_VERSION}</p>
      </div></section>

      <div className="pbl-page-shell">
        <aside className="pbl-side-nav" aria-label="Navegação desta página"><div className="pbl-side-nav-title">Nesta página</div><nav>
          <a href="#premissa">Premissa</a>
          <a href="#literatura">O que a literatura diz</a>
          <a href="#principios">Princípios de desenho</a>
          <a href="#tipos">Tipos de problema</a>
          <a href="#etapas">Caso em etapas</a>
          <a href="#sugestao">Sugestão do tipo</a>
          <a href="#prompt">O que a IA recebe</a>
          <a href="#antes-depois">Antes e depois</a>
          <a href="#qualidade">Controle de qualidade</a>
          <a href="#limites">Limites e validação</a>
          <a href="#referencias">Referências</a>
        </nav></aside>

        <div className="pbl-content-column">
          <section className="pbl-content-section" id="premissa"><Heading n="01" eyebrow="Ponto de partida" title="Premissa" />
            <p>Um gerador que produz apenas casos clínicos fechados treina uma única forma de raciocínio e entrega ao aluno o trabalho que o PBL quer deixar com o grupo: decidir o que precisa ser estudado. Por isso o gerador parte de três ideias.</p>
            <div className="pbl-principles">
              <div><b>O problema é um gatilho</b><span>O texto deve provocar perguntas, não responder a elas. Quem formula as questões de aprendizagem é o grupo.</span></div>
              <div><b>A forma segue o raciocínio</b><span>Decidir, explicar, analisar um erro e dialogar com um paciente são tarefas diferentes. Cada uma pede uma estrutura de texto própria.</span></div>
              <div><b>A IA propõe, o professor decide</b><span>O texto gerado é um rascunho com estrutura e pistas. A correção técnica e a adequação à turma são conferidas por quem ensina.</span></div>
            </div>
          </section>

          <section className="pbl-content-section" id="literatura"><Heading n="02" tone="green" eyebrow="Base teórica" title="O que a literatura diz sobre construir problemas" />
            <p>Cada fonte abaixo traz o que sustenta e o que mudou no gerador por causa dela. A linha "Conferido" informa o que foi de fato lido. Para a maioria, foram o resumo e o registro do artigo, não o texto integral.</p>
            <div className="pbl-faq">
              {SOURCES.map((s) => <details key={s.who}>
                <summary>{s.who}</summary>
                <p><strong>O que diz.</strong> {s.finding}</p>
                <p><strong>Consequência no gerador.</strong> {s.use}</p>
                <p><strong>Conferido.</strong> {s.checked}.</p>
              </details>)}
            </div>
            <Notice tone="amber" icon="!" title="Sobre o grau de verificação">Nenhuma das fontes acima é citada além do que o resumo ou o registro sustenta. Quando um texto integral for lido, esta página será atualizada.</Notice>
          </section>

          <section className="pbl-content-section" id="principios"><Heading n="03" eyebrow="Regras de redação" title="Princípios de desenho dos problemas" />
            <p>Estes oito princípios são uma <strong>síntese do projeto</strong> a partir das fontes acima e da prática corrente de PBL. Não são a lista de um autor específico. Eles formam o núcleo do prompt e os critérios da revisão automática.</p>
            <div className="pbl-principles">{PRINCIPLES.map(([t, d]) => <div key={t}><b>{t}</b><span>{d}</span></div>)}</div>
          </section>

          <section className="pbl-content-section" id="tipos"><Heading n="04" tone="orange" eyebrow="Catálogo" title="Tipos de problema e sua base" />
            <p>O catálogo tem dez tipos. Cada um tem um módulo de redação próprio, com a estrutura do texto, o que evitar e o estilo das perguntas do tutor. A tabela mostra a inspiração de cada tipo. O detalhe de uso, com exemplos, está no <a href="/como-funciona/tipos-de-problema" onClick={(e) => { e.preventDefault(); navigate("/como-funciona/tipos-de-problema"); }}>guia dos tipos de problema</a>.</p>
            <div className="pbl-principles">{PROBLEM_TYPES.map((t, i) => <div key={t.id}><b>{String(i + 1).padStart(2, "0")} · {t.name}</b><span>{t.useWhen} Base: {BASIS[t.id]}.</span></div>)}</div>
            <Notice tone="blue" icon="i" title="Casos clínicos continuam existindo">O Caso diagnóstico aberto é o tipo padrão em cursos clínicos. Ele deixa de ser o único.</Notice>
          </section>

          <section className="pbl-content-section" id="etapas"><Heading n="05" tone="green" eyebrow="Revelação progressiva" title="Caso em etapas" />
            <p>No Caso em etapas, a informação chega por rodadas. A Etapa 1 traz uma apresentação incompleta. As seguintes trazem dados novos que confirmam ou derrubam hipóteses e a evolução do caso. Cada etapa precisa mudar a história e terminar sem pergunta de estudo.</p>
            <p>Na sala, os alunos veem só a Etapa 1. O tutor libera a próxima quando o grupo termina de discutir a anterior, e o texto novo aparece para todos em tempo real. As etapas seguintes ficam guardadas em um registro que os alunos não leem, então não é possível espiar o que vem depois.</p>
            <Notice tone="blue" icon="i" title="De duas a quatro etapas">O gerador aceita de duas a quatro etapas. Mais do que isso foi tratado como padrão a evitar: o módulo do tipo pede que cada etapa mude a história, e isso fica difícil de sustentar em muitas rodadas.</Notice>
          </section>

          <section className="pbl-content-section" id="sugestao"><Heading n="06" eyebrow="Escolha do tipo" title="Como o sistema sugere o tipo a partir do objetivo" />
            <p>A tela de geração olha o verbo principal de cada objetivo, que indica o processo cognitivo pretendido, e sugere o tipo correspondente. A sugestão é um atalho: o professor sempre escolhe. Ela funciona por uma tabela de palavras no navegador e não gasta cota de IA.</p>
            <div className="pbl-principles">{VERB_TABLE.map(([v, p, t]) => <div key={t}><b>{t}</b><span>Verbos: {v}. Processo: {p}.</span></div>)}</div>
            <p>Na <strong>geração adaptativa</strong>, o raciocínio é parecido, mas parte do desempenho do grupo. A IA recebe uma tabela que liga a natureza da lacuna ao tipo: lacuna de mecanismo pede um fenômeno, lacuna de segurança pede um incidente, e assim por diante. Ela prefere um tipo diferente dos cenários já cursados e registra em uma frase por que escolheu. O professor pode fixar o tipo em vez de usar o modo automático.</p>
          </section>

          <section className="pbl-content-section" id="prompt"><Heading n="07" tone="dark" eyebrow="Transparência" title="O que a IA recebe" />
            <p>O pedido à IA é montado em camadas, sempre na mesma ordem.</p>
            <div className="pbl-step-list">
              {[
                ["Núcleo PBL", "O papel de designer de problemas e as regras fixas de qualidade: alinhamento, abertura, pistas e ruído, realismo, conexão, português natural e glossário administrável."],
                ["Módulo do tipo", "A estrutura de texto e o que evitar para o tipo escolhido."],
                ["Parâmetros", "Nível dos alunos, cenário de prática, abertura, tamanho, número de etapas e disciplina."],
                ["Objetivos numerados", "Os objetivos do professor, numerados, para que a cobertura possa ser conferida objetivo por objetivo."],
                ["Formato de saída", "Um formato estruturado com o texto, as etapas, o glossário, as perguntas do tutor, o guia do tutor e a cobertura."],
              ].map(([t, d], i) => <div className="pbl-step-row" key={t}><span className="pbl-step-badge">{i + 1}</span><div><strong>{t}</strong><p>{d}</p></div></div>)}
            </div>
          </section>

          <section className="pbl-content-section" id="antes-depois"><Heading n="08" tone="orange" eyebrow="Comparação" title="Antes e depois, com o mesmo objetivo" />
            <Notice tone="amber" icon="!" title="Textos ilustrativos">Os dois textos abaixo foram escritos à mão para mostrar a diferença de forma. Não são saída real do sistema e os números são inventados.</Notice>
            <p><strong>Objetivo:</strong> explicar por que a dose de gentamicina precisa ser ajustada na insuficiência renal e como monitorar nefrotoxicidade e ototoxicidade.</p>
            <div className="pbl-principles">
              <div><b>Vinheta clínica fechada</b><span>"Sr. J.M., 72 anos, hipertenso e diabético, internado por pielonefrite complicada. Recebe gentamicina 5 mg/kg/dia. Relata zumbido há dois dias. PA 150/90 mmHg, edema discreto. Creatinina 1,9 mg/dL (basal 1,0). Qual o risco de nefrotoxicidade e ototoxicidade? Como ajustar a dose?"</span><span><strong>Problema:</strong> a creatinina elevada e o zumbido já apontam a conclusão, a última frase diz o que estudar e todas as pistas estão organizadas.</span></div>
              <div><b>Fenômeno a explicar</b><span>"Na enfermaria, dois pacientes recebem a mesma dose de gentamicina por quilo, uma vez ao dia. No quinto dia, a concentração antes da dose seguinte é 0,4 mg/L num e 3,1 mg/L no outro. O segundo teve a creatinina de 0,9 para 1,6 mg/dL e disse que 'o ouvido está apitando'. A equipe pede à farmácia clínica que explique a diferença antes da próxima dose."</span><span><strong>Ganho:</strong> sem pergunta de estudo. Os alunos decidem o que é relevante e formulam as próprias questões. As esperadas ficam no guia do tutor.</span></div>
            </div>
          </section>

          <section className="pbl-content-section" id="qualidade"><Heading n="09" tone="green" eyebrow="Revisão" title="Controle de qualidade do problema gerado" />
            <p>A qualidade do problema orienta o que o grupo vai estudar. Por isso, depois de gerar, o sistema faz uma segunda leitura do texto antes de mostrá-lo ao professor.</p>
            <div className="pbl-principles">
              <div><b>Cobertura</b><span>Algum objetivo ficou sem pista no texto?</span></div>
              <div><b>Vazamento</b><span>O texto declara o diagnóstico, o conceito ou a conclusão?</span></div>
              <div><b>Abertura</b><span>Há pergunta de estudo explícita no enunciado?</span></div>
              <div><b>Realismo</b><span>Números, unidades e fatos são coerentes entre si?</span></div>
              <div><b>Forma</b><span>O texto segue a estrutura do tipo escolhido?</span></div>
              <div><b>Ruído</b><span>Há pistas irrelevantes em quantidade útil, sem poluir?</span></div>
            </div>
            <p>Se a revisão reprova o texto, o sistema regenera uma vez. A revisão e a regeneração contam como uma só geração na cota da instituição. O professor recebe o texto editável, a matriz que liga cada objetivo ao trecho que o provoca, o guia do tutor (oculto do aluno) e os avisos da revisão. Ele decide se ignora um aviso ou gera de novo.</p>
          </section>

          <section className="pbl-content-section" id="limites"><Heading n="10" tone="dark" eyebrow="Honestidade" title="Limites e validação" />
            <Notice tone="amber" icon="!" title="A revisão automática não substitui um especialista">Ela encontra vazamentos e lacunas de cobertura com boa frequência, mas não garante a correção clínica ou farmacológica. Doses, valores e condutas precisam ser conferidos pelo professor antes do uso em aula.</Notice>
            <div className="pbl-principles">
              <div><b>Ainda não validado com professores</b><span>A comparação entre o motor antigo e o novo por uma avaliação cega ainda será feita. Quatro a seis professores darão nota de 1 a 5 em alinhamento, abertura, realismo, adequação ao nível e utilidade para o tutor, sem saber de qual motor veio cada texto. Os resultados serão publicados aqui.</span></div>
              <div><b>Depende do modelo de IA</b><span>Modelos menores seguem pior a estrutura de cada tipo. Se o texto sair parecido com um caso clínico mesmo escolhendo outro tipo, gere de novo ou reescreva os objetivos com um verbo mais característico do tipo.</span></div>
              <div><b>Sem referências inventadas</b><span>O núcleo do prompt proíbe a IA de citar normas, estudos ou referências. Mesmo assim, não use o texto gerado como fonte bibliográfica.</span></div>
            </div>
          </section>

          <section className="pbl-content-section" id="referencias"><Heading n="" eyebrow="Fontes" title="Referências" />
            <ol style={{ paddingLeft: 20, fontSize: 14, lineHeight: 1.65 }}>
              {REFS.map(([t, label, url]) => <li key={url} style={{ marginBottom: 8 }}>{t} <a href={url} target="_blank" rel="noopener noreferrer">{label}</a></li>)}
            </ol>
            <p style={{ fontSize: 13 }}>Pesquisa na literatura feita em dezembro de 2026 por consulta a registros e resumos. A lista de autores de Dolmans et al. (1997) varia entre as bases consultadas; confira no DOI.</p>
          </section>

          <div className="pbl-end-note"><span aria-hidden="true">✦</span><p>O gerador monta o rascunho com método. O que torna o problema bom para a sua turma continua sendo a leitura crítica de quem ensina.</p></div>
        </div>
      </div>
    </main>
    <footer className="pbl-footer"><div><b>PBL Virtual</b><span>Metodologia de geração de problemas · {METHODOLOGY_VERSION}</span></div><button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Voltar ao início <ArrowUp className="inline h-3 w-3" /></button></footer>
  </div>;
}
