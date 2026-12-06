import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, CheckCircle2, Timer } from "lucide-react";

/**
 * Cenas animadas que simulam a sala PBL. Puro JSX/SVG, sem imagens.
 * Cada cena anima ao montar (a landing troca a cena conforme o scroll).
 */

const ACCENT = "#3EE6C3";
const AMBER = "#FFB86B";

export const PHASES = ["Cenário", "Termos", "Problemas", "Hipóteses", "Objetivos"];

/* ───────── moldura do "aparelho" ───────── */
export function DeviceFrame({
  children,
  phase = 2,
  title = "Sala de sessão · PBL",
  time = "12:40",
}: {
  children: React.ReactNode;
  phase?: number;
  title?: string;
  time?: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-[22px] border border-white/10 bg-[#0b0d10] shadow-[0_40px_120px_-30px_rgba(62,230,195,0.25),0_0_0_1px_rgba(255,255,255,0.04)]">
      <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-[#F5F3EE]/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#F5F3EE]/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#F5F3EE]/15" />
        <span className="ml-3 font-display text-[11px] font-medium tracking-wide text-white/50">{title}</span>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-medium text-[#3EE6C3]">
          <Timer className="h-3 w-3" /> {time}
        </span>
      </div>
      <div className="flex items-center gap-1.5 px-4 pt-4">
        {PHASES.map((ph, i) => (
          <div key={ph} className="flex flex-1 items-center gap-1.5">
            <div
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold transition-colors duration-500 ${
                i < phase ? "bg-[#3EE6C3] text-[#050607]" : i === phase ? "bg-[#F5F3EE] text-[#050607] ring-4 ring-white/15" : "bg-[#F5F3EE]/10 text-white/40"
              }`}
            >
              {i + 1}
            </div>
            <span className={`hidden truncate text-[10px] md:block ${i === phase ? "text-white" : "text-white/35"}`}>{ph}</span>
            {i < PHASES.length - 1 && <div className={`h-px flex-1 ${i < phase ? "bg-[#3EE6C3]/60" : "bg-[#F5F3EE]/10"}`} />}
          </div>
        ))}
      </div>
      <div className="relative h-[290px] p-4 sm:h-[330px]">{children}</div>
    </div>
  );
}

const fadeUp = (d: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: d, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
});

/* ───────── 1. Cenário clínico ───────── */
export function ScenarioScene() {
  const lines = [
    { w: "100%", d: 0.1 },
    { w: "94%", d: 0.25 },
    { w: "100%", d: 0.4 },
    { w: "70%", d: 0.55 },
  ];
  return (
    <div className="grid h-full grid-cols-5 gap-3">
      <div className="col-span-3 rounded-xl border border-white/[0.07] bg-[#F5F3EE]/[0.025] p-4">
        <motion.div {...fadeUp(0)} className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#3EE6C3]">
          <BookOpen className="h-3.5 w-3.5" /> Caso clínico · Dona Maria, 67 anos
        </motion.div>
        <div className="space-y-2.5">
          {lines.map((l, i) => (
            <motion.div
              key={i}
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: l.w, opacity: 1 }}
              transition={{ delay: l.d, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="h-2.5 rounded bg-[#F5F3EE]/15"
            />
          ))}
          <motion.div {...fadeUp(0.8)} className="flex flex-wrap gap-1.5 pt-3">
            {["dispneia aos esforços", "edema de MMII", "ortopneia"].map((c, i) => (
              <motion.span
                key={c}
                initial={{ backgroundColor: "rgba(255,255,255,0.05)" }}
                animate={{ backgroundColor: "rgba(62,230,195,0.16)" }}
                transition={{ delay: 1.1 + i * 0.25 }}
                className="rounded-full border border-[#3EE6C3]/30 px-2.5 py-1 text-[10px] text-[#3EE6C3]"
              >
                {c}
              </motion.span>
            ))}
          </motion.div>
        </div>
      </div>
      <div className="col-span-2 space-y-2">
        <motion.div {...fadeUp(0.3)} className="text-[10px] uppercase tracking-widest text-white/40">
          Liberação progressiva
        </motion.div>
        {["Anamnese", "Exame físico", "Exames laboratoriais"].map((s, i) => (
          <motion.div
            key={s}
            {...fadeUp(0.5 + i * 0.3)}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-[11px] ${
              i < 2 ? "border-[#3EE6C3]/30 bg-[#3EE6C3]/[0.07] text-white" : "border-white/[0.07] text-white/35"
            }`}
          >
            <CheckCircle2 className={`h-3.5 w-3.5 ${i < 2 ? "text-[#3EE6C3]" : "text-white/20"}`} />
            {s}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ───────── 2. Presença em tempo real ───────── */
export function PresenceScene() {
  const people = [
    { n: "Ana", c: "#3EE6C3", role: "Coordenadora" },
    { n: "Bruno", c: "#FFB86B", role: "Relator" },
    { n: "Carla", c: "#8AB4FF", role: "" },
    { n: "Diego", c: "#FF8FA3", role: "" },
    { n: "Eva", c: "#C6F36B", role: "" },
    { n: "Tutor", c: "#FFFFFF", role: "Professor" },
  ];
  return (
    <div className="flex h-full flex-col justify-center">
      <motion.div {...fadeUp(0)} className="mb-5 text-[10px] uppercase tracking-widest text-white/40">
        Grupo 3 · 6 online agora
      </motion.div>
      <div className="grid grid-cols-3 gap-3">
        {people.map((p, i) => (
          <motion.div
            key={p.n}
            initial={{ opacity: 0, scale: 0.7, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.18, type: "spring", stiffness: 260, damping: 18 }}
            className="relative flex flex-col items-center rounded-xl border border-white/[0.07] bg-[#F5F3EE]/[0.025] px-2 py-4"
          >
            <div className="relative">
              <div className="flex h-11 w-11 items-center justify-center rounded-full font-display text-sm font-bold text-[#050607]" style={{ background: p.c }}>
                {p.n[0]}
              </div>
              <motion.span
                animate={{ scale: [1, 1.6, 1], opacity: [1, 0, 1] }}
                transition={{ repeat: Infinity, duration: 2, delay: i * 0.3 }}
                className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full bg-[#3EE6C3]"
              />
              <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[#0b0d10] bg-[#3EE6C3]" />
            </div>
            <div className="mt-2 text-xs font-medium text-white">{p.n}</div>
            <div className="h-3 text-[9px] text-white/40">{p.role}</div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ───────── 3. Chat ───────── */
export function ChatScene() {
  const msgs = [
    { me: false, t: "Qual seria a principal hipótese?", d: 0.2 },
    { me: true, t: "Insuficiência cardíaca descompensada.", d: 1.1 },
    { me: false, t: "Quais achados sustentam isso?", d: 2.0 },
    { me: true, t: "Ortopneia, edema e dispneia aos esforços.", d: 2.9 },
  ];
  return (
    <div className="flex h-full flex-col gap-2.5">
      {msgs.map((m, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: m.d, duration: 0.4 }}
          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs ${
            m.me ? "ml-auto rounded-br-sm bg-[#3EE6C3] text-[#050607]" : "rounded-bl-sm bg-[#F5F3EE]/10 text-white/85"
          }`}
        >
          {m.t}
        </motion.div>
      ))}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ delay: 3.6, duration: 2, repeat: Infinity, repeatDelay: 0.5 }}
        className="flex w-14 items-center justify-center gap-1 rounded-2xl rounded-bl-sm bg-[#F5F3EE]/10 py-3"
      >
        {[0, 1, 2].map((d) => (
          <motion.span key={d} animate={{ y: [0, -3, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: d * 0.15 }} className="h-1.5 w-1.5 rounded-full bg-[#F5F3EE]/60" />
        ))}
      </motion.div>
    </div>
  );
}

/* ───────── 4. Quadro branco ───────── */
export function WhiteboardScene() {
  const draw = (d: number) => ({
    initial: { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: { delay: d, duration: 0.8, ease: "easeInOut" as const },
  });
  const node = (x: number, y: number, w: number, label: string, d: number, color = "#fff") => (
    <motion.g key={label} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: d, type: "spring", stiffness: 240, damping: 18 }} style={{ transformOrigin: `${x + w / 2}px ${y + 14}px` }}>
      <rect x={x} y={y} width={w} height="28" rx="14" fill="rgba(255,255,255,0.05)" stroke={color} strokeOpacity="0.55" />
      <text x={x + w / 2} y={y + 18} textAnchor="middle" fontSize="10.5" fill={color} fontFamily="Inter, sans-serif">
        {label}
      </text>
    </motion.g>
  );
  return (
    <svg viewBox="0 0 440 260" className="h-full w-full">
      <g stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" fill="none" strokeLinecap="round">
        <motion.path d="M220 130 C 170 110, 130 80, 100 62" {...draw(0.5)} />
        <motion.path d="M220 130 C 270 110, 310 80, 340 62" {...draw(0.8)} />
        <motion.path d="M220 130 C 170 150, 130 180, 100 200" {...draw(1.1)} />
        <motion.path d="M220 130 C 270 150, 310 180, 340 200" {...draw(1.4)} />
      </g>
      <motion.circle cx="220" cy="130" r="38" fill="rgba(62,230,195,0.12)" stroke={ACCENT} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 16 }} style={{ transformOrigin: "220px 130px" }} />
      <motion.text x="220" y="127" textAnchor="middle" fontSize="11" fill={ACCENT} fontFamily="Space Grotesk, sans-serif" fontWeight="600" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
        Insuficiência
      </motion.text>
      <motion.text x="220" y="141" textAnchor="middle" fontSize="11" fill={ACCENT} fontFamily="Space Grotesk, sans-serif" fontWeight="600" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
        cardíaca
      </motion.text>
      {node(40, 48, 110, "Sobrecarga de volume", 1.0)}
      {node(290, 48, 100, "Disfunção sistólica", 1.3)}
      {node(50, 186, 100, "Congestão pulmonar", 1.6, AMBER)}
      {node(290, 186, 100, "Retenção hídrica", 1.9, AMBER)}
      <motion.path d="M60 238 q 20 -14 40 0 t 40 0 t 40 0" stroke={AMBER} strokeWidth="2" fill="none" strokeLinecap="round" {...draw(2.3)} />
    </svg>
  );
}

/* ───────── 5. Cronômetro ───────── */
export function TimerScene() {
  const total = 15 * 60;
  const [left, setLeft] = useState(12 * 60 + 40);
  useEffect(() => {
    const id = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : total)), 1000);
    return () => clearInterval(id);
  }, [total]);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const r = 78;
  const circ = 2 * Math.PI * r;
  return (
    <div className="flex h-full items-center justify-center gap-8">
      <div className="relative h-44 w-44">
        <svg viewBox="0 0 180 180" className="-rotate-90">
          <circle cx="90" cy="90" r={r} stroke="rgba(255,255,255,0.08)" strokeWidth="6" fill="none" />
          <motion.circle
            cx="90"
            cy="90"
            r={r}
            stroke={ACCENT}
            strokeWidth="6"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: circ * (1 - left / total) }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-4xl font-bold tabular-nums text-white">
            {mm}:{ss}
          </span>
          <span className="text-[10px] uppercase tracking-widest text-white/40">Hipóteses</span>
        </div>
      </div>
      <div className="hidden space-y-2 sm:block">
        {["Cenário", "Termos", "Problemas", "Hipóteses"].map((p, i) => (
          <motion.div key={p} {...fadeUp(0.2 + i * 0.15)} className={`flex items-center gap-2 text-xs ${i === 3 ? "text-white" : "text-white/40"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${i < 3 ? "bg-[#3EE6C3]" : "bg-white"}`} />
            {p} <span className="ml-auto pl-6 tabular-nums">{i < 3 ? "concluído" : "em andamento"}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ───────── 6. Avaliação ───────── */
export function EvaluationScene() {
  const rows = [
    { l: "Participação", v: 92 },
    { l: "Raciocínio clínico", v: 85 },
    { l: "Uso das fontes", v: 78 },
    { l: "Colaboração", v: 96 },
  ];
  return (
    <div className="flex h-full flex-col justify-center gap-4">
      <motion.div {...fadeUp(0)} className="text-[10px] uppercase tracking-widest text-white/40">
        Avaliação formativa · Grupo 3
      </motion.div>
      {rows.map((r, i) => (
        <div key={r.l}>
          <div className="mb-1.5 flex justify-between text-xs text-white/80">
            <span>{r.l}</span>
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 + i * 0.2 }} className="tabular-nums text-[#3EE6C3]">
              {r.v}
            </motion.span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[#F5F3EE]/10">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${r.v}%` }}
              transition={{ delay: 0.3 + i * 0.2, duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full"
              style={{ background: `linear-gradient(90deg, ${ACCENT}, ${AMBER})` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export const SCENES = [ScenarioScene, PresenceScene, ChatScene, WhiteboardScene, TimerScene, EvaluationScene];
export const SCENE_PHASE = [0, 1, 2, 3, 3, 4];
