import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle, ChevronDown, ArrowRight, Compass } from "lucide-react";

interface Props {
  institutions: any[];
  courses: any[];
  profiles: any[];
  groups: any[];
  groupMembers: Record<string, any[]>;
  modules: any[];
  scenarios: any[];
  selectedCourseId: string;
  canCreateInstitution: boolean;
  activeTab: string;
  onNavigate: (tab: string) => void;
}

interface Step { id: string; title: string; hint: string; tab: string; action: string; done: boolean }

// Guia "O que fazer agora": lê os dados já carregados e aponta a primeira pendência da cadeia
// instituição → curso → usuários → turma → alunos → módulo → turma no módulo → cenário.
export default function SetupGuide({ institutions, courses, profiles, groups, groupMembers, modules, scenarios, selectedCourseId, canCreateInstitution, activeTab, onNavigate }: Props) {
  const [open, setOpen] = useState(false);

  const steps = useMemo<Step[]>(() => {
    const courseIds = new Set((selectedCourseId ? courses.filter((c) => c.id === selectedCourseId) : courses).map((c) => c.id));
    const scopedGroups = groups.filter((g) => !g.course_id || courseIds.has(g.course_id));
    const scopedModules = modules.filter((m) => !m.course_id || courseIds.has(m.course_id));
    const hasRole = (p: any, role: string) => (p.user_roles || []).some((r: any) => r.role === role);
    const hasProfessor = profiles.some((p) => hasRole(p, "professor"));
    const hasStudent = profiles.some((p) => hasRole(p, "student"));
    const groupsWithMembers = scopedGroups.filter((g) => (groupMembers[g.id] || []).length > 0);
    const modulesNoGroup = scopedModules.filter((m) => !scopedGroups.some((g) => g.module_id === m.id));
    const modulesNoScenario = scopedModules.filter((m) => !scenarios.some((s) => s.module_id === m.id));
    const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

    const list: Step[] = [];
    if (canCreateInstitution || institutions.length === 0) {
      list.push({ id: "inst", title: "Cadastrar a instituição", hint: "Tudo no sistema pertence a uma instituição.", tab: "institutions", action: "Cadastrar instituição", done: institutions.length > 0 });
    }
    list.push(
      { id: "course", title: "Cadastrar um curso", hint: "O curso agrupa módulos, turmas e usuários.", tab: "courses", action: "Cadastrar curso", done: courses.length > 0 },
      { id: "users", title: "Cadastrar professores e alunos", hint: !hasProfessor && !hasStudent ? "Ainda não há professores nem alunos." : !hasProfessor ? "Falta pelo menos um professor facilitador." : "Falta cadastrar os alunos.", tab: "users", action: "Cadastrar usuários", done: hasProfessor && hasStudent },
      { id: "group", title: "Criar uma turma", hint: "A turma une um professor facilitador aos alunos.", tab: "groups", action: "Criar turma", done: scopedGroups.length > 0 },
      { id: "members", title: "Adicionar alunos à turma", hint: "Sem alunos ninguém entra na sala.", tab: "groups", action: "Adicionar alunos", done: groupsWithMembers.length > 0 },
      { id: "module", title: "Criar um módulo", hint: "O módulo é a disciplina: conjunto de assuntos trabalhados pela turma.", tab: "modules", action: "Criar módulo", done: scopedModules.length > 0 },
      { id: "link", title: "Vincular a turma ao módulo", hint: modulesNoGroup.length > 0 ? `${plural(modulesNoGroup.length, "módulo está", "módulos estão")} sem turma: ${modulesNoGroup.slice(0, 2).map((m) => m.name).join(", ")}${modulesNoGroup.length > 2 ? "…" : ""}.` : "", tab: "modules", action: "Abrir módulos", done: scopedModules.length > 0 && modulesNoGroup.length === 0 },
      { id: "scenario", title: "Criar o cenário de cada módulo", hint: modulesNoScenario.length > 0 ? `${plural(modulesNoScenario.length, "módulo está", "módulos estão")} sem cenário: ${modulesNoScenario.slice(0, 2).map((m) => m.name).join(", ")}${modulesNoScenario.length > 2 ? "…" : ""}.` : "", tab: "scenarios", action: "Criar cenário", done: scopedModules.length > 0 && modulesNoScenario.length === 0 },
    );
    return list;
  }, [institutions, courses, profiles, groups, groupMembers, modules, scenarios, selectedCourseId, canCreateInstitution]);

  const next = steps.find((s) => !s.done);
  if (!next) return null;
  const doneCount = steps.filter((s) => s.done).length;
  const here = next.tab === activeTab;

  return (
    <div className="mb-6 rounded-2xl border border-primary/25 bg-primary/5 p-4 md:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary"><Compass className="h-4 w-4" /></div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Próximo passo · {doneCount} de {steps.length} concluídos</p>
          <p className="font-display text-base font-semibold text-foreground">{next.title}</p>
          {next.hint && <p className="text-xs text-muted-foreground">{next.hint}</p>}
        </div>
        {here ? (
          <span className="text-xs font-medium text-primary">Você está na tela certa: use o formulário abaixo.</span>
        ) : (
          <Button size="sm" onClick={() => onNavigate(next.tab)} className="rounded-xl">
            {next.action} <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="text-xs text-muted-foreground">
          Ver todos os passos <ChevronDown className={`ml-1 h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </Button>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>
      {open && (
        <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {steps.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => onNavigate(s.tab)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-primary/10">
                {s.done ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" /> : <Circle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                <span className={s.done ? "text-muted-foreground line-through" : s.id === next.id ? "font-semibold text-foreground" : "text-foreground"}>{s.title}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
