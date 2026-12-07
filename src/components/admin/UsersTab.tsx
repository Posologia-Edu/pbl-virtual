import { ConsoleHero, StatStrip, ConsoleDrawer } from "@/components/admin/console-ui";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { ListRow, ListToolbar, StatusPill, MetaChip, type PillTone } from "@/components/admin/list-ui";
import { UserPlus, Users, Pencil, Trash2, User, GraduationCap, BookOpen, Building2, EyeOff, Eye, AlertTriangle, Upload } from "lucide-react";

interface SubscriptionLimits {
  max_students: number | null;
  max_rooms: number | null;
}

interface Props {
  profiles: any[];
  courseMembers: any[];
  selectedCourseId: string;
  selectedInstitutionId: string;
  institutions: any[];
  courses: any[];
  onRefresh: () => void;
  readOnly?: boolean;
  subscription?: SubscriptionLimits | null;
  autoOpenCreate?: number;
  groups?: any[];
  modules?: any[];
  onNavigate?: (tab: string, ctx?: { courseId?: string; create?: boolean }) => void;
}

export default function UsersTab({ profiles, courseMembers, selectedCourseId, selectedInstitutionId, institutions, courses, onRefresh, readOnly, subscription, autoOpenCreate, groups = [], modules = [], onNavigate }: Props) {
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserRole, setNewUserRole] = useState("");
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  useEffect(() => { if (autoOpenCreate && !readOnly) setCreateOpen(true); }, [autoOpenCreate]);
  const [batchMode, setBatchMode] = useState(false);
  const [batchText, setBatchText] = useState("");
  const [batchRole, setBatchRole] = useState("");
  const [batchCreating, setBatchCreating] = useState(false);

  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState("");
  const [saving, setSaving] = useState(false);
  const [newUserGroup, setNewUserGroup] = useState("none");
  const [batchGroup, setBatchGroup] = useState("none");
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");

  // Count students across all courses of the institution for limit check
  const allInstitutionCourseIds = courses
    .filter((c) => c.institution_id === selectedInstitutionId)
    .map((c) => c.id);
  const uniqueStudentIds = new Set(
    courseMembers
      .filter((cm) => allInstitutionCourseIds.includes(cm.course_id))
      .map((cm) => cm.user_id)
      .filter((uid) => profiles.some((p) => p.user_id === uid && p.user_roles?.some((r: any) => r.role === "student")))
  );
  const studentCount = uniqueStudentIds.size;
  const maxStudents = subscription?.max_students ?? null;
  const studentLimitReached = maxStudents !== null && maxStudents < 99999 && studentCount >= maxStudents;
  const studentLimitNear = maxStudents !== null && maxStudents < 99999 && studentCount >= maxStudents * 0.8 && !studentLimitReached;

  // Filter profiles to show only course members when a course is selected
  const courseMemberIds = courseMembers
    .filter((cm) => cm.course_id === selectedCourseId)
    .map((cm) => cm.user_id);

  const filteredProfiles = selectedCourseId
    ? profiles.filter((p) => courseMemberIds.includes(p.user_id))
    : profiles;

  // Turmas do curso selecionado, com o módulo ao lado do nome.
  const courseGroups = groups
    .filter((g) => g.course_id === selectedCourseId)
    .map((g) => ({ id: g.id, label: `${g.name}${modules.find((m) => m.id === g.module_id) ? ` · ${modules.find((m) => m.id === g.module_id)?.name}` : ""}` }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));

  // Aluno entra na turma; professor passa a ser o facilitador dela.
  const linkToGroup = async (userId: string | undefined, role: string, groupId: string): Promise<string | null> => {
    if (!userId || groupId === "none") return null;
    if (role === "student") {
      const { error } = await supabase.from("group_members").insert({ group_id: groupId, student_id: userId });
      return error && !/duplicate|unique/i.test(error.message) ? error.message : null;
    }
    const { error } = await supabase.from("groups").update({ professor_id: userId }).eq("id", groupId);
    return error ? error.message : null;
  };

  const createUser = async () => {
    if (!newUserEmail || !newUserRole || !newUserName) return;
    if (!selectedCourseId) {
      toast({ title: "Erro", description: "Selecione um curso antes de cadastrar.", variant: "destructive" });
      return;
    }
    // Enforce student limit
    if (newUserRole === "student" && studentLimitReached) {
      toast({
        title: "Limite de alunos atingido",
        description: `Seu plano permite no máximo ${maxStudents} alunos. Faça upgrade para cadastrar mais.`,
        variant: "destructive",
      });
      return;
    }
    setCreating(true);
    try {
      const res = await supabase.functions.invoke("manage-users", {
        body: { action: "create_user", email: newUserEmail, full_name: newUserName, role: newUserRole, course_id: selectedCourseId },
      });
      if (res.error) {
        // Try to extract the detailed error message from the edge function response
        let errorMsg = "Falha ao criar usuário.";
        try {
          if (res.error.context?.body) {
            const text = await new Response(res.error.context.body).text();
            const parsed = JSON.parse(text);
            if (parsed.error) errorMsg = parsed.error;
          } else if (res.data?.error) {
            errorMsg = res.data.error;
          } else if (res.error.message) {
            errorMsg = res.error.message;
          }
        } catch {}
        toast({ title: "Erro", description: errorMsg, variant: "destructive" });
      } else if (res.data?.error) {
        toast({ title: "Erro", description: res.data.error, variant: "destructive" });
      } else {
        // manage-users already links the user to the course server-side
        const note = res.data?.note;
        const linkErr = await linkToGroup(res.data?.user_id, newUserRole, newUserGroup);
        const gLabel = courseGroups.find((g) => g.id === newUserGroup)?.label;
        toast({
          title: note ? "Usuário vinculado ao curso!" : "Usuário criado e vinculado ao curso!",
          description: linkErr ? `Mas não foi possível colocar na turma: ${linkErr}` : gLabel ? `Turma: ${gLabel}` : note || undefined,
          variant: linkErr ? "destructive" : undefined,
        });
        setNewUserName(""); setNewUserEmail(""); setNewUserRole(""); setNewUserGroup("none"); setCreateOpen(false);
        onRefresh();
      }
    } catch {
      toast({ title: "Erro", description: "Falha ao criar usuário.", variant: "destructive" });
    }
    setCreating(false);
  };

  const parseBatchLines = (text: string): { name: string; email: string }[] => {
    return text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        // Support: "Name, email" or "Name; email" or "Name\temail"
        const parts = line.split(/[,;\t]+/).map((p) => p.trim());
        if (parts.length >= 2) {
          const emailPart = parts.find((p) => p.includes("@"));
          const namePart = parts.filter((p) => p !== emailPart).join(" ");
          return { name: namePart || parts[0], email: emailPart || parts[1] };
        }
        // If only one part and it's an email, use email prefix as name
        if (line.includes("@")) return { name: line.split("@")[0], email: line };
        return { name: "", email: "" };
      })
      .filter((u) => u.name && u.email && u.email.includes("@"));
  };

  const createBatchUsers = async () => {
    if (!batchText.trim() || !batchRole || !selectedCourseId) {
      toast({ title: "Erro", description: "Preencha todos os campos e selecione um curso.", variant: "destructive" });
      return;
    }
    const users = parseBatchLines(batchText);
    if (users.length === 0) {
      toast({ title: "Erro", description: "Nenhum usuário válido encontrado. Use o formato: Nome, email@exemplo.com", variant: "destructive" });
      return;
    }

    setBatchCreating(true);
    let created = 0;
    let errors = 0;
    let linked = 0;
    const errorMessages: string[] = [];

    for (const u of users) {
      try {
        const res = await supabase.functions.invoke("manage-users", {
          body: { action: "create_user", email: u.email, full_name: u.name, role: batchRole, course_id: selectedCourseId },
        });
        if (res.error || res.data?.error) {
          errors++;
          errorMessages.push(`${u.email}: ${res.data?.error || res.error?.message || "Erro"}`);
        } else {
          // manage-users already links the user to the course server-side
          created++;
          const linkErr = await linkToGroup(res.data?.user_id, batchRole, batchGroup);
          if (batchGroup !== "none") { if (linkErr) errorMessages.push(`${u.email}: turma — ${linkErr}`); else linked++; }
        }
      } catch {
        errors++;
        errorMessages.push(`${u.email}: Erro de rede`);
      }
    }

    if (created > 0) {
      toast({ title: `${created} usuário(s) cadastrado(s)!`, description: [batchGroup !== "none" ? `${linked} colocado(s) na turma` : "", errors > 0 ? `${errors} falha(s)` : ""].filter(Boolean).join(" · ") || undefined });
      setBatchText(""); setBatchGroup("none");
      setCreateOpen(false);
      onRefresh();
    }
    if (errors > 0 && created === 0) {
      toast({ title: "Falha no cadastro em lote", description: errorMessages.slice(0, 3).join("\n"), variant: "destructive" });
    }
    setBatchCreating(false);
  };


  const updateUser = async () => {
    if (!editingUser) return;
    setSaving(true);
    try {
      const res = await supabase.functions.invoke("manage-users", {
        body: { action: "update_user", user_id: editingUser.user_id, full_name: editName, email: editEmail, role: editRole },
      });
      if (res.error || res.data?.error) {
        toast({ title: "Erro", description: res.data?.error || res.error?.message, variant: "destructive" });
      } else {
        toast({ title: "Usuário atualizado!" });
        setEditingUser(null);
        onRefresh();
      }
    } catch {
      toast({ title: "Erro", description: "Falha ao atualizar.", variant: "destructive" });
    }
    setSaving(false);
  };

  const deleteUser = async (userId: string, name: string) => {
    if (!confirm(`Tem certeza que deseja excluir "${name}"? Esta ação não pode ser desfeita.`)) return;
    const res = await supabase.functions.invoke("manage-users", {
      body: { action: "delete_user", user_id: userId },
    });
    if (res.error || res.data?.error) {
      toast({ title: "Erro", description: res.data?.error || res.error?.message, variant: "destructive" });
    } else {
      toast({ title: "Usuário excluído!" });
      onRefresh();
    }
  };

  const removeFromCourse = async (userId: string, name: string) => {
    if (!confirm(`Remover "${name}" deste curso?`)) return;
    const { error } = await supabase.from("course_members").delete().eq("course_id", selectedCourseId).eq("user_id", userId);
    if (error) {
      toast({ title: "Erro", description: "Falha ao remover usuário do curso.", variant: "destructive" });
    } else {
      toast({ title: "Usuário removido do curso!" });
      onRefresh();
    }
  };

  const toggleHidden = async (userId: string, currentlyHidden: boolean) => {
    const { error } = await supabase.from("profiles").update({ is_hidden: !currentlyHidden }).eq("user_id", userId);
    if (error) {
      toast({ title: "Erro", description: "Falha ao alterar visibilidade do usuário.", variant: "destructive" });
    } else {
      toast({ title: !currentlyHidden ? "Usuário ocultado!" : "Usuário reativado!" });
      onRefresh();
    }
  };

  const roleLabel = (role: string) => {
    switch (role) { case "admin": return "Administrador"; case "institution_admin": return "Admin Institucional"; case "professor": return "Professor"; case "student": return "Aluno"; default: return role; }
  };
  const roleColor = (role: string) => {
    switch (role) {
      case "admin": return "bg-destructive/10 text-destructive border-destructive/20";
      case "institution_admin": return "bg-destructive/10 text-destructive border-destructive/20";
      case "professor": return "bg-primary/10 text-primary border-primary/20";
      case "student": return "bg-[hsl(var(--clinical-success))]/10 text-[hsl(var(--clinical-success))] border-[hsl(var(--clinical-success))]/20";
      default: return "bg-muted text-muted-foreground";
    }
  };
  const RoleIcon = ({ role }: { role: string }) => {
    switch (role) { case "professor": return <GraduationCap className="h-4 w-4" />; case "student": return <BookOpen className="h-4 w-4" />; default: return <User className="h-4 w-4" />; }
  };

  if (!selectedCourseId) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
        <Users className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
        <p className="text-sm text-muted-foreground">Selecione uma instituição e curso acima para gerenciar os usuários.</p>
      </div>
    );
  }

  return (
    <div>
      {(() => {
        const roleOf = (p: any) => p.user_roles?.[0]?.role;
        const course = courses.find((c) => c.id === selectedCourseId);
        const institution = institutions.find((i) => i.id === selectedInstitutionId);
        return (
          <>
            <ConsoleHero
              eyebrow={`Acadêmico · ${[institution?.name, course?.name].filter(Boolean).join(" · ") || "Usuários"}`}
              title={<>Quem aprende <em className="text-primary">e</em> quem ensina.</>}
              description="Professores, alunos e administradores vinculados ao curso selecionado."
              actions={!readOnly && <Button onClick={() => setCreateOpen(true)} className="h-11 rounded-xl px-5 font-semibold"><UserPlus className="mr-2 h-4 w-4" />Novo usuário</Button>}
            />
            <StatStrip stats={[
              { label: "Usuários", value: filteredProfiles.length },
              { label: "Professores", value: filteredProfiles.filter((p) => roleOf(p) === "professor").length },
              { label: "Alunos", value: filteredProfiles.filter((p) => roleOf(p) === "student").length, highlight: true },
            ]} />
          </>
        );
      })()}
      {!readOnly && (
      <ConsoleDrawer open={createOpen} onOpenChange={setCreateOpen} eyebrow="Vinculado ao curso selecionado" title="Cadastrar usuário" hideTitle>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-foreground">
            {batchMode ? "Cadastro em Lote" : "Cadastrar Novo Usuário"}
          </h3>
          <Button variant="ghost" size="sm" onClick={() => setBatchMode(!batchMode)} className="gap-1.5 text-xs">
            {batchMode ? <UserPlus className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />}
            {batchMode ? "Individual" : "Em Lote"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          {batchMode
            ? "Cole uma lista com um usuário por linha no formato: Nome Completo, email@exemplo.com"
            : "O usuário será vinculado ao curso selecionado."}
        </p>

        {/* Student limit banner */}
        {studentLimitReached && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 mb-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-destructive">Limite de alunos atingido</p>
                <p className="text-xs text-destructive/80 mt-1">
                  Seu plano permite no máximo <strong>{maxStudents}</strong> alunos ({studentCount} cadastrados). Faça upgrade para cadastrar mais.
                </p>
              </div>
            </div>
          </div>
        )}
        {studentLimitNear && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 mb-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-amber-800">Próximo do limite de alunos</p>
                <p className="text-xs text-amber-700 mt-1">
                  {studentCount} de {maxStudents} alunos cadastrados.
                </p>
              </div>
            </div>
          </div>
        )}

        {batchMode ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Papel</Label>
              <Select value={batchRole} onValueChange={setBatchRole}>
                <SelectTrigger><SelectValue placeholder="Selecionar papel" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="professor">Professor</SelectItem>
                  <SelectItem value="student">Aluno</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Lista de Usuários</Label>
              <Textarea
                placeholder={"João Silva, joao@email.com\nMaria Santos, maria@email.com\nCarlos Lima, carlos@email.com"}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
                rows={6}
                className="font-mono text-xs"
              />
              <p className="text-[10px] text-muted-foreground">
                Formato: <code>Nome Completo, email</code> — um por linha. Também aceita separação por <code>;</code> ou <code>tab</code>.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Turma {batchRole === "professor" ? "(facilitador)" : ""}<span className="ml-1 text-xs font-normal text-muted-foreground">· recomendado</span></Label>
              <Select value={batchGroup} onValueChange={setBatchGroup}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem turma por enquanto</SelectItem>
                  {courseGroups.map((g) => <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>)}
                </SelectContent>
              </Select>
              {courseGroups.length === 0 ? (
                <p className="text-xs text-muted-foreground">Este curso ainda não tem turmas.{onNavigate && <> <button type="button" className="font-medium text-primary hover:underline" onClick={() => onNavigate("groups", { courseId: selectedCourseId, create: true })}>Criar turma</button></>}</p>
              ) : batchRole === "professor" ? (
                <p className="text-xs text-muted-foreground">O professor passa a ser o facilitador da turma escolhida (substitui o atual).</p>
              ) : (
                <p className="text-xs text-muted-foreground">Os alunos entram direto na turma, sem outro passo.</p>
              )}
            </div>
            <Button onClick={createBatchUsers} disabled={batchCreating || !batchText.trim() || !batchRole || (batchRole === "student" && studentLimitReached)}>
              <Upload className="mr-2 h-4 w-4" />{batchCreating ? "Cadastrando..." : "Cadastrar em Lote"}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome Completo</Label>
              <Input placeholder="Nome do usuário" value={newUserName} onChange={(e) => setNewUserName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" placeholder="email@exemplo.com" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Papel</Label>
              <Select value={newUserRole} onValueChange={setNewUserRole}>
                <SelectTrigger><SelectValue placeholder="Selecionar papel" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="professor">Professor</SelectItem>
                  <SelectItem value="student">Aluno</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Turma {newUserRole === "professor" ? "(facilitador)" : ""}<span className="ml-1 text-xs font-normal text-muted-foreground">· recomendado</span></Label>
              <Select value={newUserGroup} onValueChange={setNewUserGroup}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem turma por enquanto</SelectItem>
                  {courseGroups.map((g) => <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>)}
                </SelectContent>
              </Select>
              {courseGroups.length === 0 ? (
                <p className="text-xs text-muted-foreground">Este curso ainda não tem turmas.{onNavigate && <> <button type="button" className="font-medium text-primary hover:underline" onClick={() => onNavigate("groups", { courseId: selectedCourseId, create: true })}>Criar turma</button></>}</p>
              ) : newUserRole === "professor" ? (
                <p className="text-xs text-muted-foreground">O professor passa a ser o facilitador da turma escolhida (substitui o atual).</p>
              ) : (
                <p className="text-xs text-muted-foreground">Os alunos entram direto na turma, sem outro passo.</p>
              )}
            </div>
            <Button onClick={createUser} disabled={creating || !newUserName || !newUserEmail || !newUserRole || (newUserRole === "student" && studentLimitReached)}>
              <UserPlus className="mr-2 h-4 w-4" />{creating ? "Criando..." : "Cadastrar Usuário"}
            </Button>
          </div>
        )}
      </ConsoleDrawer>
      )}

      <div>
        {filteredProfiles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
            <Users className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
            <p className="text-sm text-foreground">Nenhum usuário vinculado a este curso</p>
            {!readOnly && <p className="mt-1 text-xs text-muted-foreground">Cadastre professores e alunos com o botão Novo usuário. Eles entram no curso automaticamente.</p>}
          </div>
        ) : (
          <>
            <ListToolbar
              search={userSearch} onSearch={setUserSearch} placeholder="Buscar por nome"
              filters={[{ label: "Papel", value: userRoleFilter, onChange: setUserRoleFilter, options: [
                { value: "all", label: "Todos os papéis" }, { value: "professor", label: "Professores" }, { value: "student", label: "Alunos" }, { value: "admin", label: "Administradores" },
              ] }]}
            />
            {(() => {
              const q = userSearch.trim().toLowerCase();
              const shown = filteredProfiles
                .filter((p) => (userRoleFilter === "all" || (p.user_roles?.[0]?.role || "unknown") === userRoleFilter) && (!q || (p.full_name || "").toLowerCase().includes(q)))
                .sort((a, b) => (a.full_name || "").localeCompare(b.full_name || "", "pt-BR"));
              if (shown.length === 0) return <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nenhum usuário corresponde à busca ou ao filtro.</p>;
              const tone = (_role: string): PillTone => "muted";
              return (
                <div className="space-y-3">
                  {shown.map((p) => {
                    const primaryRole = p.user_roles?.[0]?.role || "unknown";
                    const isAdmin = p.user_roles?.some((r: any) => r.role === "admin");
                    const since = p.created_at ? new Date(p.created_at).toLocaleDateString("pt-BR") : null;
                    return (
                      <ListRow
                        key={p.id}
                        menuLabel={p.full_name}
                        muted={p.is_hidden}
                        icon={<RoleIcon role={primaryRole} />}
                        status={<StatusPill tone={p.is_hidden ? "danger" : tone(primaryRole)}>{p.is_hidden ? "Oculto" : roleLabel(primaryRole)}</StatusPill>}
                        title={p.full_name}
                        subtitle={since ? `Cadastrado em ${since}` : undefined}
                        meta={p.is_hidden ? <MetaChip>{roleLabel(primaryRole)}</MetaChip> : undefined}
                        actions={!isAdmin && !readOnly ? [
                          { label: "Editar", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => { setEditingUser(p); setEditName(p.full_name); setEditEmail(""); setEditRole(primaryRole); } },
                          { label: p.is_hidden ? "Reativar usuário" : "Ocultar usuário", icon: p.is_hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />, onClick: () => toggleHidden(p.user_id, p.is_hidden) },
                          { label: "Remover do curso", icon: <Trash2 className="h-3.5 w-3.5" />, destructive: true, separatorBefore: true, onClick: () => removeFromCourse(p.user_id, p.full_name) },
                        ] : []}
                      />
                    );
                  })}
                </div>
              );
            })()}
          </>
        )}
      </div>

      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Usuário</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nome Completo</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" placeholder="Novo email (deixe vazio para manter)" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Papel</Label>
              <Select value={editRole} onValueChange={setEditRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="professor">Professor</SelectItem>
                  <SelectItem value="student">Aluno</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingUser(null)}>Cancelar</Button>
            <Button onClick={updateUser} disabled={saving || !editName || !editRole}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
