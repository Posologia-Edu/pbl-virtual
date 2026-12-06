import { ReactNode, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  GraduationCap, LayoutDashboard, Settings, LogOut, DoorOpen, ChevronLeft, ChevronRight,
  BarChart3, Menu, Mail, BookOpen, LifeBuoy, Search,
} from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/premium/ThemeToggle";
import CommandPalette from "@/components/premium/CommandPalette";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";

export default function Layout({ children }: { children: ReactNode }) {
  const { user, profile, roles, signOut, isAdmin, isProfessor, isInstitutionAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const isMobile = useIsMobile();

  const navItems = [
    { label: t("nav.dashboard"), path: "/dashboard", icon: LayoutDashboard, roles: ["admin", "professor", "student", "institution_admin"] },
    { label: t("nav.reports"), path: "/reports", icon: BarChart3, roles: ["admin", "professor", "institution_admin"] },
    { label: t("nav.admin"), path: "/admin", icon: Settings, roles: ["admin", "institution_admin"] },
    { label: t("nav.rooms"), path: "/rooms", icon: DoorOpen, roles: ["professor", "student", "institution_admin"] },
    { label: t("nav.contact", "Contato"), path: "/contact", icon: Mail, roles: ["admin", "professor", "student", "institution_admin"] },
    { label: t("nav.support", "Suporte"), path: "/support", icon: LifeBuoy, roles: ["admin", "professor", "student", "institution_admin"] },
    { label: t("nav.docs", "Documentação"), path: "/docs", icon: BookOpen, roles: ["admin", "professor", "student", "institution_admin"] },
  ];

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const visibleNav = navItems.filter((item) => item.roles.some((r) => roles.includes(r as any)));
  const currentNav = visibleNav.find((i) => location.pathname === i.path || location.pathname.startsWith(i.path + "/"));

  const roleLabel = isAdmin ? t("roles.admin") : isInstitutionAdmin ? t("roles.institutionAdmin", "Admin Institucional") : isProfessor ? t("roles.professor") : t("roles.student");
  const displayName = profile?.full_name || user?.email || "";
  const initials = displayName
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p: string) => p[0]?.toUpperCase())
    .join("");

  const sidebarContent = (onNavigate?: () => void) => {
    const compact = collapsed && !isMobile;
    return (
      <>
        <div className="flex h-16 items-center gap-3 px-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sidebar-primary to-primary shadow-glow">
            <GraduationCap className="h-[18px] w-[18px] text-white" />
          </div>
          {!compact && <span className="font-display text-[15px] font-semibold tracking-tight text-sidebar-accent-foreground">{t("app.name")}</span>}
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Navegação principal">
          {visibleNav.map((item) => {
            const active = currentNav?.path === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onNavigate}
                title={compact ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-150 ${
                  active
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
                }`}
              >
                <item.icon className={`h-[18px] w-[18px] shrink-0 transition-colors ${active ? "text-sidebar-primary" : "group-hover:text-sidebar-primary"}`} />
                {!compact && <span className="truncate">{item.label}</span>}
                {active && !compact && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sidebar-primary shadow-[0_0_10px_hsl(var(--sidebar-primary))]" />}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          {!compact && (
            <div className="mb-3 flex items-center gap-3 rounded-xl bg-sidebar-accent/40 p-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/90 text-xs font-bold text-white">{initials || "?"}</div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-sidebar-accent-foreground">{displayName}</p>
                <p className="text-xs text-sidebar-foreground/70">{roleLabel}</p>
              </div>
            </div>
          )}
          <div className="flex items-center gap-1">
            {!isMobile && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCollapsed(!collapsed)}
                className="h-8 w-8 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
              >
                {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </Button>
            )}
            <LanguageSwitcher collapsed={compact} />
            {!compact && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  handleSignOut();
                  onNavigate?.();
                }}
                className="ml-auto text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                <LogOut className="mr-1 h-4 w-4" />
                {t("nav.signOut")}
              </Button>
            )}
          </div>
          {!compact && <p className="mt-3 px-1 text-[10px] leading-tight text-sidebar-foreground/40">{t("app.credits")}</p>}
        </div>
      </>
    );
  };

  return (
    <div className="flex min-h-screen w-full">
      <a
        href="#conteudo"
        className="sr-only z-[60] rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Pular para o conteúdo
      </a>

      {isMobile && (
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="flex w-72 flex-col border-sidebar-border bg-sidebar p-0">
            <SheetTitle className="sr-only">{t("nav.dashboard")}</SheetTitle>
            {sidebarContent(() => setMobileOpen(false))}
          </SheetContent>
        </Sheet>
      )}

      {!isMobile && (
        <aside
          className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-300 ease-out ${
            collapsed ? "w-[72px]" : "w-64"
          }`}
        >
          {sidebarContent()}
        </aside>
      )}

      <main id="conteudo" className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto">
        <div className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-border/50 bg-background/80 px-4 backdrop-blur-xl lg:px-8">
          {isMobile && (
            <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)} className="h-9 w-9" aria-label="Abrir menu">
              <Menu className="h-5 w-5" />
            </Button>
          )}
          <nav aria-label="Você está em" className="hidden min-w-0 items-center gap-2 text-sm text-muted-foreground sm:flex">
            <span>{t("app.name")}</span>
            {currentNav && (
              <>
                <span aria-hidden="true" className="text-border">/</span>
                <span className="truncate font-medium text-foreground">{currentNav.label}</span>
              </>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="group flex h-9 items-center gap-3 rounded-full border border-border bg-card/60 px-3.5 text-sm text-muted-foreground transition-all hover:border-primary/40 hover:text-foreground sm:w-64"
              aria-label="Abrir busca e comandos"
            >
              <Search className="h-4 w-4" />
              <span className="hidden flex-1 text-left sm:inline">Buscar ou ir para…</span>
              <span className="kbd hidden sm:inline-flex">Ctrl K</span>
            </button>
            <ThemeToggle className="h-9 w-9" />
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col animate-fade-in">{children}</div>
      </main>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
