import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ConsoleHero, StatStrip, Monogram, FormPanel, FloatField } from "@/components/admin/console-ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, BookOpen, FolderOpen, Users, ChevronRight, ArrowLeft, GraduationCap, User, Eye, EyeOff, Plus, Trash2, UserCircle, CreditCard, Mail } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type Level = "institutions" | "courses" | "modules" | "groups" | "members";

interface BreadcrumbItem {
  level: Level;
  id: string;
  label: string;
}

export default function InstitutionExplorer({ onRefresh, canCreate = false, readOnly = false, isSuperAdmin = false, onNavigate }: { onRefresh?: () => void; canCreate?: boolean; readOnly?: boolean; isSuperAdmin?: boolean; onNavigate?: (tab: string, ctx?: { courseId?: string; institutionId?: string; create?: boolean }) => void }) {
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([]);
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [adminInstitutions, setAdminInstitutions] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [modules, setModules] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [professorProfile, setProfessorProfile] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState("");
  const [childOpen, setChildOpen] = useState(false);
  const [childName, setChildName] = useState("");
  const [selectedAdminInst, setSelectedAdminInst] = useState<any | null>(null);
  const [availableAdmins, setAvailableAdmins] = useState<any[]>([]);
  const [selectedOwnerId, setSelectedOwnerId] = useState<string>("");

  // Fetch available institution_admin users for superadmin
  useEffect(() => {
    if (isSuperAdmin) {
      const fetchAdmins = async () => {
        const { data: adminRoles } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("role", "institution_admin");
        if (adminRoles && adminRoles.length > 0) {
          const adminUserIds = adminRoles.map((r) => r.user_id);
          const { data: profiles } = await supabase
            .from("profiles")
            .select("user_id, full_name")
            .in("user_id", adminUserIds);
          setAvailableAdmins(profiles || []);
        }
      };
      fetchAdmins();
    }
  }, [isSuperAdmin]);

  const createInstitution = async () => {
    if (!newName.trim()) return;

    // Check for duplicate name
    const { data: existing } = await supabase
      .from("institutions")
      .select("id")
      .ilike("name", newName.trim())
      .maybeSingle();

    if (existing) {
      toast({ title: "Erro", description: "Já existe uma instituição com este nome.", variant: "destructive" });
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    // If superadmin selected an admin, use that admin as owner; otherwise use current user
    const ownerId = isSuperAdmin && selectedOwnerId && selectedOwnerId !== "__none__" ? selectedOwnerId : user?.id;
    
    const { error } = await supabase.from("institutions").insert({ name: newName.trim(), owner_id: ownerId });
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Instituição criada!" });
      setNewName("");
      setSelectedOwnerId("");
      loadData();
      onRefresh?.();
    }
  };

  const deleteInstitution = async (id: string, name: string) => {
    const { error } = await supabase.from("institutions").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Instituição excluída!" });
      loadData();
      onRefresh?.();
    }
  };

  const currentLevel: Level = breadcrumbs.length === 0
    ? "institutions"
    : breadcrumbs.length === 1
      ? "courses"
      : breadcrumbs.length === 2
        ? "modules"
        : breadcrumbs.length === 3
          ? "groups"
          : "members";

  useEffect(() => {
    loadData();
  }, [breadcrumbs]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (currentLevel === "institutions") {
        const { data } = await supabase.from("institutions").select("*").order("name");
        const { data: allCourses } = await supabase.from("courses").select("id, institution_id");
        const courseCounts: Record<string, number> = {};
        (allCourses || []).forEach((c) => {
          courseCounts[c.institution_id] = (courseCounts[c.institution_id] || 0) + 1;
        });

        const { data: { user: currentUser } } = await supabase.auth.getUser();
        const allInsts = (data || []).map((i) => ({ ...i, courseCount: courseCounts[i.id] || 0 }));

        // Separate: my institutions (owned by current user or no owner) vs other admins' institutions
        const myInsts = allInsts.filter((i) => !i.owner_id || i.owner_id === currentUser?.id);
        const adminInsts = allInsts.filter((i) => i.owner_id && i.owner_id !== currentUser?.id);

        // Fetch admin profiles and subscriptions for admin institutions
        if (adminInsts.length > 0) {
          const ownerIds = [...new Set(adminInsts.map((i) => i.owner_id))];
          const [profilesRes, subsRes] = await Promise.all([
            supabase.from("profiles").select("user_id, full_name").in("user_id", ownerIds),
            supabase.from("subscriptions").select("*").in("institution_id", adminInsts.map((i) => i.id)),
          ]);
          const profileMap = Object.fromEntries((profilesRes.data || []).map((p) => [p.user_id, p]));
          const subMap = Object.fromEntries((subsRes.data || []).map((s) => [s.institution_id, s]));

          setAdminInstitutions(adminInsts.map((i) => ({
            ...i,
            ownerProfile: profileMap[i.owner_id],
            subscription: subMap[i.id],
          })));
        } else {
          setAdminInstitutions([]);
        }

        setInstitutions(myInsts);
      } else if (currentLevel === "courses") {
        const instId = breadcrumbs[0].id;
        const { data } = await supabase.from("courses").select("*").eq("institution_id", instId).order("name");
        const courseIds = (data || []).map((c) => c.id);
        const allModules = courseIds.length ? (await supabase.from("modules").select("id, course_id").in("course_id", courseIds)).data : [];
        const moduleCounts: Record<string, number> = {};
        (allModules || []).forEach((m) => {
          if (m.course_id) moduleCounts[m.course_id] = (moduleCounts[m.course_id] || 0) + 1;
        });
        setCourses((data || []).map((c) => ({ ...c, moduleCount: moduleCounts[c.id] || 0 })));
      } else if (currentLevel === "modules") {
        const courseId = breadcrumbs[1].id;
        const { data } = await supabase.from("modules").select("*").eq("course_id", courseId).order("name");
        const moduleIds = (data || []).map((m) => m.id);
        const allGroups = moduleIds.length ? (await supabase.from("groups").select("id, module_id").in("module_id", moduleIds)).data : [];
        const groupCounts: Record<string, number> = {};
        (allGroups || []).forEach((g) => {
          if (g.module_id) groupCounts[g.module_id] = (groupCounts[g.module_id] || 0) + 1;
        });
        setModules((data || []).map((m) => ({ ...m, groupCount: groupCounts[m.id] || 0 })));
      } else if (currentLevel === "groups") {
        const moduleId = breadcrumbs[2].id;
        const { data } = await supabase
          .from("groups")
          .select("*, profiles!groups_professor_id_profiles_fkey(full_name)")
          .eq("module_id", moduleId)
          .order("name");
        const groupIds = (data || []).map((g) => g.id);
        const allMembers = groupIds.length ? (await supabase.from("group_members").select("id, group_id").in("group_id", groupIds)).data : [];
        const memberCounts: Record<string, number> = {};
        (allMembers || []).forEach((m) => {
          memberCounts[m.group_id] = (memberCounts[m.group_id] || 0) + 1;
        });
        setGroups((data || []).map((g) => ({ ...g, memberCount: memberCounts[g.id] || 0 })));
      } else if (currentLevel === "members") {
        const groupId = breadcrumbs[3].id;
        const { data: group } = await supabase
          .from("groups")
          .select("*, profiles!groups_professor_id_profiles_fkey(full_name, user_id, is_hidden)")
          .eq("id", groupId)
          .single();
        setProfessorProfile(group?.profiles || null);
        const { data } = await supabase
          .from("group_members")
          .select("*, profiles(full_name, user_id, is_hidden)")
          .eq("group_id", groupId);
        setMembers(data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleHidden = async (table: "institutions" | "courses" | "modules" | "groups" | "scenarios", id: string, currentHidden: boolean) => {
    const { error } = await supabase.from(table).update({ is_hidden: !currentHidden } as any).eq("id", id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: !currentHidden ? "Ocultado com sucesso" : "Reativado com sucesso" });
      loadData();
    }
  };

  const toggleProfileHidden = async (userId: string, currentHidden: boolean) => {
    const { data: profile } = await supabase.from("profiles").select("id").eq("user_id", userId).single();
    if (!profile) return;
    const { error } = await supabase.from("profiles").update({ is_hidden: !currentHidden }).eq("id", profile.id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: !currentHidden ? "Usuário ocultado" : "Usuário reativado" });
      loadData();
    }
  };

  // Cadastro rápido do próximo nível (curso dentro da instituição, módulo dentro do curso).
  const createChild = async () => {
    const name = childName.trim();
    if (!name) return;
    const { error } = currentLevel === "courses"
      ? await supabase.from("courses").insert({ name, institution_id: breadcrumbs[0].id })
      : await supabase.from("modules").insert({ name, course_id: breadcrumbs[1].id });
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: currentLevel === "courses" ? "Curso criado!" : "Módulo criado!" });
    setChildName(""); setChildOpen(false);
    loadData();
    onRefresh?.();
  };
  const childLabel = currentLevel === "courses" ? "curso" : "módulo";

  const navigateTo = (level: Level, id: string, label: string) => {
    setBreadcrumbs((prev) => [...prev, { level, id, label }]);
  };

  const navigateBack = () => {
    setBreadcrumbs((prev) => prev.slice(0, -1));
  };

  const navigateToBreadcrumb = (index: number) => {
    setBreadcrumbs((prev) => prev.slice(0, index));
  };

  const levelIcon = (level: Level) => {
    switch (level) {
      case "institutions": return <Building2 className="h-4 w-4" />;
      case "courses": return <BookOpen className="h-4 w-4" />;
      case "modules": return <FolderOpen className="h-4 w-4" />;
      case "groups": return <Users className="h-4 w-4" />;
      case "members": return <User className="h-4 w-4" />;
    }
  };

  const levelTitle = () => {
    switch (currentLevel) {
      case "institutions": return "Instituições";
      case "courses": return `Cursos de ${breadcrumbs[0]?.label}`;
      case "modules": return `Módulos de ${breadcrumbs[1]?.label}`;
      case "groups": return `Turmas de ${breadcrumbs[2]?.label}`;
      case "members": return `Membros de ${breadcrumbs[3]?.label}`;
    }
  };

  const statusLabel = (status: string) => {
    const map: Record<string, { label: string; className: string }> = {
      active: { label: "Ativo", className: "bg-green-100 text-green-700 border-green-200" },
      canceled: { label: "Cancelado", className: "bg-red-100 text-red-700 border-red-200" },
      revoked: { label: "Revogado", className: "bg-red-100 text-red-700 border-red-200" },
      incomplete: { label: "Incompleto", className: "bg-yellow-100 text-yellow-700 border-yellow-200" },
      past_due: { label: "Atrasado", className: "bg-orange-100 text-orange-700 border-orange-200" },
    };
    return map[status] || { label: status, className: "bg-muted text-muted-foreground" };
  };

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 flex-wrap mb-6">
        <button
          onClick={() => navigateToBreadcrumb(0)}
          className={`flex items-center gap-1.5 text-sm rounded-lg px-2.5 py-1.5 transition-colors ${
            breadcrumbs.length === 0
              ? "bg-primary/10 text-primary font-medium"
              : "text-muted-foreground hover:text-foreground hover:bg-muted"
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          Instituições
        </button>
        {breadcrumbs.map((b, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
            <button
              onClick={() => navigateToBreadcrumb(i + 1)}
              className={`flex items-center gap-1.5 text-sm rounded-lg px-2.5 py-1.5 transition-colors ${
                i === breadcrumbs.length - 1
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {levelIcon(b.level)}
              {b.label}
            </button>
          </div>
        ))}
      </div>

      {/* Back button + title */}
      <div className={breadcrumbs.length > 0 ? "flex items-center gap-3 mb-5" : "hidden"}>
        {breadcrumbs.length > 0 && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={navigateBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        {currentLevel !== "institutions" && (
          <h3 className="font-serif text-4xl leading-none text-foreground">{levelTitle()}</h3>
        )}
        {!readOnly && (currentLevel === "courses" || currentLevel === "modules") && (
          <Button className="ml-auto rounded-xl" onClick={() => setChildOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Novo {childLabel}
          </Button>
        )}
      </div>

      <Dialog open={childOpen} onOpenChange={setChildOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo {childLabel}{breadcrumbs.length > 0 ? ` em ${breadcrumbs[breadcrumbs.length - 1].label}` : ""}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <Input autoFocus placeholder={currentLevel === "courses" ? "Ex: Farmácia" : "Ex: Farmacologia Clínica"} value={childName} onChange={(e) => setChildName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createChild()} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setChildOpen(false)}>Cancelar</Button>
              <Button onClick={createChild} disabled={!childName.trim()}>Criar {childLabel}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {loading ? (
        <div className="grid gap-3" role="status" aria-label="Carregando">
          {[0, 1, 2].map((i) => <div key={i} className="shimmer h-24 rounded-[1.375rem]" />)}
        </div>
      ) : (
        <>
          {/* Institutions */}
          {currentLevel === "institutions" && (
            <>
              <ConsoleHero
                eyebrow={`Acadêmico · ${String(institutions.length + adminInstitutions.length).padStart(2, "0")} instituições`}
                title={<>Suas <em className="text-primary">instituições</em>, em um só lugar.</>}
                description="Cadastre, acompanhe e conecte cursos, turmas e administradores de cada instituição com a mesma clareza."
              />
              <StatStrip
                stats={[
                  { label: "Instituições", value: institutions.length + adminInstitutions.length, caption: "Próprias e de administradores" },
                  { label: "Cursos", value: [...institutions, ...adminInstitutions].reduce((n, i) => n + (i.courseCount || 0), 0), caption: "Somando todas as instituições" },
                  { label: "Administradores", value: adminInstitutions.length, caption: "Instituições delegadas", highlight: true },
                ]}
              />
              <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
              <div className="min-w-0 lg:order-1">
              {/* Superadmin-created institutions */}
              <div className="mb-4 flex items-baseline justify-between">
                <h4 className="font-serif text-3xl leading-none text-foreground">Minhas instituições</h4>
                <span className="eyebrow">{institutions.length} {institutions.length === 1 ? "registro" : "registros"}</span>
              </div>
              {institutions.length === 0 ? (
                <EmptyState icon={<Building2 />} message="Nenhuma instituição cadastrada pelo superadmin" />
              ) : (
                <div className="grid gap-3 mb-8">
                  {institutions.map((inst) => (
                    <div key={inst.id} className="group relative">
                      <DrillCard
                        icon={<Monogram text={inst.name} size={48} />}
                        bare
                        title={inst.name}
                        subtitle={`${inst.courseCount} curso${inst.courseCount !== 1 ? "s" : ""}`}
                        isHidden={inst.is_hidden}
                        onToggleHidden={readOnly ? undefined : (e) => { e.stopPropagation(); toggleHidden("institutions", inst.id, inst.is_hidden); }}
                        onClick={() => navigateTo("courses", inst.id, inst.name)}
                        extraAction={readOnly ? undefined :
                          <div className="flex items-center gap-1">
                            {/* Assign admin button */}
                            {isSuperAdmin && availableAdmins.length > 0 && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 shrink-0 opacity-50 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity text-muted-foreground hover:text-primary"
                                title="Atribuir administrador"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedAdminInst({ ...inst, ownerProfile: null, subscription: null });
                                }}
                              >
                                <UserCircle className="h-4 w-4" />
                              </Button>
                            )}
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 shrink-0 opacity-50 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Excluir "{inst.name}"?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Todos os cursos vinculados a esta instituição serão removidos. Esta ação é irreversível.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteInstitution(inst.id, inst.name)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Excluir
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        }
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Admin-owned institutions */}
              <div className="mb-4 mt-10 flex items-baseline justify-between">
                <h4 className="font-serif text-3xl leading-none text-foreground">Instituições de administradores</h4>
                <span className="eyebrow">{adminInstitutions.length} {adminInstitutions.length === 1 ? "registro" : "registros"}</span>
              </div>
              {adminInstitutions.length === 0 ? (
                <EmptyState icon={<UserCircle />} message="Nenhum administrador institucional cadastrado" />
              ) : (
                <div className="grid gap-3">
                  {adminInstitutions.map((inst) => {
                    const sub = inst.subscription;
                    const sLabel = sub ? statusLabel(sub.status) : null;
                    return (
                      <button
                        key={inst.id}
                        onClick={() => setSelectedAdminInst(inst)}
                        className="panel-premium group flex w-full flex-col gap-3 p-5 text-left transition-all hover:-translate-y-px hover:border-foreground/25"
                      >
                        <div className="flex items-center gap-3">
                          <Monogram text={inst.name} size={48} tone="gold" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-serif text-2xl leading-tight text-foreground">{inst.name}</p>
                            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                              <UserCircle className="h-3 w-3" />
                              {inst.ownerProfile?.full_name || "Admin não identificado"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          {sLabel && (
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${sLabel.className}`}>
                              {sLabel.label}
                            </span>
                          )}
                          <span className="text-[10px] text-muted-foreground">
                            {inst.courseCount} curso{inst.courseCount !== 1 ? "s" : ""}
                          </span>
                          {sub && (
                            <Badge variant="outline" className="text-[10px] capitalize">
                              {sub.plan_name || "—"}
                            </Badge>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              </div>
              {canCreate && (
                <FormPanel
                  className="lg:order-2"
                  eyebrow="Novo cadastro"
                  title="Cadastrar instituição"
                  hint="Cursos, turmas e responsáveis podem ser definidos logo depois da criação."
                >
                  <div className="flex items-center gap-4 rounded-2xl border border-foreground/[0.07] bg-foreground/[0.02] p-4">
                    <Monogram text={newName} size={56} />
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <span className={`truncate font-serif text-2xl leading-tight ${newName.trim() ? "text-foreground" : "text-muted-foreground/60"}`}>
                        {newName.trim() || "Nome da instituição"}
                      </span>
                      <span className="eyebrow">Pré-visualização</span>
                    </div>
                  </div>
                  <FloatField label="Nome da instituição">
                    {(id) => <Input id={id} placeholder="Ex.: Universidade Federal" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createInstitution()} />}
                  </FloatField>
                  {isSuperAdmin && availableAdmins.length > 0 && (
                    <FloatField label="Administrador" optional>
                      {(id) => (
                        <Select value={selectedOwnerId} onValueChange={setSelectedOwnerId}>
                          <SelectTrigger id={id}>
                            <SelectValue placeholder="Selecionar admin institucional" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">Nenhum (minha instituição)</SelectItem>
                            {availableAdmins.map((admin) => (
                              <SelectItem key={admin.user_id} value={admin.user_id}>{admin.full_name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </FloatField>
                  )}
                  <Button onClick={createInstitution} disabled={newName.trim().length < 3} className="h-12 w-full rounded-xl text-sm font-semibold">
                    <Plus className="mr-2 h-4 w-4" /> Criar instituição
                  </Button>
                </FormPanel>
              )}

              </div>

              {/* Admin institution detail dialog */}
              <Dialog open={!!selectedAdminInst} onOpenChange={(open) => !open && setSelectedAdminInst(null)}>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-muted-foreground" />
                      {selectedAdminInst?.name}
                    </DialogTitle>
                  </DialogHeader>
                  {selectedAdminInst && (
                    <div className="space-y-4 py-2">
                      <div className="space-y-3">
                        <InfoRow
                          icon={<UserCircle className="h-4 w-4 text-muted-foreground" />}
                          label="Administrador"
                          value={selectedAdminInst.ownerProfile?.full_name || "—"}
                        />
                        {selectedAdminInst.subscription && (
                          <>
                            <InfoRow
                              icon={<CreditCard className="h-4 w-4 text-muted-foreground" />}
                              label="Plano"
                              value={selectedAdminInst.subscription.plan_name || "—"}
                            />
                            <InfoRow
                              icon={<CreditCard className="h-4 w-4 text-muted-foreground" />}
                              label="Status"
                              value={statusLabel(selectedAdminInst.subscription.status).label}
                            />
                            <InfoRow
                              icon={<Users className="h-4 w-4 text-muted-foreground" />}
                              label="Limite de alunos"
                              value={selectedAdminInst.subscription.max_students >= 99999 ? "Ilimitado" : String(selectedAdminInst.subscription.max_students)}
                            />
                            <InfoRow
                              icon={<Users className="h-4 w-4 text-muted-foreground" />}
                              label="Limite de salas"
                              value={selectedAdminInst.subscription.max_rooms >= 99999 ? "Ilimitado" : String(selectedAdminInst.subscription.max_rooms)}
                            />
                            {selectedAdminInst.subscription.current_period_end && (
                              <InfoRow
                                icon={<CreditCard className="h-4 w-4 text-muted-foreground" />}
                                label="Vencimento"
                                value={new Date(selectedAdminInst.subscription.current_period_end).toLocaleDateString("pt-BR")}
                              />
                            )}
                          </>
                        )}
                        <InfoRow
                          icon={<BookOpen className="h-4 w-4 text-muted-foreground" />}
                          label="Cursos"
                          value={`${selectedAdminInst.courseCount} curso${selectedAdminInst.courseCount !== 1 ? "s" : ""}`}
                        />
                      </div>

                      {/* Owner management for superadmin */}
                      {isSuperAdmin && (
                        <div className="pt-2 border-t">
                          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
                            Gerenciar Proprietário
                          </label>
                          <Select
                            value={selectedAdminInst.owner_id || "__superadmin__"}
                            onValueChange={async (value) => {
                              const newOwnerId = value === "__superadmin__" ? null : value;
                              const { error } = await supabase
                                .from("institutions")
                                .update({ owner_id: newOwnerId })
                                .eq("id", selectedAdminInst.id);
                              if (error) {
                                toast({ title: "Erro", description: error.message, variant: "destructive" });
                              } else {
                                toast({ title: "Proprietário atualizado!" });
                                setSelectedAdminInst(null);
                                loadData();
                                onRefresh?.();
                              }
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__superadmin__">Superadmin (minha instituição)</SelectItem>
                              {availableAdmins.map((admin) => (
                                <SelectItem key={admin.user_id} value={admin.user_id}>
                                  {admin.full_name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      <div className="pt-2 border-t">
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={() => {
                            setSelectedAdminInst(null);
                            navigateTo("courses", selectedAdminInst.id, selectedAdminInst.name);
                          }}
                        >
                          <ChevronRight className="mr-2 h-4 w-4" />
                          Explorar cursos desta instituição
                        </Button>
                      </div>
                    </div>
                  )}
                </DialogContent>
              </Dialog>
            </>
          )}

          {/* Courses */}
          {currentLevel === "courses" && (
            courses.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
                <BookOpen className="h-8 w-8 text-muted-foreground/50" />
                <div>
                  <p className="text-sm font-medium text-foreground">Esta instituição ainda não tem cursos</p>
                  <p className="mt-1 text-xs text-muted-foreground">O curso reúne os módulos, turmas e usuários. Crie o primeiro para continuar.</p>
                </div>
                {!readOnly && <Button onClick={() => setChildOpen(true)}><Plus className="mr-1.5 h-4 w-4" /> Criar primeiro curso</Button>}
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {courses.map((c) => (
                  <DrillCard
                    key={c.id}
                    icon={<BookOpen className="h-5 w-5" />}
                    title={c.name}
                    subtitle={`${c.moduleCount} módulo${c.moduleCount !== 1 ? "s" : ""}`}
                    isHidden={c.is_hidden}
                    onToggleHidden={readOnly ? undefined : (e) => { e.stopPropagation(); toggleHidden("courses", c.id, c.is_hidden); }}
                    onClick={() => navigateTo("modules", c.id, c.name)}
                  />
                ))}
              </div>
            )
          )}

          {/* Modules */}
          {currentLevel === "modules" && (
            modules.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
                <FolderOpen className="h-8 w-8 text-muted-foreground/50" />
                <div>
                  <p className="text-sm font-medium text-foreground">Este curso ainda não tem módulos</p>
                  <p className="mt-1 text-xs text-muted-foreground">O módulo é a disciplina; as turmas e os cenários ficam dentro dele.</p>
                </div>
                {!readOnly && <Button onClick={() => setChildOpen(true)}><Plus className="mr-1.5 h-4 w-4" /> Criar primeiro módulo</Button>}
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {modules.map((m) => (
                  <DrillCard
                    key={m.id}
                    icon={<FolderOpen className="h-5 w-5" />}
                    title={m.name}
                    subtitle={`${m.groupCount} turma${m.groupCount !== 1 ? "s" : ""}`}
                    isHidden={m.is_hidden}
                    onToggleHidden={readOnly ? undefined : (e) => { e.stopPropagation(); toggleHidden("modules", m.id, m.is_hidden); }}
                    onClick={() => navigateTo("groups", m.id, m.name)}
                  />
                ))}
              </div>
            )
          )}

          {/* Groups */}
          {currentLevel === "groups" && (
            groups.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
                <Users className="h-8 w-8 text-muted-foreground/50" />
                <div>
                  <p className="text-sm font-medium text-foreground">Este módulo ainda não tem turmas</p>
                  <p className="mt-1 text-xs text-muted-foreground">Crie a turma (professor + alunos) e ela entra neste módulo.</p>
                </div>
                {!readOnly && onNavigate && <Button onClick={() => onNavigate("groups", { courseId: breadcrumbs[1].id, institutionId: breadcrumbs[0].id, create: true })}><Plus className="mr-1.5 h-4 w-4" /> Criar turma</Button>}
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {groups.map((g) => (
                  <DrillCard
                    key={g.id}
                    icon={<Users className="h-5 w-5" />}
                    title={g.name}
                    subtitle={`Prof. ${(g.profiles as any)?.full_name || "—"} · ${g.memberCount} aluno${g.memberCount !== 1 ? "s" : ""}`}
                    isHidden={g.is_hidden}
                    onToggleHidden={readOnly ? undefined : (e) => { e.stopPropagation(); toggleHidden("groups", g.id, g.is_hidden); }}
                    onClick={() => navigateTo("members", g.id, g.name)}
                  />
                ))}
              </div>
            )
          )}

          {/* Members */}
          {currentLevel === "members" && (
            <div className="space-y-4 max-w-2xl">
              {/* Professor */}
              {professorProfile && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Professor Facilitador</h4>
                  <div className={`flex items-center gap-3 rounded-2xl border p-4 transition-colors ${
                    (professorProfile as any)?.is_hidden
                      ? "border-destructive/20 bg-destructive/5 opacity-60"
                      : "border-primary/20 bg-primary/5"
                  }`}>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <GraduationCap className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-foreground">{(professorProfile as any)?.full_name}</p>
                      {(professorProfile as any)?.is_hidden && (
                        <p className="text-[10px] text-destructive font-medium mt-0.5">Ocultado</p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className={`h-8 w-8 ${(professorProfile as any)?.is_hidden ? "text-destructive hover:text-destructive" : "text-muted-foreground hover:text-primary"}`}
                      title={(professorProfile as any)?.is_hidden ? "Reativar professor" : "Ocultar professor"}
                      onClick={() => toggleProfileHidden((professorProfile as any)?.user_id, (professorProfile as any)?.is_hidden)}
                    >
                      {(professorProfile as any)?.is_hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                    <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium text-primary">
                      Professor
                    </span>
                  </div>
                </div>
              )}

              {/* Students */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Alunos ({members.length})
                </h4>
                {members.length === 0 ? (
                  <EmptyState icon={<User />} message="Nenhum aluno nesta turma" />
                ) : (
                  <div className="space-y-2">
                    {members.map((m) => {
                      const isHidden = (m.profiles as any)?.is_hidden;
                      return (
                        <div key={m.id} className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors ${
                          isHidden
                            ? "border-destructive/20 bg-destructive/5 opacity-60"
                            : "border-border bg-card"
                        }`}>
                          <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            isHidden
                              ? "bg-destructive/10 text-destructive"
                              : "bg-[hsl(var(--clinical-success))]/10 text-[hsl(var(--clinical-success))]"
                          }`}>
                            <BookOpen className="h-4 w-4" />
                          </div>
                          <div className="flex-1">
                            <p className="text-sm text-foreground">{(m.profiles as any)?.full_name}</p>
                            {isHidden && (
                              <p className="text-[10px] text-destructive font-medium mt-0.5">Ocultado</p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className={`h-7 w-7 ${isHidden ? "text-destructive hover:text-destructive" : "text-muted-foreground hover:text-primary"}`}
                            title={isHidden ? "Reativar aluno" : "Ocultar aluno"}
                            onClick={() => toggleProfileHidden((m.profiles as any)?.user_id, isHidden)}
                          >
                            {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </Button>
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                            isHidden
                              ? "border-destructive/20 bg-destructive/10 text-destructive"
                              : "border-[hsl(var(--clinical-success))]/20 bg-[hsl(var(--clinical-success))]/10 text-[hsl(var(--clinical-success))]"
                          }`}>
                            Aluno
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 py-1.5">
      {icon}
      <span className="text-sm text-muted-foreground w-32 shrink-0">{label}</span>
      <span className="text-sm font-medium text-foreground capitalize">{value}</span>
    </div>
  );
}

function DrillCard({ icon, title, subtitle, isHidden, onToggleHidden, onClick, extraAction, bare }: {
  bare?: boolean;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  isHidden?: boolean;
  onToggleHidden?: (e: React.MouseEvent) => void;
  onClick: () => void;
  extraAction?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`group flex w-full items-center gap-4 rounded-[1.375rem] border p-5 text-left transition-all hover:-translate-y-px ${
        isHidden
          ? "border-destructive/20 bg-destructive/5 opacity-60 hover:border-destructive/30"
          : "panel-premium hover:border-foreground/25"
      }`}
    >
      {bare ? icon : (
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
          isHidden ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
        }`}>
          {icon}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-serif text-2xl leading-tight text-foreground">{title}</p>
        <p className="eyebrow mt-2">{subtitle}</p>
        {isHidden && <p className="text-[10px] text-destructive font-medium mt-0.5">Ocultado</p>}
      </div>
      {extraAction}
      {onToggleHidden && (
        <Button
          variant="ghost"
          size="icon"
          className={`h-8 w-8 shrink-0 opacity-50 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity ${
            isHidden ? "text-destructive hover:text-destructive" : "text-muted-foreground hover:text-primary"
          }`}
          title={isHidden ? "Reativar" : "Ocultar"}
          onClick={onToggleHidden}
        >
          {isHidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </Button>
      )}
      <ChevronRight className={`h-4 w-4 shrink-0 transition-colors ${
        isHidden ? "text-destructive/30" : "text-muted-foreground/50 group-hover:text-primary"
      }`} />
    </button>
  );
}

function EmptyState({ icon, message }: { icon: React.ReactNode; message: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
      <div className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50 flex items-center justify-center">{icon}</div>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
