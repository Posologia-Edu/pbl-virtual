import { ConsoleHero, StatStrip, ConsoleDrawer } from "@/components/admin/console-ui";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import EmptyState from "@/components/premium/EmptyState";
import { RowMenu } from "@/components/admin/list-ui";
import ScenarioDetail from "@/components/admin/ScenarioDetail";
import { toast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, FolderOpen, ArrowLeft, Users, FileText, GraduationCap, User, Sparkles, ChevronRight, Layers, CheckCircle2, Circle } from "lucide-react";

interface Props {
  modules: any[];
  scenarios: any[];
  groups: any[];
  profiles: any[];
  groupMembers: Record<string, any[]>;
  selectedCourseId: string;
  onRefresh: () => void;
  readOnly?: boolean;
  onNavigate?: (tab: string, ctx?: { courseId?: string; create?: boolean }) => void;
}

export default function ModulesTab({ modules, scenarios, groups, profiles, groupMembers, selectedCourseId, onRefresh, readOnly, onNavigate }: Props) {
  const [newModuleName, setNewModuleName] = useState("");
  const [editingModule, setEditingModule] = useState<any | null>(null);
  const [editModuleName, setEditModuleName] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewingScenarioId, setViewingScenarioId] = useState<string | null>(null);

  // Vincula uma turma ao módulo. Turma sem módulo é movida; turma de outro módulo é copiada
  // (nome, professor e alunos), pois cada turma tem seu próprio conjunto de módulos.
  const linkGroup = async (rep: any) => {
    if (!selectedModuleId) return;
    setBusy(true);
    try {
      if (!rep.module_id) {
        const { error } = await supabase.from("groups").update({ module_id: selectedModuleId }).eq("id", rep.id);
        if (error) throw error;
      } else {
        const { data: created, error } = await supabase.from("groups").insert({
          name: rep.name, professor_id: rep.professor_id, course_id: rep.course_id ?? (selectedCourseId || null), module_id: selectedModuleId,
        }).select("id").single();
        if (error) throw error;
        const members = groupMembers[rep.id] || [];
        if (members.length > 0) {
          const { error: mErr } = await supabase.from("group_members").insert(members.map((m: any) => ({ group_id: created.id, student_id: m.student_id })));
          if (mErr) throw mErr;
        }
      }
      toast({ title: "Turma vinculada ao módulo!" });
      onRefresh();
    } catch (e: any) {
      toast({ title: "Erro", description: e.message || "Falha ao vincular turma.", variant: "destructive" });
    }
    setBusy(false);
  };

  const linkScenario = async (id: string) => {
    if (!selectedModuleId) return;
    setBusy(true);
    const { error } = await supabase.from("scenarios").update({ module_id: selectedModuleId }).eq("id", id);
    if (error) toast({ title: "Erro", description: error.message, variant: "destructive" });
    else { toast({ title: "Cenário vinculado ao módulo!" }); onRefresh(); }
    setBusy(false);
  };

  const filteredModules = selectedCourseId
    ? modules.filter((m) => m.course_id === selectedCourseId)
    : modules;

  const createModule = async () => {
    if (!newModuleName.trim()) return;
    const { error } = await supabase.from("modules").insert({
      name: newModuleName.trim(),
      course_id: selectedCourseId || null,
    });
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Módulo criado!" });
      setNewModuleName("");
      onRefresh();
    }
  };

  const updateModule = async () => {
    if (!editingModule) return;
    setSaving(true);
    const { error } = await supabase.from("modules").update({ name: editModuleName.trim() }).eq("id", editingModule.id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Módulo atualizado!" });
      setEditingModule(null);
      onRefresh();
    }
    setSaving(false);
  };

  const deleteModule = async (id: string, name: string) => {
    if (!confirm(`Excluir módulo "${name}"?`)) return;
    const { error } = await supabase.from("modules").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Módulo excluído!" });
      if (selectedModuleId === id) setSelectedModuleId(null);
      onRefresh();
    }
  };

  const selectedModule = filteredModules.find((m) => m.id === selectedModuleId);

  // Detail view for a selected module
  if (selectedModule) {
    const moduleGroups = groups.filter((g) => g.module_id === selectedModuleId);
    const moduleScenarios = scenarios.filter((s) => s.module_id === selectedModuleId);

    // Get unique professor IDs from groups in this module
    const professorIds = [...new Set(moduleGroups.map((g) => g.professor_id))];
    const moduleProfessors = profiles.filter((p) => professorIds.includes(p.user_id));

    // Get unique student IDs from group members in this module's groups
    const studentIds = new Set<string>();
    moduleGroups.forEach((g) => {
      const members = groupMembers[g.id] || [];
      members.forEach((m: any) => studentIds.add(m.student_id));
    });
    const moduleStudents = profiles.filter((p) => studentIds.has(p.user_id));

    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Voltar para módulos" onClick={() => setSelectedModuleId(null)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Módulo</p>
            <h2 className="font-display text-xl font-semibold text-foreground">{selectedModule.name}</h2>
          </div>
        </div>

        {/* Checklist de configuração */}
        {(() => {
          const hasGroup = moduleGroups.length > 0;
          const hasStudents = moduleStudents.length > 0;
          const hasScenario = moduleScenarios.length > 0;
          const steps = [hasGroup, hasGroup, hasStudents, hasScenario];
          const done = steps.filter(Boolean).length;

          // Turmas do curso que ainda não estão neste módulo (uma por nome).
          const taken = new Set(moduleGroups.map((g) => g.name));
          const byName = new Map<string, any>();
          groups
            .filter((g) => (!selectedCourseId || g.course_id === selectedCourseId) && g.module_id !== selectedModuleId && !taken.has(g.name))
            .forEach((g) => {
              const cur = byName.get(g.name);
              const n = (groupMembers[g.id] || []).length;
              if (!cur || n > (groupMembers[cur.id] || []).length) byName.set(g.name, g);
            });
          const groupCandidates = [...byName.values()];
          const scenarioCandidates = scenarios.filter((s) => !s.module_id && (!s.course_id || s.course_id === selectedCourseId));

          if (done === 4) {
            return (
              <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
                <CheckCircle2 className="h-4 w-4" /> Módulo pronto para uso: turma, professor, alunos e cenário configurados.
              </div>
            );
          }

          const Row = ({ ok, title, children }: { ok: boolean; title: string; children: React.ReactNode }) => (
            <li className="flex gap-3 py-3">
              {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-medium ${ok ? "text-muted-foreground" : "text-foreground"}`}>{title}</p>
                <div className="mt-1 text-xs text-muted-foreground">{children}</div>
              </div>
            </li>
          );

          return (
            <div className="card-premium p-5">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-base font-semibold text-foreground">Falta pouco para este módulo funcionar</h3>
                <span className="text-xs text-muted-foreground">{done} de 4 passos</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${(done / 4) * 100}%` }} /></div>
              <ul className="mt-2 divide-y divide-border/60">
                <Row ok={hasGroup} title="1. Turma">
                  {hasGroup ? moduleGroups.map((g) => g.name).join(", ") : groupCandidates.length > 0 ? (
                    <div className="space-y-2">
                      <p>Este módulo ainda não tem turma. Escolha uma turma do curso para ele (professor e alunos vêm juntos):</p>
                      <div className="flex flex-wrap gap-2">
                        {groupCandidates.map((g) => (
                          <Button key={g.id} size="sm" variant="outline" disabled={busy || readOnly} onClick={() => linkGroup(g)}>
                            <Plus className="mr-1.5 h-3.5 w-3.5" /> {g.name} · {(groupMembers[g.id] || []).length} aluno{(groupMembers[g.id] || []).length !== 1 ? "s" : ""}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p>Nenhuma turma disponível neste curso. Crie uma turma para começar.</p>
                      {onNavigate && !readOnly && <Button size="sm" variant="outline" onClick={() => onNavigate("groups", { courseId: selectedCourseId, create: true })}>Criar turma</Button>}
                    </div>
                  )}
                </Row>
                <Row ok={hasGroup} title="2. Professor facilitador">
                  {hasGroup ? moduleProfessors.map((p) => p.full_name).join(", ") || "Definido na turma" : "Vem da turma: definido junto com o passo 1."}
                </Row>
                <Row ok={hasStudents} title="3. Alunos">
                  {hasStudents ? `${moduleStudents.length} aluno${moduleStudents.length !== 1 ? "s" : ""} herdado${moduleStudents.length !== 1 ? "s" : ""} da turma` : hasGroup ? (
                    <div className="space-y-2">
                      <p>A turma está vinculada, mas não tem alunos. Sem alunos ninguém entra na sala.</p>
                      {onNavigate && !readOnly && <Button size="sm" variant="outline" onClick={() => onNavigate("groups")}>Adicionar alunos à turma</Button>}
                    </div>
                  ) : "Vêm da turma: aparecem assim que o passo 1 for feito."}
                </Row>
                <Row ok={hasScenario} title="4. Cenário">
                  {hasScenario ? `${moduleScenarios.length} cenário${moduleScenarios.length !== 1 ? "s" : ""} no módulo` : (
                    <div className="space-y-2">
                      <p>O cenário depende do conteúdo do módulo, então costuma ser o último passo.</p>
                      <div className="flex flex-wrap gap-2">
                        {onNavigate && !readOnly && <Button size="sm" variant="outline" onClick={() => onNavigate("scenarios")}><Sparkles className="mr-1.5 h-3.5 w-3.5 text-mint" /> Criar com IA</Button>}
                        {!readOnly && scenarioCandidates.slice(0, 6).map((sc) => (
                          <Button key={sc.id} size="sm" variant="outline" disabled={busy} onClick={() => linkScenario(sc.id)}>
                            <Plus className="mr-1.5 h-3.5 w-3.5" /> {sc.title}
                          </Button>
                        ))}
                      </div>
                      {!readOnly && scenarioCandidates.length > 0 && <p>Cenários da biblioteca ainda sem módulo podem ser vinculados com um clique.</p>}
                    </div>
                  )}
                </Row>
              </ul>
            </div>
          );
        })()}

        {/* Groups */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Users className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">Turmas</h3>
            <span className="text-xs text-muted-foreground">({moduleGroups.length})</span>
          </div>
          {moduleGroups.length === 0 ? (
            <p className="text-xs text-muted-foreground pl-6">Sem turma, ninguém participa deste módulo. Use o passo 1 acima.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {moduleGroups.map((g) => {
                const members = groupMembers[g.id] || [];
                return (
                  <div key={g.id} className="card-premium p-3">
                    <p className="text-sm font-medium text-foreground">{g.name}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Prof. {(g.profiles as any)?.full_name || "—"} · {members.length} aluno{members.length !== 1 ? "s" : ""}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Professors */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">Professores Facilitadores</h3>
            <span className="text-xs text-muted-foreground">({moduleProfessors.length})</span>
          </div>
          {moduleProfessors.length === 0 ? (
            <p className="text-xs text-muted-foreground pl-6">Sem professor facilitador a sala não pode ser conduzida. Ele vem da turma vinculada.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {moduleProfessors.map((p) => (
                <div key={p.user_id} className="flex items-center gap-2.5 card-premium p-3">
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
            <User className="h-4 w-4 text-success" />
            <h3 className="text-sm font-semibold text-foreground">Alunos</h3>
            <span className="text-xs text-muted-foreground">({moduleStudents.length})</span>
          </div>
          {moduleStudents.length === 0 ? (
            <p className="text-xs text-muted-foreground pl-6">Sem alunos ninguém entra na sala. Eles vêm da turma vinculada.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {moduleStudents.map((p) => (
                <div key={p.user_id} className="flex items-center gap-2.5 card-premium p-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-success/10 text-success">
                    <User className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-sm text-foreground truncate">{p.full_name}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Scenarios */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">Cenários</h3>
            <span className="text-xs text-muted-foreground">({moduleScenarios.length})</span>
          </div>
          {moduleScenarios.length === 0 ? (
            <p className="text-xs text-muted-foreground pl-6">Sem cenário não há problema para discutir. Crie com IA ou vincule um da biblioteca no passo 4.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {moduleScenarios.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setViewingScenarioId(s.id)}
                  className="card-premium p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Ver detalhes do cenário ${s.title}`}
                >
                  <p className="text-sm font-medium text-foreground">{s.title}</p>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{s.content}</p>
                  <span className="mt-2 inline-flex items-center gap-0.5 text-xs font-medium text-primary">Ver detalhes <ChevronRight className="h-3 w-3" /></span>
                </button>
              ))}
            </div>
          )}
        </div>

        <ScenarioDetail
          scenario={scenarios.find((x) => x.id === viewingScenarioId) || null}
          moduleName={selectedModule.name}
          onClose={() => setViewingScenarioId(null)}
          onOpenLibrary={onNavigate ? () => { setViewingScenarioId(null); onNavigate("scenarios", { courseId: selectedCourseId }); } : undefined}
        />
      </div>
    );
  }

  // List view
  if (!selectedCourseId) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="Selecione um curso"
        description="Escolha uma instituição e um curso acima para gerenciar os módulos."
      />
    );
  }

  const totalScenarios = filteredModules.reduce((n, m) => n + scenarios.filter((s) => s.module_id === m.id).length, 0);
  const totalGroups = filteredModules.reduce((n, m) => n + groups.filter((g) => g.module_id === m.id).length, 0);
  const stats = [
    { label: "Módulos", value: filteredModules.length, icon: Layers },
    { label: "Cenários", value: totalScenarios, icon: FileText },
    { label: "Turmas", value: totalGroups, icon: Users },
  ];

  return (
    <div className="space-y-6">
      <ConsoleHero
        eyebrow={`Conteúdo · ${String(filteredModules.length).padStart(2, "0")} módulos`}
        title={<>Módulos do <em className="text-primary">curso</em>.</>}
        description="Organize cenários e turmas por módulo."
        actions={!readOnly && (
          <form className="flex w-full gap-2 sm:w-auto" onSubmit={(e) => { e.preventDefault(); createModule(); }}>
            <Input aria-label="Nome do novo módulo" placeholder="Novo módulo, ex: Cardiologia" value={newModuleName} onChange={(e) => setNewModuleName(e.target.value)} className="h-11 sm:w-64" />
            <Button type="submit" disabled={!newModuleName.trim()} className="h-11 rounded-xl px-5 font-semibold">
              <Plus className="mr-2 h-4 w-4" /> Criar
            </Button>
          </form>
        )}
      />
      <StatStrip stats={[
        { label: "Módulos", value: filteredModules.length },
        { label: "Cenários", value: totalScenarios, highlight: true },
        { label: "Turmas", value: totalGroups },
      ]} />

      {filteredModules.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="Nenhum módulo neste curso"
          description="Crie o primeiro módulo no campo acima para começar a organizar cenários e turmas."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredModules.map((m) => {
            const scenarioCount = scenarios.filter((s) => s.module_id === m.id).length;
            const moduleGroupsList = groups.filter((g) => g.module_id === m.id);
            const groupCount = moduleGroupsList.length;
            const hasStudents = moduleGroupsList.some((g) => (groupMembers[g.id] || []).length > 0);
            const missing = [groupCount === 0 && "turma", groupCount > 0 && !hasStudents && "alunos", scenarioCount === 0 && "cenário"].filter(Boolean) as string[];
            return (
              <div
                key={m.id}
                className={`card-premium group relative p-5 transition-all hover:-translate-y-0.5 ${missing.length > 0 ? "border-dashed" : ""}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedModuleId(m.id)}
                    className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring after:absolute after:inset-0 after:content-['']"
                  >
                    <span className="block truncate font-display text-base font-semibold text-foreground">{m.name}</span>
                  </button>
                  {!readOnly && (
                  <div className="relative z-10">
                    <RowMenu label={m.name} actions={[
                      { label: "Editar módulo", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => { setEditingModule(m); setEditModuleName(m.name); } },
                      { label: "Excluir módulo", icon: <Trash2 className="h-3.5 w-3.5" />, destructive: true, separatorBefore: true, onClick: () => deleteModule(m.id, m.name) },
                    ]} />
                  </div>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                    <FileText className="h-3 w-3" /> {scenarioCount} cenário{scenarioCount !== 1 ? "s" : ""}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                    <Users className="h-3 w-3" /> {groupCount} turma{groupCount !== 1 ? "s" : ""}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs">
                  {missing.length > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 font-medium text-warning">
                      Falta: {missing.join(", ")}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-success"><CheckCircle2 className="h-3 w-3" /> Pronto para uso</span>
                  )}
                  <span className="inline-flex items-center gap-0.5 font-medium text-primary">
                    Abrir <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={!!editingModule} onOpenChange={(open) => !open && setEditingModule(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Módulo</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nome do Módulo</Label>
              <Input value={editModuleName} onChange={(e) => setEditModuleName(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingModule(null)}>Cancelar</Button>
            <Button onClick={updateModule} disabled={saving || !editModuleName.trim()}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
