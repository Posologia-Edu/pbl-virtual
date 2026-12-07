import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
import { useTranslation } from "react-i18next";
import {
  LayoutDashboard, BarChart3, Settings, DoorOpen, Mail, LifeBuoy, BookOpen, Users, FolderOpen,
  FileText, Sparkles, Palette, Building2, Moon, Sun, LogOut, CalendarDays, GraduationCap,
  CreditCard, Bot, Rocket, ShieldCheck,
} from "lucide-react";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator,
} from "@/components/ui/command";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Paleta de comandos (Ctrl/⌘ + K): navegação, atalhos do admin e ações rápidas. */
export default function CommandPalette({ open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { roles, signOut } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const has = (...r: string[]) => r.some((x) => roles.includes(x as any));
  const canAdmin = has("admin", "institution_admin");
  const canTeach = has("admin", "professor", "institution_admin");

  const go = (path: string) => () => {
    onOpenChange(false);
    navigate(path);
  };

  const pages = useMemo(
    () =>
      [
        { label: t("nav.dashboard"), path: "/dashboard", icon: LayoutDashboard, show: true },
        { label: t("nav.rooms"), path: "/rooms", icon: DoorOpen, show: has("professor", "student", "institution_admin") },
        { label: t("nav.reports"), path: "/reports", icon: BarChart3, show: canTeach },
        { label: "Planejamento do semestre", path: "/semester", icon: CalendarDays, show: canTeach },
        { label: t("nav.docs", "Documentação"), path: "/docs", icon: BookOpen, show: true },
        { label: t("nav.support", "Suporte"), path: "/support", icon: LifeBuoy, show: true },
        { label: t("nav.contact", "Contato"), path: "/contact", icon: Mail, show: true },
      ].filter((p) => p.show),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roles, t],
  );

  const adminShortcuts = [
    { label: "Admin · Instituições", tab: "institutions", icon: Building2 },
    { label: "Admin · Cursos", tab: "courses", icon: GraduationCap },
    { label: "Admin · Usuários", tab: "users", icon: Users },
    { label: "Admin · Turmas", tab: "groups", icon: Users },
    { label: "Admin · Módulos", tab: "modules", icon: FolderOpen },
    { label: "Admin · Cenários", tab: "scenarios", icon: FileText },
    { label: "Admin · Cenários adaptativos (IA)", tab: "adaptive", icon: Sparkles },
    { label: "Admin · Branding", tab: "branding", icon: Palette },
    ...(has("admin")
      ? [
          { label: "Admin · Financeiro", tab: "financial", icon: CreditCard },
          { label: "Admin · Convites", tab: "invites", icon: Mail },
          { label: "Admin · API Keys IA", tab: "ai-keys", icon: Bot },
          { label: "Admin · Analytics", tab: "analytics", icon: BarChart3 },
          { label: "Admin · Pipeline", tab: "pipeline", icon: Rocket },
          { label: "Admin · Suporte", tab: "support", icon: LifeBuoy },
        ]
      : []),
    { label: "Admin · Segurança", tab: "security", icon: ShieldCheck },
  ];

  const dark = resolvedTheme !== "light";

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Buscar páginas e ações…" />
      <CommandList className="max-h-[360px]">
        <CommandEmpty>Nada encontrado para essa busca.</CommandEmpty>
        <CommandGroup heading="Ir para">
          {pages.map((p) => (
            <CommandItem key={p.path} value={p.label} onSelect={go(p.path)}>
              <p.icon className="mr-3 h-4 w-4 text-muted-foreground" />
              {p.label}
            </CommandItem>
          ))}
          {canAdmin && (
            <CommandItem value="Administração" onSelect={go("/admin")}>
              <Settings className="mr-3 h-4 w-4 text-muted-foreground" />
              {t("nav.admin")}
            </CommandItem>
          )}
        </CommandGroup>
        {canAdmin && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Administração">
              {adminShortcuts.map((a) => (
                <CommandItem key={a.tab} value={a.label} onSelect={go(`/admin?tab=${a.tab}`)}>
                  <a.icon className="mr-3 h-4 w-4 text-muted-foreground" />
                  {a.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
        <CommandSeparator />
        <CommandGroup heading="Ações">
          <CommandItem
            value="Alternar tema claro escuro"
            onSelect={() => {
              setTheme(dark ? "light" : "dark");
              onOpenChange(false);
            }}
          >
            {dark ? <Sun className="mr-3 h-4 w-4 text-muted-foreground" /> : <Moon className="mr-3 h-4 w-4 text-muted-foreground" />}
            {dark ? "Mudar para o tema claro" : "Mudar para o tema escuro"}
          </CommandItem>
          <CommandItem
            value="Sair da conta"
            onSelect={async () => {
              onOpenChange(false);
              await signOut();
              navigate("/");
            }}
          >
            <LogOut className="mr-3 h-4 w-4 text-muted-foreground" />
            {t("nav.signOut")}
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
