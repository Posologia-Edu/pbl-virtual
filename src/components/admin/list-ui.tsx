import { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export type PillTone = "primary" | "success" | "warning" | "danger" | "muted";

const PILL: Record<PillTone, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-destructive/10 text-destructive",
  muted: "bg-muted text-muted-foreground",
};

/** Etiqueta de estado com ponto, usada acima do título das linhas. */
export function StatusPill({ tone = "muted", children }: { tone?: PillTone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold", PILL[tone])}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden /> {children}
    </span>
  );
}

/** Pequena etiqueta neutra para contagens e atributos. */
export function MetaChip({ children, tone = "muted" }: { children: ReactNode; tone?: PillTone }) {
  return <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", PILL[tone])}>{children}</span>;
}

export interface FilterOption { value: string; label: string }

/** Barra de busca + filtros, sempre acima da lista. */
export function ListToolbar({ search, onSearch, placeholder, filters }: {
  search: string; onSearch: (v: string) => void; placeholder: string;
  filters?: { value: string; onChange: (v: string) => void; options: FilterOption[]; label: string }[];
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input aria-label={placeholder} value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder} className="h-10 pl-9" />
      </div>
      {(filters || []).map((f) => (
        <Select key={f.label} value={f.value} onValueChange={f.onChange}>
          <SelectTrigger aria-label={f.label} className="h-10 w-auto min-w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {f.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      ))}
    </div>
  );
}

export interface RowAction { label: string; icon?: ReactNode; onClick: () => void; destructive?: boolean; separatorBefore?: boolean }

/** Menu "⋯" com as ações secundárias, sempre visível. */
export function RowMenu({ actions, label }: { actions: RowAction[]; label: string }) {
  if (actions.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground" aria-label={`Mais ações: ${label}`}>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[200px]">
        {actions.map((a) => (
          <div key={a.label}>
            {a.separatorBefore && <DropdownMenuSeparator />}
            <DropdownMenuItem onSelect={a.onClick} className={cn("gap-2", a.destructive && "text-destructive focus:text-destructive")}>
              {a.icon}{a.label}
            </DropdownMenuItem>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Linha de lista do console: ícone, estado acima do título, subtítulo e atributos à esquerda;
 * ação principal e menu "⋯" à direita. `children` é o painel que abre sob a linha.
 */
export function ListRow({ icon, status, title, subtitle, meta, primary, actions, onTitleClick, expanded, muted, children, menuLabel }: {
  icon: ReactNode; status?: ReactNode; title: ReactNode; subtitle?: ReactNode; meta?: ReactNode;
  primary?: ReactNode; actions?: RowAction[]; onTitleClick?: () => void; expanded?: boolean; muted?: boolean; children?: ReactNode; menuLabel: string;
}) {
  const titleEl = onTitleClick ? (
    <button type="button" onClick={onTitleClick} aria-expanded={expanded} className="rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {title}
    </button>
  ) : title;
  return (
    <div className={cn("card-premium overflow-hidden", muted && "opacity-60")}>
      <div className="flex items-center gap-4 p-4 md:p-5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">{icon}</div>
        <div className="min-w-0 flex-1">
          {status && <div className="mb-1">{status}</div>}
          <div className="font-display text-base font-semibold leading-snug text-foreground">{titleEl}</div>
          {subtitle && <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{subtitle}</p>}
          {meta && <div className="mt-2 flex flex-wrap items-center gap-1.5">{meta}</div>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {primary}
          <RowMenu actions={actions || []} label={menuLabel} />
        </div>
      </div>
      {expanded && children && <div className="border-t border-border bg-muted/20 p-4 md:p-5">{children}</div>}
    </div>
  );
}
