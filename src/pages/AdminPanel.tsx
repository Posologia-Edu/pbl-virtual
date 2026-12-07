import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { UserPlus, Users, KeyRound, FileText, FolderOpen, Building2, BookOpen, Palette, CreditCard, MailPlus, Bot, BarChart3, Rocket, Webhook, Sparkles, Search, Settings2, ShieldCheck, LayoutGrid, GraduationCap, LifeBuoy } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import PageHeader from "@/components/premium/PageHeader";
import CourseContextSelector from "@/components/admin/CourseContextSelector";
import InstitutionExplorer from "@/components/admin/InstitutionExplorer";
import CoursesTab from "@/components/admin/CoursesTab";
import UsersTab from "@/components/admin/UsersTab";
import GroupsTab from "@/components/admin/GroupsTab";
import ModulesTab from "@/components/admin/ModulesTab";
import SetupGuide from "@/components/admin/SetupGuide";
import ScenariosTab from "@/components/admin/ScenariosTab";
import SecurityTab from "@/components/admin/SecurityTab";
import BrandingTab from "@/components/admin/BrandingTab";
import FinancialDashboard from "@/components/admin/FinancialDashboard";
import InviteAdminTab from "@/components/admin/InviteAdminTab";
import SubscriptionTab from "@/components/admin/SubscriptionTab";
import AIKeysTab from "@/components/admin/AIKeysTab";
import AnalyticsDashboard from "@/components/admin/AnalyticsDashboard";
import PipelineTab from "@/components/admin/PipelineTab";
import ApiKeysTab from "@/components/admin/ApiKeysTab";
import AdaptiveScenariosTab from "@/components/admin/AdaptiveScenariosTab";
import SupportTicketsTab from "@/components/admin/SupportTicketsTab";

export default function AdminPanel() {
  const { t } = useTranslation();
  const { isAdmin, isInstitutionAdmin, subscription, user, session, loading } = useAuth();
  const isSuperAdmin = isAdmin;

  const [profiles, setProfiles] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [groupMembers, setGroupMembers] = useState<Record<string, any[]>>({});
  const [modules, setModules] = useState<any[]>([]);
  const [scenarios, setScenarios] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [courseMembers, setCourseMembers] = useState<any[]>([]);
  const [mySubscription, setMySubscription] = useState<any>(null);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [createSignal, setCreateSignal] = useState(0);
  const [openCourseId, setOpenCourseId] = useState<string | null>(null);

  const [selectedInstitutionId, setSelectedInstitutionId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");

  // For institution_admin, resolve institution from subscription OR direct DB query
  useEffect(() => {
    if (!isInstitutionAdmin || !session || loading) return;
    
    if (subscription.institutionId) {
      setSelectedInstitutionId(subscription.institutionId);
      return;
    }
    
    // Fallback: query institution directly from DB if subscription hasn't loaded yet
    const resolveInstitution = async () => {
      const { data } = await supabase
        .from("institutions")
        .select("id")
        .maybeSingle();
      if (data?.id) {
        setSelectedInstitutionId(data.id);
      }
    };
    resolveInstitution();
  }, [isInstitutionAdmin, subscription.institutionId, session, loading]);

  useEffect(() => {
    if (session && !loading) fetchAll();
  }, [session?.access_token, loading, subscription.institutionId]);

  // Fetch subscription for institution_admin
  useEffect(() => {
    if (isInstitutionAdmin && selectedInstitutionId) {
      supabase
        .from("subscriptions")
        .select("*")
        .eq("institution_id", selectedInstitutionId)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setMySubscription(data);
        });
    }
  }, [isInstitutionAdmin, selectedInstitutionId]);

  const fetchAll = async () => {
    console.log("[AdminPanel] fetchAll started, user:", user?.id);
    const [profilesRes, rolesRes, groupsRes, roomsRes, modulesRes, scenariosRes, instRes, coursesRes, cmRes] = await Promise.all([
      supabase.from("profiles").select("*"),
      supabase.from("user_roles").select("*"),
      supabase.from("groups").select("*, profiles!groups_professor_id_profiles_fkey(full_name)"),
      supabase.from("rooms").select("*"),
      supabase.from("modules").select("*").order("created_at", { ascending: false }),
      supabase.from("scenarios").select("*, modules(name)").order("created_at", { ascending: false }),
      supabase.from("institutions").select("*").order("created_at", { ascending: false }),
      supabase.from("courses").select("*").order("created_at", { ascending: false }),
      supabase.from("course_members").select("*"),
    ]);

    console.log("[AdminPanel] institutions fetched:", instRes.data?.length, instRes.error, "subscription.institutionId:", subscription.institutionId);

    if (profilesRes.data) {
      const rolesMap: Record<string, any[]> = {};
      (rolesRes.data || []).forEach((r: any) => {
        if (!rolesMap[r.user_id]) rolesMap[r.user_id] = [];
        rolesMap[r.user_id].push(r);
      });
      setProfiles(profilesRes.data.map((p: any) => ({ ...p, user_roles: rolesMap[p.user_id] || [] })));
    }

    if (groupsRes.data) {
      setGroups(groupsRes.data);
      const membersMap: Record<string, any[]> = {};
      for (const g of groupsRes.data) {
        const { data } = await supabase
          .from("group_members")
          .select("*, profiles(full_name)")
          .eq("group_id", g.id);
        membersMap[g.id] = data || [];
      }
      setGroupMembers(membersMap);
    }

    if (roomsRes.data) setRooms(roomsRes.data);
    if (modulesRes.data) setModules(modulesRes.data);
    if (scenariosRes.data) setScenarios(scenariosRes.data);
    if (instRes.data) setInstitutions(instRes.data);
    if (coursesRes.data) setCourses(coursesRes.data);
    if (cmRes.data) setCourseMembers(cmRes.data);
    setDataLoaded(true);
  };

  // For institution_admin, filter data to their institution
  const effectiveInstitutionId = isInstitutionAdmin ? selectedInstitutionId : null;
  
  const visibleInstitutions = effectiveInstitutionId
    ? institutions.filter((i) => i.id === effectiveInstitutionId)
    : institutions;

  const visibleCourses = effectiveInstitutionId
    ? courses.filter((c) => c.institution_id === effectiveInstitutionId)
    : courses;

  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get("tab") || (isSuperAdmin ? "institutions" : "courses");
  const [activeTab, setActiveTab] = useState<string>(defaultTab);
  const initialTicketId = searchParams.get("ticket");
  const [navQuery, setNavQuery] = useState("");

  type NavItem = { value: string; label: string; icon: any; visible: boolean; badge?: string };
  type NavGroup = { id: string; label: string; icon: any; items: NavItem[] };

  const navGroups: NavGroup[] = useMemo(() => [
    {
      id: "academic",
      label: "Acadêmico",
      icon: GraduationCap,
      items: [
        { value: "institutions", label: t("admin.institutions"), icon: Building2, visible: isSuperAdmin || isInstitutionAdmin },
        { value: "courses", label: t("admin.courses"), icon: BookOpen, visible: true },
        { value: "users", label: t("admin.users"), icon: UserPlus, visible: true },
        { value: "groups", label: t("admin.groups"), icon: Users, visible: true },
        { value: "modules", label: t("admin.modules"), icon: FolderOpen, visible: true },
      ],
    },
    {
      id: "content",
      label: "Conteúdo PBL",
      icon: LayoutGrid,
      items: [
        { value: "scenarios", label: t("admin.scenarios"), icon: FileText, visible: true },
        { value: "adaptive", label: "Adaptativos", icon: Sparkles, visible: true, badge: "IA" },
        { value: "branding", label: t("admin.branding"), icon: Palette, visible: true },
      ],
    },
    {
      id: "ops",
      label: "Operação",
      icon: Settings2,
      items: [
        { value: "financial", label: "Financeiro", icon: CreditCard, visible: isSuperAdmin },
        { value: "invites", label: "Convites", icon: MailPlus, visible: isSuperAdmin },
        { value: "subscription", label: "Assinatura", icon: CreditCard, visible: isInstitutionAdmin && !isSuperAdmin },
        { value: "ai-keys", label: "API Keys IA", icon: Bot, visible: isSuperAdmin },
        { value: "analytics", label: "Analytics", icon: BarChart3, visible: isSuperAdmin },
        { value: "pipeline", label: "Pipeline", icon: Rocket, visible: isSuperAdmin },
        { value: "api", label: "API & Integrações", icon: Webhook, visible: isSuperAdmin || isInstitutionAdmin },
        { value: "support", label: "Suporte", icon: LifeBuoy, visible: isSuperAdmin },
      ],
    },
    {
      id: "security",
      label: "Segurança",
      icon: ShieldCheck,
      items: [
        { value: "security", label: t("admin.security"), icon: KeyRound, visible: true },
      ],
    },
  ], [isSuperAdmin, isInstitutionAdmin, t]);

  const filteredGroups = useMemo(() => {
    const q = navQuery.trim().toLowerCase();
    return navGroups
      .map((g) => ({ ...g, items: g.items.filter((i) => i.visible && (!q || i.label.toLowerCase().includes(q))) }))
      .filter((g) => g.items.length > 0);
  }, [navGroups, navQuery]);

  // Sincroniza a aba com ?tab= (ex.: paleta de comandos navegando enquanto já está em /admin)
  const tabParam = searchParams.get("tab");
  useEffect(() => {
    if (!tabParam) return;
    const ok = navGroups.flatMap((g) => g.items).some((i) => i.value === tabParam && i.visible);
    if (ok) setActiveTab(tabParam);
  }, [tabParam, navGroups]);

  // Navega para outra aba já no contexto do curso (e da instituição) escolhido; `create` abre o cadastro.
  const goTo = (tab: string, ctx?: { courseId?: string; institutionId?: string; create?: boolean; openCourse?: boolean }) => {
    if (ctx?.courseId) {
      const course = courses.find((c) => c.id === ctx.courseId);
      setSelectedCourseId(ctx.courseId);
      const instId = ctx.institutionId || course?.institution_id;
      if (instId && isSuperAdmin) setSelectedInstitutionId(instId);
    }
    setActiveTab(tab);
    if (ctx?.openCourse && ctx.courseId) setOpenCourseId(ctx.courseId);
    if (ctx?.create) setCreateSignal((n) => n + 1);
  };

  const activeMeta = navGroups.flatMap((g) => g.items).find((i) => i.value === activeTab);

  return (
    <Layout>
      <div className="admin-console flex-1 overflow-auto">
        <div className="border-b border-border/40 px-6 lg:px-8 pt-8 pb-6">
          <PageHeader
            eyebrow={<><Settings2 className="h-3 w-3" />{isSuperAdmin ? "Modo Superadmin" : "Painel da Instituição"}</>}
            title={isSuperAdmin ? t("admin.title") : (visibleInstitutions[0]?.name || "Painel da Instituição")}
            description={isSuperAdmin ? t("admin.subtitle") : "Gerencie cursos, turmas, usuários e cenários da sua instituição."}
            actions={activeMeta && (
              <div className="hidden md:flex items-center gap-2 rounded-xl border border-border/60 bg-card/60 px-4 py-2 shadow-soft">
                <activeMeta.icon className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold">{activeMeta.label}</span>
              </div>
            )}
          />
        </div>

        <div className="px-4 md:px-6 lg:px-8 py-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="animate-fade-in">
            <div className="flex flex-col lg:flex-row gap-6">
              {/* Modern sidebar nav */}
              <aside className="lg:w-64 lg:shrink-0">
                <div className="lg:sticky lg:top-4 space-y-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar seção..."
                      aria-label="Buscar seção"
                      value={navQuery}
                      onChange={(e) => setNavQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter") return;
                        const items = filteredGroups.flatMap((g) => g.items);
                        if (items.length > 0) { setActiveTab(items[0].value); setNavQuery(""); }
                      }}
                      className="pl-9 pr-16 h-10 bg-card/60 backdrop-blur border-border/60"
                    />
                    <span aria-hidden className="kbd pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 lg:inline-flex">Ctrl K</span>
                  </div>

                  {/* Hidden TabsList for a11y/keyboard — actual UI below */}
                  <TabsList className="sr-only">
                    {navGroups.flatMap((g) => g.items).filter((i) => i.visible).map((i) => (
                      <TabsTrigger key={i.value} value={i.value}>{i.label}</TabsTrigger>
                    ))}
                  </TabsList>

                  <nav className="flex gap-6 overflow-x-auto pb-2 scrollbar-thin lg:block lg:space-y-5 lg:overflow-visible lg:pb-0" aria-label="Seções do console">
                    {filteredGroups.map((group) => (
                      <div key={group.id} className="shrink-0 lg:shrink">
                        <div className="flex items-center gap-2 px-2 mb-2">
                          <group.icon className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="eyebrow !text-[10.5px] opacity-80">
                            {group.label}
                          </span>
                        </div>
                        <ul className="flex gap-1 lg:block lg:space-y-1">
                          {group.items.map((item) => {
                            const isActive = activeTab === item.value;
                            const Icon = item.icon;
                            return (
                              <li key={item.value} className="shrink-0 lg:shrink">
                                <button
                                  type="button"
                                  onClick={() => setActiveTab(item.value)}
                                  className={cn(
                                    "group w-full whitespace-nowrap flex items-center gap-3 rounded-[0.7rem] px-3 py-2.5 text-sm font-medium transition-all",
                                    "border border-transparent",
                                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    isActive
                                      ? "bg-gradient-to-r from-primary/[0.16] to-primary/[0.03] text-foreground border-primary/25"
                                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                                  )}
                                >
                                  <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
                                  <span className="flex-1 text-left truncate">{item.label}</span>
                                  {isActive && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary shadow-glow" />}
                                  {item.badge && (
                                    <Badge
                                      variant="outline"
                                      className="text-[10px] px-1.5 py-0 h-4"
                                    >
                                      {item.badge}
                                    </Badge>
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                    {filteredGroups.length === 0 && (
                      <p className="px-2 text-xs text-muted-foreground">Nenhuma seção encontrada.</p>
                    )}
                  </nav>
                </div>
              </aside>

              {/* Content area */}
              <div className="flex-1 min-w-0">
                <div className="rounded-[1.5rem] border border-foreground/[0.06] bg-card/30 p-5 md:p-8">

          {dataLoaded && ["institutions", "courses", "users", "groups", "modules", "scenarios"].includes(activeTab) && (
            <SetupGuide
              institutions={visibleInstitutions} courses={visibleCourses} profiles={profiles}
              groups={groups} groupMembers={groupMembers} modules={modules} scenarios={scenarios}
              selectedCourseId={selectedCourseId} canCreateInstitution={isSuperAdmin || (isInstitutionAdmin && !selectedInstitutionId)}
              activeTab={activeTab} onNavigate={setActiveTab}
            />
          )}

          {(isSuperAdmin || isInstitutionAdmin) && (
            <TabsContent value="institutions">
              <InstitutionExplorer
                onRefresh={fetchAll}
                canCreate={isSuperAdmin || (isInstitutionAdmin && !selectedInstitutionId)}
                readOnly={false}
                isSuperAdmin={isSuperAdmin}
                onNavigate={goTo}
              />
            </TabsContent>
          )}

          <TabsContent value="courses">
            <CoursesTab courses={visibleCourses} institutions={visibleInstitutions} modules={modules} groups={groups} groupMembers={groupMembers} profiles={profiles} courseMembers={courseMembers} scenarios={scenarios} onRefresh={fetchAll} readOnly={false} onNavigate={goTo} openCourseId={openCourseId} onCourseOpened={() => setOpenCourseId(null)} />
          </TabsContent>

          <TabsContent value="users">
            <CourseContextSelector
              institutions={visibleInstitutions} courses={visibleCourses}
              selectedInstitutionId={selectedInstitutionId} selectedCourseId={selectedCourseId}
              onInstitutionChange={isSuperAdmin ? setSelectedInstitutionId : () => {}} onCourseChange={setSelectedCourseId}
              lockInstitution={isInstitutionAdmin && !isSuperAdmin}
            />
            <UsersTab profiles={profiles} courseMembers={courseMembers} selectedCourseId={selectedCourseId} selectedInstitutionId={selectedInstitutionId} institutions={visibleInstitutions} courses={visibleCourses} onRefresh={fetchAll} readOnly={false} subscription={mySubscription} autoOpenCreate={createSignal} groups={groups} modules={modules} onNavigate={goTo} />
          </TabsContent>

          <TabsContent value="groups">
            <CourseContextSelector
              institutions={visibleInstitutions} courses={visibleCourses}
              selectedInstitutionId={selectedInstitutionId} selectedCourseId={selectedCourseId}
              onInstitutionChange={isSuperAdmin ? setSelectedInstitutionId : () => {}} onCourseChange={setSelectedCourseId}
              lockInstitution={isInstitutionAdmin && !isSuperAdmin}
            />
            <GroupsTab
              groups={groups} groupMembers={groupMembers} profiles={profiles}
              modules={modules} courseMembers={courseMembers}
              selectedCourseId={selectedCourseId} onRefresh={fetchAll} readOnly={false}
              subscription={mySubscription} autoOpenCreate={createSignal}
            />
          </TabsContent>

          <TabsContent value="modules">
            <CourseContextSelector
              institutions={visibleInstitutions} courses={visibleCourses}
              selectedInstitutionId={selectedInstitutionId} selectedCourseId={selectedCourseId}
              onInstitutionChange={isSuperAdmin ? setSelectedInstitutionId : () => {}} onCourseChange={setSelectedCourseId}
              lockInstitution={isInstitutionAdmin && !isSuperAdmin}
            />
            <ModulesTab modules={modules} scenarios={scenarios} groups={groups} profiles={profiles} groupMembers={groupMembers} selectedCourseId={selectedCourseId} onRefresh={fetchAll} readOnly={false} onNavigate={goTo} />
          </TabsContent>

          <TabsContent value="scenarios">
            <CourseContextSelector
              institutions={visibleInstitutions} courses={visibleCourses}
              selectedInstitutionId={selectedInstitutionId} selectedCourseId={selectedCourseId}
              onInstitutionChange={isSuperAdmin ? setSelectedInstitutionId : () => {}} onCourseChange={setSelectedCourseId}
              lockInstitution={isInstitutionAdmin && !isSuperAdmin}
            />
            <ScenariosTab
              scenarios={scenarios} modules={modules} rooms={rooms}
              courses={visibleCourses} institutions={visibleInstitutions} groups={groups}
              selectedCourseId={selectedCourseId} onRefresh={fetchAll} readOnly={false}
            />
          </TabsContent>

          <TabsContent value="adaptive">
            <CourseContextSelector
              institutions={visibleInstitutions} courses={visibleCourses}
              selectedInstitutionId={selectedInstitutionId} selectedCourseId={selectedCourseId}
              onInstitutionChange={isSuperAdmin ? setSelectedInstitutionId : () => {}} onCourseChange={setSelectedCourseId}
              lockInstitution={isInstitutionAdmin && !isSuperAdmin}
            />
            <AdaptiveScenariosTab
              groups={groups} scenarios={scenarios} selectedCourseId={selectedCourseId} onRefresh={fetchAll}
            />
          </TabsContent>

          <TabsContent value="branding">
            <BrandingTab institutions={visibleInstitutions} onRefresh={fetchAll} readOnly={false} />
          </TabsContent>

          {isSuperAdmin && (
            <TabsContent value="financial">
              <FinancialDashboard />
            </TabsContent>
          )}

          {isSuperAdmin && (
            <TabsContent value="invites">
              <InviteAdminTab />
            </TabsContent>
          )}

          {isInstitutionAdmin && !isSuperAdmin && (
            <TabsContent value="subscription">
              <SubscriptionTab subscription={mySubscription} onRefresh={fetchAll} />
            </TabsContent>
          )}

          {isSuperAdmin && (
            <TabsContent value="ai-keys">
              <AIKeysTab />
            </TabsContent>
          )}

          {isSuperAdmin && (
            <TabsContent value="analytics">
              <AnalyticsDashboard />
            </TabsContent>
          )}

          {isSuperAdmin && (
            <TabsContent value="pipeline">
              <PipelineTab />
            </TabsContent>
          )}

          {(isSuperAdmin || isInstitutionAdmin) && (
            <TabsContent value="api">
              <ApiKeysTab institutionId={selectedInstitutionId} />
            </TabsContent>
          )}

          {isSuperAdmin && (
            <TabsContent value="support">
              <SupportTicketsTab initialTicketId={initialTicketId} />
            </TabsContent>
          )}

          <TabsContent value="security">
            <SecurityTab />
          </TabsContent>
                </div>
              </div>
            </div>
          </Tabs>
        </div>
      </div>
    </Layout>
  );
}
