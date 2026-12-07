import { ConsoleHero, StatStrip, ConsoleDrawer } from "@/components/admin/console-ui";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { RowMenu, StatusPill } from "@/components/admin/list-ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus, Pencil, Trash2, BookOpen, ArrowLeft, FolderOpen, Users, FileText, GraduationCap, User, Eye, EyeOff, ChevronDown } from "lucide-react";

interface Props {
  courses: any[];
  institutions: any[];
  modules: any[];
  groups: any[];
  groupMembers: Record<string, any[]>;
  profiles: any[];
  courseMembers: any[];
  scenarios: any[];
  onRefresh: () => void;
  readOnly?: boolean;
  onNavigate?: (tab: string, ctx?: { courseId?: string; institutionId?: string; create?: boolean }) => void;
  openCourseId?: string | null;
  onCourseOpened?: () => void;
}

export default function CoursesTab({ courses, institutions, modules, groups, groupMembers, profiles, courseMembers, scenarios, onRefresh, readOnly, onNavigate, openCourseId, onCourseOpened }: Props) {
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [institutionId, setInstitutionId] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editInstitutionId, setEditInstitutionId] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  useEffect(() => {
    if (openCourseId) { setSelectedCourseId(openCourseId); onCourseOpened?.(); }
  }, [openCourseId]);
  const [moduleDialogOpen, setModuleDialogOpen] = useState(false);

  // Ocultar/reativar (moderação): a turma exibida pode reunir várias linhas, uma por módulo.
  const setHidden = async (table: "courses" | "modules" | "groups", ids: string[], hidden: boolean) => {
    const { error } = await supabase.from(table).update({ is_hidden: hidden } as any).in("id", ids);
    if (error) toast({ title: "Erro", description: error.message, variant: "destructive" });
    else { toast({ title: hidden ? "Ocultado com sucesso" : "Reativado com sucesso" }); onRefresh(); }
  };
  const [newModuleName, setNewModuleName] = useState("");

  const createModule = async () => {
    if (!newModuleName.trim() || !selectedCourseId) return;
    const { error } = await supabase.from("modules").insert({ name: newModuleName.trim(), course_id: selectedCourseId });
    if (error) toast({ title: "Erro", description: error.message, variant: "destructive" });
    else { toast({ title: "Módulo criado!" }); setNewModuleName(""); setModuleDialogOpen(false); onRefresh(); }
  };

  const create = async () => {
    if (!name.trim() || !institutionId) return;
    const { error } = await supabase.from("courses").insert({ name: name.trim(), institution_id: institutionId });
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Curso criado!" });
      setCreateOpen(false);
      setName("");
      setInstitutionId("");
      onRefresh();
    }
  };

  const update = async () => {
    if (!editing) return;
    setSaving(true);
    const { error } = await supabase.from("courses").update({ name: editName.trim(), institution_id: editInstitutionId }).eq("id", editing.id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Curso atualizado!" });
      setEditing(null);
      onRefresh();
    }
    setSaving(false);
  };

  const remove = async (id: string, n: string) => {
    if (!confirm(`Excluir curso "${n}"? Todos os vínculos serão removidos.`)) return;
    const { error } = await supabase.from("courses").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Curso excluído!" });
      if (selectedCourseId === id) setSelectedCourseId(null);
      onRefresh();
    }
  };

  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  // Detail view for a selected course
  if (selectedCourse) {
    const institution = institutions.find((i) => i.id === selectedCourse.institution_id);
    const courseModules = modules.filter((m) => m.course_id === selectedCourseId);
    // Uma turma = um nome por curso; cada linha de "groups" é a turma em um módulo diferente.
    const courseGroups = (() => {
      const byName = new Map<string, { key: string; name: string; professor: string; modules: string[]; students: Set<string>; ids: string[]; hidden: boolean }>();
      groups.filter((g) => g.course_id === selectedCourseId).forEach((g) => {
        const key = `${g.name}::${g.professor_id}`;
        const cur = byName.get(key) ?? { key, name: g.name, professor: (g.profiles as any)?.full_name || "—", modules: [], students: new Set<string>(), ids: [] as string[], hidden: true };
        const mName = modules.find((m) => m.id === g.module_id)?.name;
        if (mName && !cur.modules.includes(mName)) cur.modules.push(mName);
        cur.ids.push(g.id);
        cur.hidden = cur.hidden && !!g.is_hidden;
        (groupMembers[g.id] || []).forEach((m: any) => cur.students.add(m.student_id));
        byName.set(key, cur);
      });
      return [...byName.values()];
    })();
    const courseMemberIds = courseMembers.filter((cm) => cm.course_id === selectedCourseId).map((cm) => cm.user_id);
    const courseProfessors = profiles.filter((p) => courseMemberIds.includes(p.user_id) && p.user_roles?.some((r: any) => r.role === "professor"));
    const courseStudents = profiles.filter((p) => courseMemberIds.includes(p.user_id) && p.user_roles?.some((r: any) => r.role === "student"));
    const courseScenarios = scenarios.filter((s) => s.course_id === selectedCourseId);

    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setSelectedCourseId(null)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            {institution && (
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{institution.name}</p>
            )}
            <h2 className="text-lg font-semibold text-foreground">{selectedCourse.name}{selectedCourse.is_hidden && <span className="ml-2 text-xs font-semibold text-destructive">(Oculto)</span>}</h2>
          </div>
          {!readOnly && (
            <div className="ml-auto flex items-center gap-1">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" className="rounded-xl"><Plus className="mr-1.5 h-3.5 w-3.5" />Adicionar<ChevronDown className="ml-1.5 h-3.5 w-3.5" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  <DropdownMenuLabel className="text-[11px] font-normal uppercase tracking-wider text-muted-foreground">Ordem sugerida</DropdownMenuLabel>
                  {[
                    { n: 1, label: "Turma", hint: "Une o professor facilitador e os alunos", icon: <Users className="h-4 w-4" />, run: () => onNavigate?.("groups", { courseId: selectedCourseId!, institutionId: selectedCourse.institution_id, create: true }) },
                    { n: 2, label: "Professor", hint: "Facilitador que conduz as salas", icon: <GraduationCap className="h-4 w-4" />, run: () => onNavigate?.("users", { courseId: selectedCourseId!, institutionId: selectedCourse.institution_id, create: true }) },
                    { n: 3, label: "Aluno", hint: "Participante da turma", icon: <User className="h-4 w-4" />, run: () => onNavigate?.("users", { courseId: selectedCourseId!, institutionId: selectedCourse.institution_id, create: true }) },
                    { n: 4, label: "Módulo", hint: "A disciplina; recebe turma e cenários", icon: <FolderOpen className="h-4 w-4" />, run: () => setModuleDialogOpen(true) },
                    { n: 5, label: "Cenário", hint: "O problema de cada módulo", icon: <FileText className="h-4 w-4" />, run: () => onNavigate?.("scenarios", { courseId: selectedCourseId!, institutionId: selectedCourse.institution_id }) },
                  ].map((it) => (
                    <DropdownMenuItem key={it.n} onSelect={it.run} className="items-start gap-3 py-2">
                      <span className="mt-0.5 text-muted-foreground">{it.icon}</span>
                      <span className="flex flex-col">
                        <span className="text-sm font-medium text-foreground">{it.n}. {it.label}</span>
                        <span className="text-xs text-muted-foreground">{it.hint}</span>
                      </span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <RowMenu label={selectedCourse.name} actions={[
                { label: "Editar curso", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => { setEditing(selectedCourse); setEditName(selectedCourse.name); setEditInstitutionId(selectedCourse.institution_id); } },
                { label: selectedCourse.is_hidden ? "Reativar curso" : "Ocultar curso", icon: selectedCourse.is_hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />, onClick: () => setHidden("courses", [selectedCourse.id], !selectedCourse.is_hidden) },
                { label: "Excluir curso", icon: <Trash2 className="h-3.5 w-3.5" />, destructive: true, separatorBefore: true, onClick: () => remove(selectedCourse.id, selectedCourse.name) },
              ]} />
            </div>
          )}
        </div>

        {(() => {
          const ctx = { courseId: selectedCourseId!, institutionId: selectedCourse.institution_id };
          const next =
            courseGroups.length === 0 ? { text: "Comece criando a turma do curso.", label: "Nova turma", run: () => onNavigate?.("groups", { ...ctx, create: true }) }
            : (courseProfessors.length === 0 || courseStudents.length === 0) ? { text: courseProfessors.length === 0 ? "Cadastre ao menos um professor facilitador." : "Cadastre os alunos e coloque-os na turma.", label: courseProfessors.length === 0 ? "Adicionar professor" : "Adicionar aluno", run: () => onNavigate?.("users", { ...ctx, create: true }) }
            : courseModules.length === 0 ? { text: "Crie o primeiro módulo (a disciplina) e vincule a turma a ele.", label: "Novo módulo", run: () => setModuleDialogOpen(true) }
            : courseScenarios.length === 0 ? { text: "Por último, crie o cenário de cada módulo.", label: "Novo cenário", run: () => onNavigate?.("scenarios", ctx) }
            : null;
          if (readOnly || !next) return null;
          return (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4">
              <div className="min-w-0 flex-1">
                <p className="eyebrow">Próximo passo</p>
                <p className="text-sm font-medium text-foreground">{next.text}</p>
              </div>
              <Button size="sm" className="rounded-xl" onClick={next.run}><Plus className="mr-1.5 h-3.5 w-3.5" />{next.label}</Button>
            </div>
          );
        })()}

        {/* Groups */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Users className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">Turmas</h3>
            <span className="text-xs text-muted-foreground">({courseGroups.length})</span>
          </div>
          {courseGroups.length === 0 ? (
            <p className="text-xs text-muted-foreground pl-6">Sem turmas, ninguém participa. Use Adicionar › Turma.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {courseGroups.map((g) => (
                <div key={g.key} className={`rounded-xl border border-border bg-card p-3 shadow-sm ${g.hidden ? "opacity-60" : ""}`}>
                  <div className="flex items-start justify-between gap-1">
                    <p className="text-sm font-medium text-foreground">{g.name}{g.hidden && <span className="ml-1.5 text-[10px] font-semibold text-destructive">(Oculta)</span>}</p>
                    {!readOnly && (
                      <RowMenu label={g.name} actions={[
                        { label: "Gerenciar alunos", icon: <Users className="h-3.5 w-3.5" />, onClick: () => onNavigate?.("groups", { courseId: selectedCourseId!, institutionId: selectedCourse.institution_id }) },
                        { label: g.hidden ? "Reativar turma" : "Ocultar turma", icon: g.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />, onClick: () => setHidden("groups", g.ids, !g.hidden) },
                      ]} />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Prof. {g.professor} · {g.students.size} aluno{g.students.size !== 1 ? "s" : ""}
                  </p>
                  {g.modules.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {g.modules.map((mn) => <span key={mn} className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{mn}</span>)}
                    </div>
                  ) : <p className="mt-2 text-[11px] text-muted-foreground">Sem módulo vinculado</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Professors */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">Professores</h3>
            <span className="text-xs text-muted-foreground">({courseProfessors.length})</span>
          </div>
          {courseProfessors.length === 0 ? (
            <p className="text-xs text-muted-foreground pl-6">Cadastre um professor facilitador. Use Adicionar › Professor.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {courseProfessors.map((p) => (
                <div key={p.user_id} className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3 shadow-sm">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <GraduationCap className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-sm text-foreground truncate">{p.full_name}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Students */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <User className="h-4 w-4 text-[hsl(var(--clinical-success))]" />
            <h3 className="text-sm font-semibold text-foreground">Alunos</h3>
            <span className="text-xs text-muted-foreground">({courseStudents.length})</span>
          </div>
          {courseStudents.length === 0 ? (
            <p className="text-xs text-muted-foreground pl-6">Cadastre os alunos e coloque-os na turma. Use Adicionar › Aluno.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {courseStudents.map((p) => (
                <div key={p.user_id} className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3 shadow-sm">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[hsl(var(--clinical-success))]/10 text-[hsl(var(--clinical-success))]">
                    <User className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-sm text-foreground truncate">{p.full_name}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modules */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <FolderOpen className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">Módulos</h3>
            <span className="text-xs text-muted-foreground">({courseModules.length})</span>
          </div>
          {courseModules.length === 0 ? (
            <p className="text-xs text-muted-foreground pl-6">Sem módulos, não há onde vincular a turma e os cenários. Use Adicionar › Módulo.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {courseModules.map((m) => {
                const modScenarios = scenarios.filter((s) => s.module_id === m.id);
                const sc = modScenarios.length;
                const gc = groups.filter((g) => g.module_id === m.id).length;
                return (
                  <div key={m.id} className={`rounded-xl border border-border bg-card p-3 shadow-sm ${m.is_hidden ? "opacity-60" : ""}`}>
                    <div className="flex items-start justify-between gap-1">
                      <p className="text-sm font-medium text-foreground">{m.name}{m.is_hidden && <span className="ml-1.5 text-[10px] font-semibold text-destructive">(Oculto)</span>}</p>
                      {!readOnly && (
                        <RowMenu label={m.name} actions={[
                          { label: "Abrir módulo", icon: <FolderOpen className="h-3.5 w-3.5" />, onClick: () => onNavigate?.("modules", { courseId: selectedCourseId!, institutionId: selectedCourse.institution_id }) },
                          { label: m.is_hidden ? "Reativar módulo" : "Ocultar módulo", icon: m.is_hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />, onClick: () => setHidden("modules", [m.id], !m.is_hidden) },
                        ]} />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {sc} cenário{sc !== 1 ? "s" : ""} · {gc} turma{gc !== 1 ? "s" : ""}
                    </p>
                    {sc > 0 && (
                      <ul className="mt-2 space-y-0.5 border-t border-border/60 pt-2">
                        {modScenarios.slice(0, 4).map((s) => (
                          <li key={s.id} className="flex items-start gap-1.5 text-xs text-foreground/80"><FileText className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" /><span className="truncate" title={s.title}>{s.title}</span></li>
                        ))}
                        {sc > 4 && <li className="pl-[18px] text-xs text-muted-foreground">+{sc - 4} mais</li>}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Scenarios */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">Cenários</h3>
            <span className="text-xs text-muted-foreground">({courseScenarios.length})</span>
          </div>
          {courseScenarios.length === 0 ? (
            <p className="text-xs text-muted-foreground pl-6">Os cenários são o último passo: dependem do conteúdo dos módulos.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {courseScenarios.map((s) => (
                <div key={s.id} className="rounded-xl border border-border bg-card p-3 shadow-sm">
                  <p className="text-sm font-medium text-foreground">{s.title}</p>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{s.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // List view
  return (
    <div>
      <ConsoleHero
        eyebrow={`Acadêmico · ${String(courses.length).padStart(2, "0")} cursos`}
        title={<>Seus <em className="text-primary">cursos</em>, organizados.</>}
        description="Cada curso reúne módulos, turmas e cenários de uma instituição."
        actions={!readOnly && <Button onClick={() => setCreateOpen(true)} className="h-11 rounded-xl px-5 font-semibold"><Plus className="mr-2 h-4 w-4" />Novo curso</Button>}
      />
      <StatStrip stats={[
        { label: "Cursos", value: courses.length },
        { label: "Módulos", value: modules.filter((m) => courses.some((c) => c.id === m.course_id)).length },
        { label: "Turmas", value: new Set(groups.filter((g) => courses.some((c) => c.id === g.course_id)).map((g) => `${g.course_id}::${g.name}::${g.professor_id}`)).size },
        { label: "Cenários", value: scenarios.length, highlight: true },
      ]} />
      {!readOnly && (
      <ConsoleDrawer open={createOpen} onOpenChange={setCreateOpen} eyebrow="Novo cadastro" title="Cadastrar curso">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Instituição</Label>
            <Select value={institutionId} onValueChange={setInstitutionId}>
              <SelectTrigger><SelectValue placeholder="Selecionar instituição" /></SelectTrigger>
              <SelectContent>
                {institutions.map((i) => (
                  <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Nome do Curso</Label>
            <Input placeholder="Ex: Medicina" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <Button onClick={create} disabled={!name.trim() || !institutionId}>
            <Plus className="mr-2 h-4 w-4" /> Criar Curso
          </Button>
        </div>
      </ConsoleDrawer>
      )}

      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="font-serif text-3xl leading-none text-foreground">Cursos cadastrados</h3>
        <span className="eyebrow">{courses.length} {courses.length === 1 ? "registro" : "registros"}</span>
      </div>
      {courses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
          <BookOpen className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Nenhum curso cadastrado ainda</p>
        </div>
      ) : (
        <div className="space-y-6">
          {institutions
            .filter((inst) => courses.some((c) => c.institution_id === inst.id))
            .map((inst) => (
              <div key={inst.id}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="h-2 w-2 rounded-full bg-muted-foreground/50" />
                  <h4 className="text-sm font-semibold text-foreground">{inst.name}</h4>
                  <span className="text-xs text-muted-foreground">
                    ({courses.filter((c) => c.institution_id === inst.id).length})
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {courses
                    .filter((c) => c.institution_id === inst.id)
                    .map((c) => {
                      const modCount = modules.filter((m) => m.course_id === c.id).length;
                      const grpCount = groups.filter((g) => g.course_id === c.id).length;
                      return (
                        <div
                          key={c.id}
                          onClick={() => setSelectedCourseId(c.id)}
                          className="panel-premium group relative cursor-pointer p-5 transition-all hover:-translate-y-px hover:border-foreground/25"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                                <BookOpen className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-serif text-2xl leading-tight text-foreground">{c.name}</p>
                                <p className="eyebrow mt-2">
                                  {modCount} módulo{modCount !== 1 ? "s" : ""} · {grpCount} turma{grpCount !== 1 ? "s" : ""}
                                </p>
                                {modCount === 0 && <div className="mt-2"><StatusPill tone="warning">Sem módulos</StatusPill></div>}
                              </div>
                            </div>
                            {!readOnly && (
                            <div onClick={(e) => e.stopPropagation()}>
                              <RowMenu label={c.name} actions={[
                                { label: "Editar curso", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => { setEditing(c); setEditName(c.name); setEditInstitutionId(c.institution_id); } },
                                { label: "Excluir curso", icon: <Trash2 className="h-3.5 w-3.5" />, destructive: true, separatorBefore: true, onClick: () => remove(c.id, c.name) },
                              ]} />
                            </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ))}
        </div>
      )}

      <Dialog open={moduleDialogOpen} onOpenChange={setModuleDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo módulo</DialogTitle></DialogHeader>
          <div className="space-y-2 py-2">
            <Label>Nome do módulo</Label>
            <Input autoFocus placeholder="Ex: Farmacologia Clínica" value={newModuleName} onChange={(e) => setNewModuleName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createModule()} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModuleDialogOpen(false)}>Cancelar</Button>
            <Button onClick={createModule} disabled={!newModuleName.trim()}>Criar módulo</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Curso</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Instituição</Label>
              <Select value={editInstitutionId} onValueChange={setEditInstitutionId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {institutions.map((i) => (
                    <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Nome do Curso</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={update} disabled={saving || !editName.trim() || !editInstitutionId}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
