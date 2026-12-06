import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { trackPageView, captureUTMParams } from "@/lib/cookieAnalytics";
import {
  AnimatePresence, motion, MotionValue, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform,
} from "framer-motion";
import { useTranslation } from "react-i18next";
import { ArrowRight, GraduationCap } from "lucide-react";
import AuthDialog from "@/components/AuthDialog";
import Footer from "@/components/Footer";
import { DeviceFrame, SCENES, SCENE_PHASE, ChatScene } from "@/components/cinema/Scenes";

/* Paleta cinematográfica local da landing: preto, marfim e um único acento verde-água. */
const ACCENT = "#3EE6C3";
const AMBER = "#FFB86B";

const featureKeys = ["scenarios", "presence", "chat", "whiteboard", "timer", "evaluation"] as const;
const pillarKeys = ["secure", "instant", "organized", "accessible"] as const;
const languages = ["pt", "en", "es"] as const;

type Lang = "pt" | "en" | "es";
const COPY: Record<Lang, Record<string, string>> = {
  pt: {
    eyebrow: "Aprendizagem baseada em problemas",
    statement: "O aluno não recebe a resposta. Recebe um caso, um grupo e as perguntas certas. A plataforma cuida do resto: o tempo, a conversa, o quadro, a avaliação.",
    showcaseTag: "Dentro da sessão",
    showcaseTitle: "Cada etapa, viva.",
    methodTag: "O método",
    methodTitle: "Do caso à conclusão, sem perder o fio.",
    pillarsTitle: "Feito para a sala de aula real.",
    scroll: "Role para explorar",
    ctaBig: "Sua próxima sessão começa aqui.",
  },
  en: {
    eyebrow: "Problem-based learning",
    statement: "Students aren't handed the answer. They get a case, a group and the right questions. The platform handles the rest: time, conversation, whiteboard, assessment.",
    showcaseTag: "Inside the session",
    showcaseTitle: "Every step, alive.",
    methodTag: "The method",
    methodTitle: "From case to conclusion, without losing the thread.",
    pillarsTitle: "Built for the real classroom.",
    scroll: "Scroll to explore",
    ctaBig: "Your next session starts here.",
  },
  es: {
    eyebrow: "Aprendizaje basado en problemas",
    statement: "El estudiante no recibe la respuesta. Recibe un caso, un grupo y las preguntas correctas. La plataforma se encarga del resto: el tiempo, la conversación, la pizarra, la evaluación.",
    showcaseTag: "Dentro de la sesión",
    showcaseTitle: "Cada etapa, viva.",
    methodTag: "El método",
    methodTitle: "Del caso a la conclusión, sin perder el hilo.",
    pillarsTitle: "Hecho para el aula real.",
    scroll: "Desplázate para explorar",
    ctaBig: "Tu próxima sesión empieza aquí.",
  },
};

const EASE = [0.22, 1, 0.36, 1] as const;

/* ───────── utilidades de movimento ───────── */

/** Linha de texto que sobe de dentro de uma máscara. */
function MaskLine({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <span className={`block overflow-hidden pb-[0.12em] ${className}`}>
      <motion.span
        className="block"
        initial={{ y: "110%" }}
        animate={{ y: "0%" }}
        transition={{ duration: 1.1, delay, ease: EASE }}
      >
        {children}
      </motion.span>
    </span>
  );
}

function Word({ p, range, children }: { p: MotionValue<number>; range: [number, number]; children: React.ReactNode }) {
  const opacity = useTransform(p, range, [0.14, 1]);
  return (
    <motion.span style={{ opacity }} className="mr-[0.28em] inline-block">
      {children}
    </motion.span>
  );
}

/**
 * Texto no centro da tela. A rolagem fica "presa" aqui: a roda do mouse / o toque acendem
 * as palavras uma a uma sem mover a página. Quando a última acende, a página volta a descer.
 */
function WordReveal({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const raw = useMotionValue(0);
  const progress = useSpring(raw, { stiffness: 140, damping: 26, mass: 0.4 });
  const words = text.split(" ");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      raw.set(1);
      return;
    }
    const PER_SCREEN = 1100; // pixels de rolagem para acender tudo
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    const top = () => el.getBoundingClientRect().top;
    const pin = () => window.scrollTo({ top: window.scrollY + top(), behavior: "instant" as ScrollBehavior });
    // engaja quando o texto está (quase) alinhado ao topo da tela
    const engaged = () => Math.abs(top()) < 6;

    const advance = (dy: number): boolean => {
      const cur = raw.get();
      if ((dy > 0 && cur < 1) || (dy < 0 && cur > 0)) {
        if (!engaged()) pin();
        raw.set(clamp(cur + dy / PER_SCREEN));
        return true; // consumiu o gesto
      }
      return false;
    };

    const onWheel = (e: WheelEvent) => {
      if (!engaged()) return;
      if (advance(e.deltaY)) e.preventDefault();
    };
    let lastY = 0;
    const onTouchStart = (e: TouchEvent) => { lastY = e.touches[0].clientY; };
    const onTouchMove = (e: TouchEvent) => {
      if (!engaged()) { lastY = e.touches[0].clientY; return; }
      const y = e.touches[0].clientY;
      const dy = lastY - y;
      lastY = y;
      if (advance(dy * 1.6)) e.preventDefault();
    };
    // se um gesto forte passar direto pelo texto, puxa de volta até acender tudo
    const onScroll = () => {
      const t = top();
      const vh = window.innerHeight;
      if (raw.get() < 1 && t < -2 && t > -vh * 0.9) pin();
    };
    const onKey = (e: KeyboardEvent) => {
      if (!engaged()) return;
      const down = ["ArrowDown", "PageDown", " ", "End"].includes(e.key);
      const up = ["ArrowUp", "PageUp", "Home"].includes(e.key);
      if ((down || up) && advance(down ? 220 : -220)) e.preventDefault();
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, [raw]);

  return (
    <div ref={ref} className="relative flex h-screen items-center px-6">
      <p className="font-display mx-auto max-w-5xl text-[1.9rem] font-semibold leading-[1.18] tracking-tight sm:text-5xl lg:text-6xl">
        {words.map((w, i) => (
          <Word key={i} p={progress} range={[(i / words.length) * 0.96, ((i + 1) / words.length) * 0.96 + 0.04]}>
            {w}
          </Word>
        ))}
      </p>
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: ACCENT }}>
      <span className="h-px w-8" style={{ background: ACCENT }} />
      {children}
    </span>
  );
}

/* ───────── barra de progresso de leitura ───────── */
function ReadingProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  return <motion.div style={{ scaleX, background: `linear-gradient(90deg, ${ACCENT}, ${AMBER})` }} className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left" />;
}

/* ───────── hero: mockup que se inclina em 3D e se endireita ───────── */
function HeroDevice() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.95", "start 0.2"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [32, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.78, 1]);
  const y = useTransform(scrollYProgress, [0, 1], [60, 0]);
  const glow = useTransform(scrollYProgress, [0, 1], [0.15, 0.9]);
  return (
    <div ref={ref} className="relative mx-auto mt-20 w-full max-w-4xl px-4" style={{ perspective: 1400 }}>
      <motion.div aria-hidden="true" style={{ opacity: glow, background: `radial-gradient(closest-side, ${ACCENT}33, transparent)` }} className="absolute -inset-x-20 -inset-y-16 -z-10 blur-2xl" />
      <motion.div style={{ rotateX, scale, y, transformOrigin: "50% 100%" }}>
        <DeviceFrame phase={2}>
          <ChatScene />
        </DeviceFrame>
      </motion.div>
    </div>
  );
}

/* ───────── vitrine fixa: a cena muda conforme o scroll ───────── */
function Showcase({ t, copy }: { t: (k: string) => string; copy: Record<string, string> }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  const n = featureKeys.length;
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    setActive(Math.min(n - 1, Math.max(0, Math.floor(v * n))));
  });
  const Scene = SCENES[active];
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <section id="features" ref={ref} style={{ height: `${n * 95}vh` }} className="relative">
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden px-6">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
          <div>
            <Tag>{copy.showcaseTag}</Tag>
            <h2 className="font-display mb-8 text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">{copy.showcaseTitle}</h2>

            <ul className="relative space-y-1 border-l border-white/10 pl-6">
              <motion.span aria-hidden="true" style={{ height: bar, background: ACCENT }} className="absolute -left-px top-0 w-px" />
              {featureKeys.map((k, i) => (
                <li key={k} className={`transition-all duration-500 ${i === active ? "opacity-100" : "opacity-30"}`}>
                  <div className="font-display text-lg font-semibold sm:text-xl">{t(`landing.features.${k}.title`)}</div>
                  <AnimatePresence initial={false}>
                    {i === active && (
                      <motion.p
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.45, ease: EASE }}
                        className="overflow-hidden pt-1 text-sm leading-relaxed text-white/60 sm:text-base"
                      >
                        {t(`landing.features.${k}.desc`)}
                      </motion.p>
                    )}
                  </AnimatePresence>
                  <div className="h-2" />
                </li>
              ))}
            </ul>
          </div>

          <div className="relative" style={{ perspective: 1400 }}>
            <div aria-hidden="true" className="absolute -inset-10 -z-10 blur-3xl" style={{ background: `radial-gradient(closest-side, ${ACCENT}22, transparent)` }} />
            <DeviceFrame phase={SCENE_PHASE[active]}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 20, filter: "blur(6px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -20, filter: "blur(6px)" }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className="h-full"
                >
                  <Scene />
                </motion.div>
              </AnimatePresence>
            </DeviceFrame>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────── método: trilho horizontal controlado pelo scroll ───────── */
function Method({ t, copy }: { t: (k: string) => string; copy: Record<string, string> }) {
  const ref = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  useLayoutEffect(() => {
    const measure = () => {
      if (track.current) setShift(Math.max(0, track.current.scrollWidth - window.innerWidth));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const x = useTransform(scrollYProgress, [0.08, 0.92], [0, -shift]);
  const steps = ["s1", "s2", "s3", "s4"];

  return (
    <section id="how-it-works" ref={ref} className="relative h-[320vh]">
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
        <div className="mx-auto mb-10 w-full max-w-6xl px-6">
          <Tag>{copy.methodTag}</Tag>
          <h2 className="font-display max-w-3xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">{copy.methodTitle}</h2>
        </div>
        <motion.div ref={track} style={{ x }} className="flex w-max gap-6 pl-6 pr-[10vw] lg:pl-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]">
          {steps.map((s, i) => (
            <div key={s} className="relative flex h-[300px] w-[78vw] shrink-0 flex-col justify-between overflow-hidden rounded-3xl border border-white/10 bg-[#F5F3EE]/[0.03] p-8 sm:w-[420px]">
              <span className="font-display absolute -right-2 -top-6 select-none text-[9rem] font-bold leading-none text-white/[0.04]">{i + 1}</span>
              <span className="font-display text-sm font-semibold tracking-widest" style={{ color: i % 2 ? AMBER : ACCENT }}>
                0{i + 1}
              </span>
              <div>
                <h3 className="font-display mb-3 text-2xl font-semibold sm:text-3xl">{t(`landing.steps.${s}.title`)}</h3>
                <p className="text-sm leading-relaxed text-white/60 sm:text-base">{t(`landing.steps.${s}.desc`)}</p>
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

/* ───────── pilares: tipografia grande que revela ao rolar ───────── */
function Pillars({ t, copy }: { t: (k: string) => string; copy: Record<string, string> }) {
  return (
    <section id="pillars" className="px-6 py-32 sm:py-44">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display mb-16 max-w-3xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">{copy.pillarsTitle}</h2>
        <div className="divide-y divide-white/10 border-y border-white/10">
          {pillarKeys.map((k, i) => (
            <motion.div
              key={k}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ duration: 0.8, ease: EASE }}
              className="group grid items-baseline gap-2 py-8 sm:grid-cols-[1.2fr_1fr] sm:gap-10"
            >
              <h3 className="font-display text-3xl font-semibold tracking-tight transition-colors duration-500 group-hover:text-[#3EE6C3] sm:text-5xl">
                <span className="mr-4 align-top text-sm text-white/30">0{i + 1}</span>
                {t(`landing.pillars.${k}.label`)}
              </h3>
              <p className="text-base leading-relaxed text-white/55 sm:text-lg">{t(`landing.pillars.${k}.desc`)}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────── fechamento ───────── */
function Closing({ copy, t, onStart }: { copy: Record<string, string>; t: (k: string) => string; onStart: () => void }) {
  return (
    <section className="relative overflow-hidden px-6 py-28 text-center sm:py-36">
      <div aria-hidden="true" className="absolute left-1/2 top-1/2 -z-10 h-[40rem] w-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl" style={{ background: `radial-gradient(closest-side, ${ACCENT}26, transparent)` }} />
      <motion.div
        initial={{ opacity: 0, y: 50, scale: 0.94 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 1, ease: EASE }}
      >
        <h2 className="font-display mx-auto mb-10 max-w-5xl text-5xl font-bold leading-[1.02] tracking-tight sm:text-7xl lg:text-8xl">
          {copy.ctaBig}
        </h2>
        <p className="mx-auto mb-12 max-w-xl text-lg text-white/65">{t("landing.ctaSubtitle")}</p>
        <button
          onClick={onStart}
          className="group inline-flex h-14 items-center gap-3 rounded-full bg-[#F5F3EE] px-9 text-base font-semibold text-[#050607] transition-transform hover:scale-[1.04] active:scale-[0.98]"
        >
          {t("landing.ctaButton")}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </button>
      </motion.div>
    </section>
  );
}

/* ───────── página ───────── */
export default function LandingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, i18n } = useTranslation();
  const [authOpen, setAuthOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const lang = (languages.find((l) => i18n.language?.startsWith(l)) ?? "pt") as Lang;
  const copy = COPY[lang];
  const tt = (k: string) => t(k);

  useEffect(() => {
    if (searchParams.get("auth") === "open") {
      setAuthOpen(true);
      searchParams.delete("auth");
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    trackPageView("/");
    captureUTMParams(searchParams);
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Esta página é sempre escura, independente do tema do app.
  const link = "rounded-full px-3.5 py-1.5 text-sm text-white/60 transition-colors hover:text-white";

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#050607] text-[#F5F3EE] selection:bg-[#3EE6C3]/30">
      <ReadingProgress />
      {/* granulação de filme */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] opacity-[0.045] mix-blend-overlay"
        style={{ backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")" }}
      />

      {/* Navbar */}
      <motion.nav
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: EASE }}
        aria-label="Principal"
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${scrolled ? "border-b border-white/[0.06] bg-[#050607]/70 backdrop-blur-xl" : "border-b border-transparent"}`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-6">
          <div className="flex items-center gap-2 pr-4">
            <GraduationCap className="h-5 w-5" style={{ color: ACCENT }} />
            <span className="font-display text-sm font-bold tracking-tight">{t("app.name")}</span>
          </div>
          <div className="hidden flex-1 items-center justify-center gap-1 md:flex">
            <button className={link} onClick={() => document.getElementById("features")?.scrollIntoView({ behavior: "smooth" })}>{t("landing.navResources")}</button>
            <button className={link} onClick={() => navigate("/como-funciona")}>{t("landing.navHowItWorks")}</button>
            <button className={link} onClick={() => navigate("/pricing")}>Planos</button>
            <button className={link} onClick={() => navigate("/docs")}>{t("docs.navLink")}</button>
          </div>
          <div className="ml-auto flex items-center gap-1 md:ml-0">
            {languages.map((l) => (
              <button
                key={l}
                onClick={() => i18n.changeLanguage(l)}
                aria-pressed={lang === l}
                className={`rounded px-1.5 py-1 text-[11px] font-semibold uppercase tracking-wider transition-colors ${lang === l ? "text-white" : "text-white/35 hover:text-white/70"}`}
              >
                {l}
              </button>
            ))}
          </div>
          <button onClick={() => setAuthOpen(true)} className="ml-2 rounded-full bg-[#F5F3EE] px-5 py-2 text-sm font-semibold text-[#050607] transition-transform hover:scale-[1.04]">
            {t("landing.enter")}
          </button>
        </div>
      </motion.nav>

      {/* Hero */}
      <header className="relative px-6 pt-36 sm:pt-44">
        <div aria-hidden="true" className="absolute left-1/2 top-0 -z-0 h-[46rem] w-[70rem] -translate-x-1/2 opacity-80" style={{ background: `radial-gradient(50% 50% at 50% 30%, ${ACCENT}1f, transparent 70%)` }} />
        <div className="relative mx-auto max-w-5xl text-center">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2, duration: 1 }} className="mb-8">
            <Tag>{copy.eyebrow}</Tag>
          </motion.div>
          <h1 className="font-display text-[3.1rem] font-bold leading-[0.98] tracking-[-0.035em] sm:text-7xl lg:text-[7.2rem]">
            <MaskLine delay={0.25}>{t("landing.heroTitle1")}</MaskLine>
            <MaskLine delay={0.4}>
              <span style={{ backgroundImage: `linear-gradient(95deg, #F5F3EE 10%, ${ACCENT} 60%, ${AMBER})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
                {t("landing.heroTitle2")}
              </span>
            </MaskLine>
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1, duration: 1, ease: EASE }}
            className="mx-auto mt-8 max-w-2xl text-lg leading-relaxed text-white/60 sm:text-xl"
          >
            {t("landing.heroSubtitle")}
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.2, duration: 1, ease: EASE }}
            className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <button onClick={() => setAuthOpen(true)} className="h-12 rounded-full bg-[#F5F3EE] px-8 text-base font-semibold text-[#050607] transition-transform hover:scale-[1.04] active:scale-[0.98]">
              {t("landing.cta")}
            </button>
            <button onClick={() => document.getElementById("features")?.scrollIntoView({ behavior: "smooth" })} className="h-12 rounded-full px-6 text-base font-medium text-white/80 transition-colors hover:text-white">
              {t("landing.explore")} <span aria-hidden="true">›</span>
            </button>
          </motion.div>
        </div>

        <HeroDevice />
      </header>

      <main className="relative z-[2]">
        <WordReveal text={copy.statement} />

        <Showcase t={tt} copy={copy} />
        <Method t={tt} copy={copy} />
        <Pillars t={tt} copy={copy} />
        <Closing copy={copy} t={tt} onStart={() => setAuthOpen(true)} />
      </main>

      <Footer />
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
    </div>
  );
}
