import { ReactNode, useId } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** Cabeçalho de seção do console: eyebrow em mono, título serifado e ações à direita. */
export function ConsoleHero({ eyebrow, title, description, actions }: {
  eyebrow: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode;
}) {
  return (
    <section className="mb-8 flex flex-wrap items-end justify-between gap-6">
      <div className="flex max-w-2xl flex-col gap-4">
        <span className="eyebrow">{eyebrow}</span>
        <h2 className="font-serif text-4xl leading-[1] text-foreground sm:text-5xl lg:text-6xl [text-wrap:balance]">{title}</h2>
        {description && <p className="max-w-xl text-base leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </section>
  );
}

export interface Stat { label: string; value: ReactNode; caption?: string; highlight?: boolean }

/** Faixa de métricas em um único painel, com divisórias de 1px. */
export function StatStrip({ stats }: { stats: Stat[] }) {
  return (
    <section
      className="panel-premium mb-8 grid grid-cols-2 overflow-hidden md:[grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]"
    >
      {stats.map((s, i) => (
        <div
          key={s.label}
          className={cn("flex flex-col gap-3 p-6", i > 0 && "border-l border-foreground/[0.06] max-md:odd:border-l-0", i >= 2 && "max-md:border-t max-md:border-foreground/[0.06]", s.highlight && "bg-gradient-to-br from-[hsl(40_35%_72%/0.08)] to-transparent")}
        >
          <span className="eyebrow" style={s.highlight ? { color: "hsl(40 35% 72%)" } : undefined}>{s.label}</span>
          <span className="numeral text-5xl" style={s.highlight ? { color: "hsl(40 40% 82%)" } : undefined}>{s.value}</span>
          {s.caption && <span className="text-xs text-muted-foreground">{s.caption}</span>}
        </div>
      ))}
    </section>
  );
}

/** Monograma da instituição: inicial em serifa sobre gradiente verde-água. */
export function Monogram({ text, size = 56, tone = "mint" }: { text?: string; size?: number; tone?: "mint" | "gold" }) {
  const initial = (text || "").trim().charAt(0).toUpperCase() || "·";
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center font-serif italic"
      style={{
        width: size, height: size, borderRadius: size * 0.28, fontSize: size * 0.54,
        color: tone === "mint" ? "hsl(220 20% 6%)" : "hsl(40 40% 82%)",
        background: tone === "mint"
          ? "linear-gradient(145deg, hsl(171 85% 72%), hsl(171 62% 40%))"
          : "linear-gradient(145deg, hsl(48 10% 16%), hsl(48 10% 8%))",
        border: tone === "gold" ? "1px solid hsl(40 35% 72% / 0.35)" : undefined,
        boxShadow: tone === "mint" ? "inset 0 1px 0 hsl(0 0% 100% / .45), 0 12px 30px -10px hsl(171 77% 58% / .5)" : undefined,
      }}
    >
      {initial}
    </span>
  );
}

/** Painel de formulário: eyebrow, título serifado, campos e rodapé com dica. */
export function FormPanel({ eyebrow, title, hint, children, className }: {
  eyebrow?: ReactNode; title: ReactNode; hint?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <div className={cn("panel-premium flex flex-col gap-5 p-7", className)}>
      <div className="flex flex-col gap-2.5">
        {eyebrow && <span className="eyebrow" style={{ color: "hsl(40 35% 72%)" }}>{eyebrow}</span>}
        <h3 className="font-serif text-3xl leading-none text-foreground">{title}</h3>
      </div>
      {children}
      {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Campo com rótulo interno. O controle recebe o id para manter o rótulo associado. */
export function FloatField({ label, optional, children }: {
  label: string; optional?: boolean; children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="field-float">
      <label htmlFor={id} className="eyebrow cursor-text">
        {label}{optional && <span className="opacity-60"> · opcional</span>}
      </label>
      {children(id)}
    </div>
  );
}

/** Gaveta lateral para cadastros: o formulário abre por cima da lista, sem empurrar o conteúdo. */
export function ConsoleDrawer({ open, onOpenChange, eyebrow, title, hideTitle, wide, children }: {
  open: boolean; onOpenChange: (v: boolean) => void; eyebrow?: ReactNode; title: string; hideTitle?: boolean; wide?: boolean; children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn("admin-console console-form w-full overflow-y-auto border-l border-foreground/10 bg-gradient-to-b from-card to-background p-8", wide ? "sm:max-w-[720px]" : "sm:max-w-[500px]")}
      >
        <SheetHeader className="space-y-2.5 text-left">
          {eyebrow && <span className="eyebrow" style={{ color: "hsl(40 35% 72%)" }}>{eyebrow}</span>}
          <SheetTitle className={cn("font-serif text-4xl font-normal leading-none text-foreground", hideTitle && "sr-only")}>{title}</SheetTitle>
          <SheetDescription className="sr-only">Formulário de cadastro</SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-5">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

/** Título de seção sem moldura, para telas cujo cabeçalho já tem ações próprias. */
export function ConsoleTitle({ eyebrow, title, description }: { eyebrow: ReactNode; title: ReactNode; description?: ReactNode }) {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <span className="eyebrow">{eyebrow}</span>
      <h2 className="font-serif text-4xl leading-[1] text-foreground lg:text-5xl [text-wrap:balance]">{title}</h2>
      {description && <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">{description}</p>}
    </div>
  );
}
