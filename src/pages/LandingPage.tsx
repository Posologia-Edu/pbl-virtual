import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { trackPageView, trackCTAClick, captureUTMParams } from "@/lib/cookieAnalytics";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import {
  Users, MessageSquare, Timer, PenTool, ClipboardCheck, BookOpen,
  Shield, Zap, Layers, Globe, ArrowRight, GraduationCap, ChevronDown, Play, Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import AuthDialog from "@/components/AuthDialog";
import Footer from "@/components/Footer";

const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.12 } } };
const rise = { hidden: { opacity: 0, y: 40 }, visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: "easeOut" as const } } };
const scaleIn = { hidden: { opacity: 0, scale: 0.9 }, visible: { opacity: 1, scale: 1, transition: { duration: 0.6, ease: "easeOut" as const } } };

const featureIcons = [BookOpen, Users, MessageSquare, PenTool, Timer, ClipboardCheck];
const featureKeys = ["scenarios", "presence", "chat", "whiteboard", "timer", "evaluation"];

const pillarIcons = [Shield, Zap, Layers, Globe];
const pillarKeys = ["secure", "instant", "organized", "accessible"];

const chipIcons = [BookOpen, Users, PenTool, Timer, MessageSquare];
const chipKeys = ["scenarios", "participants", "whiteboard", "timer", "chat"];

const languages = [
  { code: "pt", flag: "🇧🇷" },
  { code: "en", flag: "🇺🇸" },
  { code: "es", flag: "🇪🇸" },
];


/* Mockup decorativo de uma sala de sessão (puro JSX/CSS, sem imagens) */
function SessionMockup() {
  const phases = ["Cenário", "Termos", "Problemas", "Hipóteses", "Objetivos"];
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-3xl animate-float">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-primary/25 blur-3xl" />
      <div className="card-premium surface-glass overflow-hidden rounded-2xl border-border shadow-elevated hover:translate-y-0">
        <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-destructive/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
          <span className="ml-3 font-display text-xs font-semibold text-muted-foreground">Sala de sessão · PBL</span>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-mint/10 px-2.5 py-1 text-[11px] font-medium text-mint">
            <Timer className="h-3 w-3" /> 12:40
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-hidden px-4 pt-4">
          {phases.map((ph, i) => (
            <div key={ph} className="flex flex-1 items-center gap-1.5">
              <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${i < 2 ? "bg-mint text-background" : i === 2 ? "bg-primary text-primary-foreground ring-4 ring-primary/25" : "bg-muted text-muted-foreground"}`}>
                {i + 1}
              </div>
              <span className={`hidden truncate text-[11px] sm:block ${i === 2 ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{ph}</span>
              {i < phases.length - 1 && <div className={`h-px flex-1 ${i < 2 ? "bg-mint/60" : "bg-border"}`} />}
            </div>
          ))}
        </div>

        <div className="grid gap-4 p-4 sm:grid-cols-5">
          <div className="space-y-2 rounded-xl border border-border/60 bg-background/40 p-4 sm:col-span-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <BookOpen className="h-3.5 w-3.5" /> Caso clínico
            </div>
            <div className="h-2.5 w-11/12 rounded bg-foreground/15" />
            <div className="h-2.5 w-full rounded bg-foreground/10" />
            <div className="h-2.5 w-4/5 rounded bg-foreground/10" />
            <div className="h-2.5 w-2/3 rounded bg-foreground/10" />
            <div className="flex gap-2 pt-2">
              <span className="rounded-full bg-primary/15 px-2.5 py-1 text-[10px] font-medium text-primary">Quadro branco</span>
              <span className="rounded-full bg-mint/10 px-2.5 py-1 text-[10px] font-medium text-mint">Objetivos</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-background/40 p-3 sm:col-span-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <MessageSquare className="h-3.5 w-3.5" /> Chat
            </div>
            <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-[11px] text-foreground/80">Qual seria a principal hipótese?</div>
            <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-[11px] text-primary-foreground">Vamos listar os achados.</div>
            <div className="mt-auto flex items-center gap-2 rounded-full border border-border bg-background/60 px-3 py-1.5">
              <span className="flex-1 text-[10px] text-muted-foreground">Mensagem...</span>
              <Send className="h-3 w-3 text-primary" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Orb({ className }: { className: string }) {
  return <div aria-hidden="true" className={`pointer-events-none absolute rounded-full blur-3xl ${className}`} />;
}

export default function LandingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, i18n } = useTranslation();
  const [authOpen, setAuthOpen] = useState(false);

  // Auto-open auth dialog if redirected from /auth
  useEffect(() => {
    if (searchParams.get("auth") === "open") {
      setAuthOpen(true);
      searchParams.delete("auth");
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Analytics tracking
  useEffect(() => {
    trackPageView("/");
    captureUTMParams(searchParams);
  }, []);

  const navBtn = "rounded-full px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
  const sectionTag = "inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary mb-5";

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground selection:bg-primary/30">
      {/* Navbar */}
      <motion.nav initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="fixed inset-x-0 top-3 z-50 flex justify-center px-4" aria-label="Principal">
        <div className="surface-glass flex w-full max-w-4xl items-center gap-2 rounded-full border border-border/70 px-3 py-2 shadow-elevated">
          <div className="flex items-center gap-2 pl-1 pr-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary shadow-glow">
              <GraduationCap className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-display text-sm font-bold">{t("app.name")}</span>
          </div>

          <div className="hidden flex-1 items-center justify-center gap-0.5 md:flex">
            {(["navResources", "navHowItWorks", "navAbout"] as const).map((key) => (
              <button
                key={key}
                onClick={() => {
                  if (key === "navHowItWorks") {
                    navigate("/como-funciona");
                    return;
                  }
                  const id = key === "navResources" ? "features" : "pillars";
                  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
                }}
                className={navBtn}
              >
                {t(`landing.${key}`)}
              </button>
            ))}
            <button onClick={() => navigate("/pricing")} className={navBtn}>Planos</button>
            <button onClick={() => navigate("/docs")} className={navBtn}>{t("docs.navLink")}</button>
          </div>

          <div className="ml-auto flex items-center gap-0.5 md:ml-0">
            {languages.map((lang) => (
              <button
                key={lang.code}
                onClick={() => i18n.changeLanguage(lang.code)}
                aria-label={lang.code.toUpperCase()}
                aria-pressed={!!i18n.language?.startsWith(lang.code)}
                className={`rounded-full px-1.5 py-1 text-sm transition-all ${
                  i18n.language?.startsWith(lang.code) ? "bg-primary/20 scale-110" : "opacity-60 hover:opacity-100"
                }`}
              >
                {lang.flag}
              </button>
            ))}
          </div>

          <Button onClick={() => setAuthOpen(true)} size="sm" className="rounded-full px-5 font-semibold shadow-glow">
            {t("landing.enter")}
          </Button>
        </div>
      </motion.nav>

      {/* Hero */}
      <header className="relative flex flex-col items-center px-6 pb-20 pt-32 sm:pt-40">
        <div aria-hidden="true" className="bg-grid absolute inset-x-0 top-0 -z-10 h-[40rem] opacity-60" />
        <Orb className="-top-10 left-[8%] -z-10 h-80 w-80 bg-primary/30 animate-float" />
        <Orb className="right-[6%] top-40 -z-10 h-72 w-72 bg-mint/15" />

        <motion.div initial="hidden" animate="visible" variants={stagger} className="mx-auto max-w-4xl text-center">
          <motion.div variants={rise} className="mb-7">
            <span className="surface-glass inline-flex items-center gap-2 rounded-full border border-border/70 px-4 py-1.5 text-sm font-medium text-muted-foreground">
              <span className="h-2 w-2 animate-pulse rounded-full bg-mint" />
              {t("landing.badge")}
            </span>
          </motion.div>

          <motion.h1 variants={rise} className="font-display mb-7 text-5xl font-bold leading-[1.04] tracking-tight sm:text-6xl md:text-7xl">
            {t("landing.heroTitle1")}
            <br />
            <span className="text-gradient">{t("landing.heroTitle2")}</span>
          </motion.h1>

          <motion.p variants={rise} className="mx-auto mb-10 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
            {t("landing.heroSubtitle")}
          </motion.p>

          <motion.div variants={rise} className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" onClick={() => setAuthOpen(true)} className="h-14 rounded-full px-8 text-base font-semibold shadow-glow transition-all hover:scale-[1.02] active:scale-[0.98]">
              <Play className="mr-2 h-4 w-4" />
              {t("landing.cta")}
            </Button>
            <Button size="lg" variant="outline" onClick={() => document.getElementById("features")?.scrollIntoView({ behavior: "smooth" })} className="surface-glass h-14 rounded-full px-8 text-base font-semibold">
              {t("landing.explore")}
              <ChevronDown className="ml-2 h-4 w-4" />
            </Button>
          </motion.div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8 }} className="mt-16 w-full">
          <SessionMockup />
        </motion.div>

        <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9, duration: 0.8 }} className="mt-14 flex flex-wrap justify-center gap-3">
          {chipKeys.map((key, i) => {
            const Icon = chipIcons[i];
            return (
              <li key={key} className="surface-glass flex cursor-default items-center gap-2 rounded-full border border-border/70 px-4 py-2.5 transition-colors hover:border-primary/40">
                <Icon className="h-4 w-4 text-mint" />
                <span className="text-sm font-medium text-foreground/90">{t(`landing.chips.${key}`)}</span>
              </li>
            );
          })}
        </motion.ul>
      </header>

      <main>
        {/* Features */}
        <section id="features" className="px-6 py-24" aria-labelledby="features-title">
          <div className="mx-auto max-w-6xl">
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.3 }} variants={stagger} className="mb-14 text-center">
              <motion.span variants={rise} className={sectionTag}>{t("landing.featuresTag")}</motion.span>
              <motion.h2 variants={rise} id="features-title" className="font-display mb-5 text-4xl font-bold tracking-tight sm:text-5xl">{t("landing.featuresTitle")}</motion.h2>
              <motion.p variants={rise} className="mx-auto max-w-2xl text-lg text-muted-foreground">{t("landing.featuresSubtitle")}</motion.p>
            </motion.div>

            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.1 }} variants={stagger} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featureKeys.map((key, i) => {
                const Icon = featureIcons[i];
                return (
                  <motion.div key={key} variants={scaleIn} className="card-premium group p-7">
                    <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl border border-primary/25 bg-primary/15 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-display mb-2 text-xl font-semibold">{t(`landing.features.${key}.title`)}</h3>
                    <p className="text-[0.92rem] leading-relaxed text-muted-foreground">{t(`landing.features.${key}.desc`)}</p>
                  </motion.div>
                );
              })}
            </motion.div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="px-6 py-24" aria-labelledby="how-title">
          <div className="mx-auto max-w-5xl">
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.3 }} variants={stagger} className="mb-14 text-center">
              <motion.span variants={rise} className={sectionTag}>{t("landing.howItWorksTag")}</motion.span>
              <motion.h2 variants={rise} id="how-title" className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{t("landing.howItWorksTitle")}</motion.h2>
            </motion.div>

            <motion.ol initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.1 }} variants={stagger} className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div aria-hidden="true" className="absolute left-[12%] right-[12%] top-[2.1rem] -z-0 hidden h-px bg-gradient-to-r from-primary/0 via-primary/50 to-primary/0 lg:block" />
              {["s1", "s2", "s3", "s4"].map((key, i) => (
                <motion.li key={key} variants={scaleIn} className="card-premium relative p-6">
                  <div className="font-display relative z-10 mb-5 flex h-11 w-11 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground shadow-glow">
                    {i + 1}
                  </div>
                  <h3 className="font-display mb-2 text-lg font-semibold">{t(`landing.steps.${key}.title`)}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{t(`landing.steps.${key}.desc`)}</p>
                </motion.li>
              ))}
            </motion.ol>
          </div>
        </section>

        {/* Pillars */}
        <section id="pillars" className="px-6 py-24" aria-labelledby="pillars-title">
          <div className="mx-auto max-w-5xl">
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }} variants={stagger}>
              <motion.div variants={rise} className="mb-12 text-center">
                <h2 id="pillars-title" className="font-display text-4xl font-bold tracking-tight">{t("landing.pillarsTitle")}</h2>
              </motion.div>

              <motion.div variants={rise} className="grid gap-3 rounded-3xl border border-border/70 bg-card/60 p-3 shadow-soft sm:grid-cols-2 lg:grid-cols-4">
                {pillarKeys.map((key, i) => {
                  const Icon = pillarIcons[i];
                  return (
                    <div key={key} className="flex items-center gap-4 rounded-2xl px-5 py-5 transition-colors hover:bg-muted/60">
                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${i === 0 ? "bg-primary text-primary-foreground" : "bg-mint/10 text-mint"}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold">{t(`landing.pillars.${key}.label`)}</h3>
                        <p className="text-xs leading-snug text-muted-foreground">{t(`landing.pillars.${key}.desc`)}</p>
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* CTA */}
        <section className="px-6 py-24">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }} variants={stagger} className="mx-auto max-w-4xl">
            <motion.div variants={scaleIn} className="relative overflow-hidden rounded-[2rem] border border-primary/30 bg-card p-12 text-center shadow-elevated sm:p-16">
              <div aria-hidden="true" className="bg-grid absolute inset-0 opacity-50" />
              <Orb className="-left-16 -top-20 h-64 w-64 bg-primary/35" />
              <Orb className="-bottom-24 -right-10 h-64 w-64 bg-mint/20" />
              <div className="relative">
                <h2 className="font-display mb-6 text-4xl font-bold tracking-tight sm:text-5xl">
                  {t("landing.ctaTitle1")}
                  <br />
                  <span className="text-gradient">{t("landing.ctaTitle2")}</span>
                </h2>
                <p className="mx-auto mb-10 max-w-xl text-lg text-muted-foreground">{t("landing.ctaSubtitle")}</p>
                <Button size="lg" onClick={() => setAuthOpen(true)} className="h-14 rounded-full px-10 text-base font-semibold shadow-glow transition-all hover:scale-[1.02] active:scale-[0.98]">
                  {t("landing.ctaButton")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </motion.div>
          </motion.div>
        </section>
      </main>

      <Footer />

      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
    </div>
  );
}
