import { ConsoleHero, StatStrip, ConsoleDrawer } from "@/components/admin/console-ui";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import EmptyState from "@/components/premium/EmptyState";
import { toast } from "@/hooks/use-toast";
import { ListRow, ListToolbar, StatusPill, MetaChip } from "@/components/admin/list-ui";
import { Plus, Pencil, Trash2, Users, BookOpen, ChevronDown, ChevronUp, AlertTriangle } from "lucide-react";

interface SubscriptionLimits {
  max_students: number | null;
  max_rooms: number | null;
}

interface Props {
  groups: any[];
  groupMembers: Record<string, any[]>;
  profiles: any[];
  modules: any[];
  courseMembers: any[];
  selectedCourseId: string;
  onRefresh: () => void;
  readOnly?: boolean;
  subscription?: SubscriptionLimits | null;
  autoOpenCreate?: number;
}

export default function GroupsTab({ groups, groupMembers, profiles, modules, courseMembers, selectedCourseId, onRefresh, readOnly, subscription, autoOpenCreate }: Props) {
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupProfessor, setNewGroupProfessor] = useState("");
  const [newGroupModule, setNewGroupModule] = useState("");
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [addStudentUserId, setAddStudentUserId] = useState("");

  const [editingGroup, setEditingGroup] = useState<any | null>(null);
  const [editGroupName, setEditGroupName] = useState("");
  const [editGroupProfessor, setEditGroupProfessor] = useState("");
  const [editGroupModule, setEditGroupModule] = useState("");
  const [saving, setSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  useEffect(() => { if (autoOpenCreate && !readOnly) setCreateOpen(true); }, [autoOpenCreate]);
  const [showNewModule, setShowNewModule] = useState(false);
  const [newModuleName, setNewModuleName] = useState("");
  const [creatingModule, setCreatingModule] = useState(false);
  const [showNewProf, setShowNewProf] = useState(false);
  const [newProfName, setNewProfName] = useState("");
  const [newProfEmail, setNewProfEmail] = useState("");
  const [creatingProf, setCreatingProf] = useState(false);
  const [groupSearch, setGroupSearch] = useState("");
  const [groupModuleFilter, setGroupModuleFilter] = useState("all");

  // Filter by course
  const filteredGroups = selectedCourseId
    ? groups.filter((g) => g.course_id === selectedCourseId)
    : groups;

  // Room/group limits
  const totalGroups = groups.length; // all groups in institution (already filtered by RLS)
  const maxRooms = subscription?.max_rooms ?? null;
  const roomLimitReached = maxRooms !== null && maxRooms < 99999 && totalGroups >= maxRooms;
  const roomLimitNear = maxRooms !== null && maxRooms < 99999 && totalGroups >= maxRooms * 0.8 && !roomLimitReached;

  const filteredModules = selectedCourseId
    ? modules.filter((m) => m.course_id === selectedCourseId)
    : modules;

  const courseMemberIds = courseMembers
    .filter((cm) => cm.course_id === selectedCourseId)
    .map((cm) => cm.user_id);

  const allProfessors = profiles.filter(
    (p) => p.user_roles?.some((r: any) => r.role === "professor" || r.role === "institution_admin") &&
      (!selectedCourseId || courseMemberIds.includes(p.user_id))
  );

  // All professors are available (no module restriction)
  const availableProfessorsForCreate = allProfessors;

  const getAvailableProfessorsForEdit = () => allProfessors;

  const students = profiles.filter(
    (p) => p.user_roles?.some((r: any) => r.role === "student") &&
      (!selectedCourseId || courseMemberIds.includes(p.user_id))
  );

  // Cadastro do professor dentro do próprio formulário da turma (vinculado ao curso selecionado).
  const createProfessorInline = async () => {
    if (!newProfName.trim() || !newProfEmail.trim() || !selectedCourseId) return;
    setCreatingProf(true);
    try {
      const res = await supabase.functions.invoke("manage-users", {
        body: { action: "create_user", email: newProfEmail.trim(), full_name: newProfName.trim(), role: "professor", course_id: selectedCourseId },
      });
      if (res.error || res.data?.error) {
        toast({ title: "Erro", description: res.data?.error || res.error?.message || "Falha ao cadastrar professor.", variant: "destructive" });
      } else {
        toast({ title: "Professor cadastrado!", description: "Ele já foi selecionado para esta turma." });
        if (res.data?.user_id) setNewGroupProfessor(res.data.user_id);
        setNewProfName(""); setNewProfEmail(""); setShowNewProf(false);
        onRefresh();
      }
    } catch {
      toast({ title: "Erro", description: "Falha ao cadastrar professor.", variant: "destructive" });
    }
    setCreatingProf(false);
  };

  // Cadastro do módulo dentro do formulário da turma (já selecionado ao criar).
  const createModuleInline = async () => {
    if (!newModuleName.trim() || !selectedCourseId) return;
    setCreatingModule(true);
    const { data, error } = await supabase.from("modules").insert({ name: newModuleName.trim(), course_id: selectedCourseId }).select("id").single();
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Módulo criado!", description: "Ele já foi selecionado para esta turma." });
      if (data?.id) setNewGroupModule(data.id);
      setNewModuleName(""); setShowNewModule(false);
      onRefresh();
    }
    setCreatingModule(false);
  };

  const createGroup = async () => {
    if (!newGroupName || !newGroupProfessor) return;
    // Enforce room limit
    if (roomLimitReached) {
      toast({
        title: "Limite de salas atingido",
        description: `Seu plano permite no máximo ${maxRooms} salas/turmas (${totalGroups} criadas). Faça upgrade para criar mais.`,
        variant: "destructive",
      });
      return;
    }
    const { error } = await supabase.from("groups").insert({
      name: newGroupName,
      professor_id: newGroupProfessor,
      module_id: newGroupModule || null,
      course_id: selectedCourseId || null,
    });
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Turma criada!" });
      setCreateOpen(false);
      setNewGroupName(""); setNewGroupProfessor(""); setNewGroupModule("");
      onRefresh();
    }
  };

  const updateGroup = async () => {
    if (!editingGroup) return;
    setSaving(true);
    const { error } = await supabase.from("groups").update({
      name: editGroupName,
      professor_id: editGroupProfessor,
      module_id: editGroupModule || null,
    }).eq("id", editingGroup.id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Turma atualizada!" });
      setEditingGroup(null);
      onRefresh();
    }
    setSaving(false);
  };

  const deleteGroup = async (groupId: string, name: string) => {
    if (!confirm(`Excluir turma "${name}"?`)) return;
    await supabase.from("group_members").delete().eq("group_id", groupId);
    const { error } = await supabase.from("groups").delete().eq("id", groupId);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Turma excluída!" });
      if (expandedGroupId === groupId) setExpandedGroupId(null);
      onRefresh();
    }
  };

  const addStudentToGroup = async (groupId: string) => {
    if (!addStudentUserId) return;
    const { error } = await supabase.from("group_members").insert({ group_id: groupId, student_id: addStudentUserId });
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Aluno adicionado!" });
      setAddStudentUserId("");
      onRefresh();
    }
  };

  const removeStudentFromGroup = async (memberId: string) => {
    const { error } = await supabase.from("group_members").delete().eq("id", memberId);
    if (!error) onRefresh();
  };

  const getModuleName = (moduleId: string | null) => {
    if (!moduleId) return null;
    return modules.find((m) => m.id === moduleId)?.name || null;
  };

  if (!selectedCourseId) {
    return (
      <EmptyState icon={Users} title="Selecione um curso" description="Escolha uma instituição e um curso acima para gerenciar as turmas." />
    );
  }

  return (
    <div>
      <ConsoleHero
        eyebrow={`Acadêmico · ${String(filteredGroups.length).padStart(2, "0")} turmas`}
        title={<>Turmas em <em className="text-primary">andamento</em>.</>}
        description="Organize professores facilitadores e alunos por módulo."
        actions={!readOnly && <Button onClick={() => setCreateOpen(true)} className="h-11 rounded-xl px-5 font-semibold"><Plus className="mr-2 h-4 w-4" />Nova turma</Button>}
      />
      <StatStrip stats={[
        { label: "Turmas", value: filteredGroups.length },
        { label: "Módulos", value: filteredModules.length },
        { label: "Alunos no curso", value: students.length, highlight: true },
      ]} />
      {!readOnly && (
      <ConsoleDrawer open={createOpen} onOpenChange={setCreateOpen} eyebrow="Novo cadastro" title="Criar turma">

        {/* Room limit banner */}
        {roomLimitReached && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 mb-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-destructive">Limite de salas atingido</p>
                <p className="text-xs text-destructive/80 mt-1">
                  Seu plano permite no máximo <strong>{maxRooms}</strong> salas/turmas ({totalGroups} criadas). Faça upgrade para criar mais.
                </p>
              </div>
            </div>
          </div>
        )}
        {roomLimitNear && (
          <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 mb-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-warning mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-warning">Próximo do limite de salas</p>
                <p className="text-xs text-warning/80 mt-1">
                  {totalGroups} de {maxRooms} salas criadas.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Nome da Turma</Label>
            <Input placeholder="Ex: Medicina Turma A" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Professor Facilitador</Label>
            <Select value={newGroupProfessor} onValueChange={setNewGroupProfessor}>
              <SelectTrigger><SelectValue placeholder="Selecionar professor" /></SelectTrigger>
              <SelectContent>
                {availableProfessorsForCreate.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-muted-foreground">Nenhum professor neste curso ainda. Cadastre abaixo.</div>
                ) : (
                  availableProfessorsForCreate.map((p) => (
                    <SelectItem key={p.user_id} value={p.user_id}>{p.full_name}</SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          {(availableProfessorsForCreate.length === 0 || showNewProf) ? (
            <div className="space-y-3 rounded-xl border border-dashed border-border bg-muted/30 p-4">
              <div>
                <p className="text-sm font-medium text-foreground">Cadastrar professor facilitador</p>
                <p className="text-xs text-muted-foreground">{availableProfessorsForCreate.length === 0 ? "Este curso ainda não tem professores. Cadastre o primeiro aqui e ele já será selecionado." : "O novo professor é vinculado ao curso e selecionado para esta turma."}</p>
              </div>
              <Input placeholder="Nome completo" value={newProfName} onChange={(e) => setNewProfName(e.target.value)} />
              <Input type="email" placeholder="email@instituicao.br" value={newProfEmail} onChange={(e) => setNewProfEmail(e.target.value)} />
              <div className="flex gap-2">
                <Button size="sm" onClick={createProfessorInline} disabled={creatingProf || !newProfName.trim() || !newProfEmail.trim()}>
                  {creatingProf ? "Cadastrando..." : "Cadastrar professor"}
                </Button>
                {availableProfessorsForCreate.length > 0 && <Button size="sm" variant="ghost" onClick={() => setShowNewProf(false)}>Cancelar</Button>}
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setShowNewProf(true)} className="-mt-2 text-xs font-medium text-primary hover:underline">
              + Cadastrar novo professor
            </button>
          )}
          <div className="space-y-2">
            <Label>Módulo</Label>
            <Select value={newGroupModule} onValueChange={(val) => {
              setNewGroupModule(val);
            }}>
              <SelectTrigger><SelectValue placeholder="Selecionar módulo (opcional)" /></SelectTrigger>
              <SelectContent>
                {filteredModules.length === 0 && <div className="px-3 py-2 text-xs text-muted-foreground">Nenhum módulo neste curso ainda. Cadastre abaixo.</div>}
                {filteredModules.map((m) => (
                  <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {(filteredModules.length === 0 || showNewModule) ? (
            <div className="space-y-3 rounded-xl border border-dashed border-border bg-muted/30 p-4">
              <div>
                <p className="text-sm font-medium text-foreground">Cadastrar módulo</p>
                <p className="text-xs text-muted-foreground">{filteredModules.length === 0 ? "Este curso ainda não tem módulos. Crie o primeiro aqui e ele já será selecionado." : "O novo módulo é criado neste curso e selecionado para esta turma."}</p>
              </div>
              <Input placeholder="Ex: Farmacologia Clínica" value={newModuleName} onChange={(e) => setNewModuleName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createModuleInline()} />
              <div className="flex gap-2">
                <Button size="sm" onClick={createModuleInline} disabled={creatingModule || !newModuleName.trim()}>
                  {creatingModule ? "Criando..." : "Criar módulo"}
                </Button>
                {filteredModules.length > 0 && <Button size="sm" variant="ghost" onClick={() => setShowNewModule(false)}>Cancelar</Button>}
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setShowNewModule(true)} className="-mt-2 text-xs font-medium text-primary hover:underline">
              + Cadastrar novo módulo
            </button>
          )}
          <Button onClick={createGroup} disabled={!newGroupName || !newGroupProfessor || roomLimitReached}>
            <Plus className="mr-2 h-4 w-4" /> Criar Turma
          </Button>
        </div>
      </ConsoleDrawer>
      )}

      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="font-serif text-3xl leading-none text-foreground">Turmas do curso</h3>
        <span className="eyebrow">{filteredGroups.length} {filteredGroups.length === 1 ? "registro" : "registros"}</span>
      </div>
      {filteredGroups.length === 0 ? (
        <EmptyState icon={Users} title="Nenhuma turma neste curso" description="Use o botão Nova turma para criar a primeira e adicionar alunos." />
      ) : (
        <>
          <ListToolbar
            search={groupSearch} onSearch={setGroupSearch} placeholder="Buscar turma ou professor"
            filters={[{ label: "Módulo", value: groupModuleFilter, onChange: setGroupModuleFilter, options: [
              { value: "all", label: "Todos os módulos" }, { value: "none", label: "Sem módulo" }, ...filteredModules.map((m) => ({ value: m.id, label: m.name })),
            ] }]}
          />
          <div className="space-y-3">
            {filteredGroups
              .filter((g) => {
                const q = groupSearch.trim().toLowerCase();
                const okMod = groupModuleFilter === "all" || (groupModuleFilter === "none" ? !g.module_id : g.module_id === groupModuleFilter);
                return okMod && (!q || `${g.name} ${(g.profiles as any)?.full_name || ""}`.toLowerCase().includes(q));
              })
              .sort((x, y) => x.name.localeCompare(y.name, "pt-BR") || (getModuleName(x.module_id) || "").localeCompare(getModuleName(y.module_id) || "", "pt-BR"))
              .map((group) => {
            const isExpanded = expandedGroupId === group.id;
            const members = groupMembers[group.id] || [];
            const memberIds = members.map((m: any) => m.student_id);
            // Exclude students already in this group OR in another group of the same module
            const studentsInSameModule = group.module_id
              ? filteredGroups
                  .filter((g) => g.module_id === group.module_id && g.id !== group.id)
                  .flatMap((g) => (groupMembers[g.id] || []).map((m: any) => m.student_id))
              : [];
            const availableStudents = students.filter(
              (s) => !memberIds.includes(s.user_id) && !studentsInSameModule.includes(s.user_id)
            );
            const moduleName = getModuleName(group.module_id);

            return (
              <ListRow
                key={group.id}
                menuLabel={group.name}
                expanded={isExpanded}
                onTitleClick={() => setExpandedGroupId(isExpanded ? null : group.id)}
                icon={<Users className="h-5 w-5" />}
                status={!moduleName ? <StatusPill tone="warning">Sem módulo</StatusPill> : members.length === 0 ? <StatusPill tone="warning">Sem alunos</StatusPill> : <StatusPill tone="success">Pronta</StatusPill>}
                title={moduleName ? <>{group.name} <span className="font-normal text-muted-foreground">· {moduleName}</span></> : group.name}
                subtitle={`Prof. ${(group.profiles as any)?.full_name || "—"}`}
                meta={<>
                  <MetaChip tone={members.length === 0 ? "warning" : "muted"}>{members.length} aluno{members.length !== 1 ? "s" : ""}</MetaChip>
                </>}
                primary={
                  <Button variant="outline" size="sm" className="rounded-lg" onClick={() => setExpandedGroupId(isExpanded ? null : group.id)}>
                    {isExpanded ? <>Recolher <ChevronUp className="ml-1.5 h-3.5 w-3.5" /></> : <>Gerenciar alunos <ChevronDown className="ml-1.5 h-3.5 w-3.5" /></>}
                  </Button>
                }
                actions={readOnly ? [] : [
                  { label: "Editar turma", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => { setEditingGroup(group); setEditGroupName(group.name); setEditGroupProfessor(group.professor_id); setEditGroupModule(group.module_id || ""); } },
                  { label: "Excluir turma", icon: <Trash2 className="h-3.5 w-3.5" />, destructive: true, separatorBefore: true, onClick: () => deleteGroup(group.id, group.name) },
                ]}
              >
                {!readOnly && (
                  <div className="mb-4 flex gap-2">
                    <Select value={addStudentUserId} onValueChange={setAddStudentUserId}>
                      <SelectTrigger className="flex-1"><SelectValue placeholder="Selecionar aluno para adicionar..." /></SelectTrigger>
                      <SelectContent>
                        {availableStudents.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-muted-foreground">Todos os alunos já estão nesta turma</div>
                        ) : (
                          availableStudents.map((s) => (
                            <SelectItem key={s.user_id} value={s.user_id}>{s.full_name}</SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <Button size="sm" aria-label="Adicionar aluno" onClick={() => addStudentToGroup(group.id)} disabled={!addStudentUserId}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                )}
                {members.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">Nenhum aluno nesta turma. Sem alunos ninguém entra na sala: escolha um aluno acima.</p>
                ) : (
                  <div className="space-y-1.5">
                    {members.map((m: any) => (
                      <div key={m.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-success/10 text-success"><BookOpen className="h-3.5 w-3.5" /></div>
                          <span className="text-sm text-foreground">{(m.profiles as any)?.full_name}</span>
                        </div>
                        {!readOnly && (
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" aria-label="Remover aluno" onClick={() => removeStudentFromGroup(m.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </ListRow>
            );
          })}
          </div>
        </>
      )}

      <Dialog open={!!editingGroup} onOpenChange={(open) => !open && setEditingGroup(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Turma</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nome da Turma</Label>
              <Input value={editGroupName} onChange={(e) => setEditGroupName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Professor Facilitador</Label>
              <Select value={editGroupProfessor} onValueChange={setEditGroupProfessor}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {getAvailableProfessorsForEdit().map((p) => (
                    <SelectItem key={p.user_id} value={p.user_id}>{p.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Módulo</Label>
              <Select value={editGroupModule} onValueChange={setEditGroupModule}>
                <SelectTrigger><SelectValue placeholder="Selecionar módulo (opcional)" /></SelectTrigger>
                <SelectContent>
                  {filteredModules.map((m) => (
                    <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingGroup(null)}>Cancelar</Button>
            <Button onClick={updateGroup} disabled={saving || !editGroupName || !editGroupProfessor}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
