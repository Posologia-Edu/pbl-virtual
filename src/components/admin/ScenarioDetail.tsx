import { ReactNode } from "react";
import { ConsoleDrawer } from "@/components/admin/console-ui";
import { Button } from "@/components/ui/button";
import { MetaChip } from "@/components/admin/list-ui";
import { PROBLEM_TYPES } from "@/data/problemTypes";

// Converte qualquer valor salvo (texto, lista ou objeto) em texto seguro para renderizar.
const asText = (v: any): string => {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.map(asText).filter(Boolean).join("; ");
  if (typeof v === "object") return Object.entries(v).map(([k, x]) => `${k}: ${asText(x)}`).join("\n");
  return String(v);
};
const list = (v: any): any[] => (Array.isArray(v) ? v : []);

const LEVEL: Record<string, string> = { ciclo_basico: "Ciclo básico", intermediario: "Intermediário", internato: "Internato", pos: "Pós-graduação" };
const OPEN: Record<string, string> = { structured: "Estruturado", semi: "Semiaberto", open: "Aberto" };
const SETTING: Record<string, string> = { hospital: "Hospital", aps: "Atenção primária", comunitaria: "Farmácia comunitária", laboratorio: "Laboratório", gestao: "Gestão" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h4 className="eyebrow">{title}</h4>
      <div className="text-sm leading-relaxed text-foreground/90">{children}</div>
    </section>
  );
}

/** Gaveta com todas as informações de um cenário: texto completo, guia do tutor, glossário, perguntas e dossiê. */
export default function ScenarioDetail({ scenario, moduleName, onClose, onOpenLibrary }: {
  scenario: any | null; moduleName?: string; onClose: () => void; onOpenLibrary?: () => void;
}) {
  const s = scenario;
  const guide = s?.tutor_guide && typeof s.tutor_guide === "object" ? s.tutor_guide : null;
  const typeMeta = PROBLEM_TYPES.find((t) => t.id === s?.problem_type);
  const params = s?.generation_params && typeof s.generation_params === "object" ? s.generation_params : null;
  const stages = list(s?.stages);
  const coverage = list(s?.objective_map);
  const glossary = list(s?.tutor_glossary);
  const questions = list(s?.tutor_questions);

  return (
    <ConsoleDrawer open={!!s} onOpenChange={(o) => !o && onClose()} eyebrow={moduleName ? `Cenário · ${moduleName}` : "Cenário"} title={s?.title || "Cenário"} wide>
      {s && (
        <div className="space-y-6 pb-8">
          <div className="flex flex-wrap items-center gap-1.5">
            {typeMeta && <MetaChip tone="primary">{typeMeta.name}</MetaChip>}
            <MetaChip>{String(s.content || "").length} caracteres</MetaChip>
            {s.is_adaptive && <MetaChip>Adaptativo</MetaChip>}
            {s.created_at && <MetaChip>Criado em {new Date(s.created_at).toLocaleDateString("pt-BR")}</MetaChip>}
            {params?.level && <MetaChip>{LEVEL[params.level] || params.level}</MetaChip>}
            {params?.setting && <MetaChip>{SETTING[params.setting] || params.setting}</MetaChip>}
            {params?.openness && <MetaChip>{OPEN[params.openness] || params.openness}</MetaChip>}
          </div>

          <Section title="Texto do problema (como o aluno vê)">
            <p className="whitespace-pre-wrap">{asText(s.content)}</p>
          </Section>

          {stages.length > 1 && (
            <Section title={`Etapas (${stages.length})`}>
              <ol className="space-y-3">
                {stages.map((st: any, i: number) => (
                  <li key={i} className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="mb-1 text-xs font-semibold text-muted-foreground">{asText(st?.label) || `Etapa ${i + 1}`}</p>
                    <p className="whitespace-pre-wrap">{asText(st?.text ?? st)}</p>
                  </li>
                ))}
              </ol>
            </Section>
          )}

          {guide && (
            <>
              {list(guide.expected_learning_issues).length > 0 && (
                <Section title="Questões de aprendizagem esperadas">
                  <ul className="list-disc space-y-1 pl-5">
                    {list(guide.expected_learning_issues).map((q: any, i: number) => <li key={i}>{asText(q?.issue ?? q)}{q?.objective_index ? ` (obj. ${asText(q.objective_index)})` : ""}</li>)}
                  </ul>
                </Section>
              )}
              {list(guide.key_cues).length > 0 && (
                <Section title="Pistas-chave">
                  <ul className="list-disc space-y-1 pl-5">
                    {list(guide.key_cues).map((q: any, i: number) => <li key={i}><strong>{asText(q?.cue ?? q)}</strong>{q?.why_it_matters ? `: ${asText(q.why_it_matters)}` : ""}</li>)}
                  </ul>
                </Section>
              )}
              {list(guide.likely_hypotheses).length > 0 && (
                <Section title="Hipóteses prováveis">
                  <ul className="list-disc space-y-1 pl-5">{list(guide.likely_hypotheses).map((q: any, i: number) => <li key={i}>{asText(q)}</li>)}</ul>
                </Section>
              )}
              {list(guide.pitfalls).length > 0 && (
                <Section title="Armadilhas">
                  <ul className="list-disc space-y-1 pl-5">{list(guide.pitfalls).map((q: any, i: number) => <li key={i}>{asText(q)}</li>)}</ul>
                </Section>
              )}
            </>
          )}

          {coverage.length > 0 && (
            <Section title="Cobertura dos objetivos">
              <ul className="space-y-1">{coverage.map((c: any, i: number) => <li key={i}><strong>Objetivo {asText(c?.objective_index)}:</strong> {asText(c?.where_in_text)}</li>)}</ul>
            </Section>
          )}

          {glossary.length > 0 && (
            <Section title="Glossário do tutor">
              <ul className="space-y-1">{glossary.map((g: any, i: number) => <li key={i}><strong>{asText(g?.term)}:</strong> {asText(g?.definition)}</li>)}</ul>
            </Section>
          )}

          {questions.length > 0 && (
            <Section title="Perguntas para o tutor">
              <ol className="list-decimal space-y-1 pl-5">{questions.map((q: any, i: number) => <li key={i}>{asText(q)}</li>)}</ol>
            </Section>
          )}

          {s.patient_dossier && (
            <Section title="Dossiê oculto do paciente (só o tutor vê)">
              <p className="whitespace-pre-wrap rounded-xl border border-border bg-muted/30 p-3">{asText(s.patient_dossier)}</p>
            </Section>
          )}

          {onOpenLibrary && (
            <div className="border-t border-border pt-4">
              <Button variant="outline" size="sm" onClick={onOpenLibrary}>Abrir na biblioteca (editar, copiar, liberar)</Button>
            </div>
          )}
        </div>
      )}
    </ConsoleDrawer>
  );
}
