import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { trackPageView, trackCTAClick } from "@/lib/cookieAnalytics";
import { motion } from "framer-motion";
import {
  GraduationCap, ArrowLeft, ArrowRight, BookOpen, Users, MessageSquare,
  PenTool, Timer, ClipboardCheck, Brain, FileText, Target, BarChart3,
  Shield, Award, Globe,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Footer from "@/components/Footer";

const rise = { hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0, transition: { duration: 0.6 } } };
const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.1 } } };

const features = [
  {
    icon: BookOpen,
    title: "Cenários Clínicos Interativos",
    desc: "Crie e gerencie cenários PBL com suporte a múltiplos problemas por sala. Os alunos acessam o cenário em tempo real e seguem os 7 passos do método tutorial.",
  },
  {
    icon: Brain,
    title: "Co-tutor com Inteligência Artificial",
    desc: "IA integrada que gera sugestões pedagógicas, identifica lacunas no conhecimento e auxilia o tutor durante a sessão — tudo em tempo real.",
  },
  {
    icon: Users,
    title: "Gestão de Grupos e Participantes",
    desc: "Organize turmas, crie grupos, defina coordenadores e relatores. Controle presença e participação de cada aluno em todas as sessões.",
  },
  {
    icon: ClipboardCheck,
    title: "Avaliação Docente e por Pares",
    desc: "Avaliação estruturada com critérios personalizáveis. Professores avaliam alunos e os próprios alunos se avaliam mutuamente com autoavaliação.",
  },
  {
    icon: MessageSquare,
    title: "Chat em Tempo Real",
    desc: "Comunicação instantânea entre todos os participantes da sessão. Mensagens organizadas por sessão para consulta posterior.",
  },
  {
    icon: PenTool,
    title: "Quadro Branco Colaborativo",
    desc: "Espaço digital para anotações coletivas nos 7 passos do tutorial. Cada etapa mantém seus registros separados para organização.",
  },
  {
    icon: Timer,
    title: "Cronômetro Sincronizado",
    desc: "Controle de tempo em tempo real compartilhado entre todos os participantes. O professor define e inicia o timer que todos veem simultaneamente.",
  },
  {
    icon: FileText,
    title: "Geração de Cenários com IA",
    desc: "Crie cenários clínicos automaticamente usando inteligência artificial. Defina o tema e a IA gera um cenário completo com glossário e questões norteadoras.",
  },
  {
    icon: Target,
    title: "Banco de Objetivos de Aprendizagem",
    desc: "Gerencie objetivos de aprendizagem por módulo. Vincule objetivos às sessões e acompanhe quais foram cobertos ao longo do curso.",
  },
  {
    icon: BarChart3,
    title: "Relatórios e Analytics",
    desc: "Relatórios detalhados de desempenho individual e coletivo. Visualize notas, participação, badges e evolução ao longo do tempo.",
  },
  {
    icon: Award,
    title: "Badges e Gamificação",
    desc: "Sistema de conquistas que reconhece participação, liderança e desempenho acadêmico. Badges automáticos computados ao final de cada sessão.",
  },
  {
    icon: Shield,
    title: "Administração e White-Label",
    desc: "Painel administrativo completo com gestão de instituições, cursos, módulos e usuários. Personalização de marca com logo e cores da instituição.",
  },
];

export default function Features() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => { trackPageView("/features"); }, []);

  return (
    <div className="relative min-h-screen bg-background text-foreground overflow-x-hidden selection:bg-primary/30">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] overflow-hidden">
        <div className="bg-grid absolute inset-0 opacity-60" />
        <div className="absolute left-1/2 top-0 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
      </div>

      {/* Nav */}
      <motion.nav initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="fixed top-4 inset-x-0 z-50 flex justify-center px-4">
        <div className="flex items-center gap-2 surface-glass rounded-full border border-border/70 shadow-elevated px-3 py-2 max-w-3xl w-full">
          <button onClick={() => navigate("/")} className="flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 hover:bg-primary/15 transition-colors">
            <ArrowLeft className="h-4 w-4 text-primary" />
            <div className="h-8 w-8 rounded-xl bg-primary shadow-glow flex items-center justify-center">
              <GraduationCap className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-display font-bold text-sm text-foreground">{t("app.name")}</span>
          </button>
          <div className="flex-1 text-center">
            <span className="text-sm font-semibold text-muted-foreground">Funcionalidades</span>
          </div>
          <Button size="sm" onClick={() => navigate("/?auth=open")} className="rounded-full px-5 font-semibold">
            Criar Conta
          </Button>
        </div>
      </motion.nav>

      {/* Header */}
      <section className="pt-28 pb-12 px-6">
        <motion.div initial="hidden" animate="visible" variants={stagger} className="max-w-3xl mx-auto text-center">
          <motion.span variants={rise} className="inline-block rounded-full border border-primary/30 bg-primary/10 text-primary px-4 py-1.5 text-xs font-semibold uppercase tracking-wider mb-5">
            Tudo que você precisa
          </motion.span>
          <motion.h1 variants={rise} className="font-display text-4xl sm:text-5xl font-bold tracking-tight mb-5">
            Funcionalidades que transformam{" "}
            <span className="text-gradient">
              o ensino PBL
            </span>
          </motion.h1>
          <motion.p variants={rise} className="text-muted-foreground text-lg max-w-xl mx-auto">
            Conheça cada ferramenta da plataforma e descubra como o PBL Virtual pode elevar a qualidade das suas sessões tutoriais.
          </motion.p>
        </motion.div>
      </section>

      {/* Features grid */}
      <section className="pb-20 px-6">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.05 }} variants={stagger} className="mx-auto max-w-6xl grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <motion.div key={f.title} variants={rise} className="card-premium group p-7">
                <div className={`mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl border border-primary/25 bg-primary/15 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-xl font-semibold mb-2">{f.title}</h3>
                <p className="text-muted-foreground leading-relaxed text-[0.92rem]">{f.desc}</p>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      {/* CTA */}
      <section className="pb-20 px-6">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }} variants={stagger} className="mx-auto max-w-3xl text-center">
          <motion.div variants={rise} className="rounded-[2rem] border border-primary/30 bg-card shadow-elevated p-12 sm:p-16">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mb-5">
              Pronto para começar?
            </h2>
            <p className="text-muted-foreground text-lg mb-8 max-w-xl mx-auto">
              Crie sua conta gratuitamente e experimente todas as funcionalidades do PBL Virtual.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="lg" onClick={() => navigate("/?auth=open")} className="rounded-full px-10 h-14 text-base font-semibold shadow-glow">
                Criar Conta Grátis
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => navigate("/pricing")} className="rounded-full px-8 h-14 text-base font-semibold surface-glass">
                Ver Planos
              </Button>
            </div>
          </motion.div>
        </motion.div>
      </section>

      <Footer />
    </div>
  );
}
