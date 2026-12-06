import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { trackPageView, trackPlanView } from "@/lib/cookieAnalytics";
import { Check, ArrowRight, GraduationCap, Sparkles, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import Footer from "@/components/Footer";

const TIERS = {
  starter: {
    price_id: "price_1T3yHIHRnDD6dn6iLSvmwfFh",
    product_id: "prod_U22MNDlQOLbcmr",
    price: "R$ 49",
    icon: GraduationCap,
    color: "from-mint/80 to-primary/70",
    features: [
      "Até 30 alunos",
      "3 salas simultâneas",
      "AI Co-tutor básico (50 interações/mês)",
      "Chat e whiteboard",
      "Cenários pré-definidos",
      "Suporte por email",
    ],
  },
  professional: {
    price_id: "price_1T3yHbHRnDD6dn6iklmghD9E",
    product_id: "prod_U22Mmhx6hjqTAQ",
    price: "R$ 149",
    icon: Sparkles,
    color: "from-primary to-primary/60",
    popular: true,
    features: [
      "Até 150 alunos",
      "Salas ilimitadas",
      "AI Co-tutor avançado (500 interações/mês)",
      "Geração de cenários com IA",
      "Relatórios completos",
      "Avaliação por pares",
      "Badges e gamificação",
      "Suporte prioritário",
    ],
  },
  enterprise: {
    price_id: "price_1T3yHuHRnDD6dn6iqPedb6Cp",
    product_id: "prod_U22M2hz40qmRsN",
    price: "R$ 399",
    icon: Building2,
    color: "from-primary/80 to-mint/60",
    features: [
      "Alunos ilimitados",
      "Salas ilimitadas",
      "AI Co-tutor ilimitado",
      "White-label completo",
      "Branding personalizado",
      "Gerente de conta dedicado",
      "SLA 99.9%",
    ],
  },
};

const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.15 } } };
const rise = { hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0, transition: { duration: 0.6 } } };

export default function Pricing() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [loading, setLoading] = useState<string | null>(null);

  useEffect(() => { trackPageView("/pricing"); }, []);
  const handleSubscribe = async (priceId: string, tierKey: string) => {
    setLoading(tierKey);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { priceId },
      });
      if (error) throw error;
      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch (err: any) {
      toast.error(err.message || "Erro ao criar checkout");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="relative min-h-screen bg-background text-foreground overflow-x-hidden selection:bg-primary/30">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] overflow-hidden">
        <div className="bg-grid absolute inset-0 opacity-60" />
        <div className="absolute left-1/2 top-0 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
      </div>

      {/* Nav */}
      <nav className="fixed top-4 inset-x-0 z-50 flex justify-center px-4">
        <div className="flex items-center gap-2 surface-glass rounded-full border border-border/70 shadow-elevated px-4 py-2">
          <button onClick={() => navigate("/")} aria-label="Voltar ao início" className="flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 hover:bg-primary/15 transition-colors">
            <div className="h-8 w-8 rounded-xl bg-primary shadow-glow flex items-center justify-center">
              <GraduationCap className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-display font-bold text-sm text-foreground">{t("app.name")}</span>
          </button>
          <span className="text-sm font-medium text-muted-foreground px-3">Planos</span>
        </div>
      </nav>

      {/* Header */}
      <section className="pt-32 pb-16 px-6 text-center">
        <motion.div initial="hidden" animate="visible" variants={stagger} className="max-w-3xl mx-auto">
          <motion.span variants={rise} className="inline-block rounded-full border border-primary/30 bg-primary/10 text-primary px-4 py-1.5 text-xs font-semibold uppercase tracking-wider mb-5">
            Planos & Preços
          </motion.span>
          <motion.h1 variants={rise} className="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-6">
            Escolha o plano ideal
            <br />
            <span className="text-gradient">
              para sua instituição
            </span>
          </motion.h1>
          <motion.p variants={rise} className="text-lg text-muted-foreground max-w-xl mx-auto">
            Comece gratuitamente e escale conforme sua necessidade. Todos os planos incluem 14 dias de teste grátis.
          </motion.p>
        </motion.div>
      </section>

      {/* Pricing Cards */}
      <section className="pb-28 px-6">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={stagger}
          className="mx-auto max-w-6xl grid md:grid-cols-3 gap-6"
        >
          {(Object.entries(TIERS) as [string, typeof TIERS.starter & { popular?: boolean }][]).map(
            ([key, tier]) => {
              const Icon = tier.icon;
              const isPopular = tier.popular;
              return (
                <motion.div
                  key={key}
                  variants={rise}
                  className={`relative rounded-3xl border bg-card p-8 flex flex-col transition-all duration-300 hover:-translate-y-1 ${
                    isPopular
                      ? "border-primary/60 shadow-glow md:scale-[1.03]"
                      : "border-border/70 shadow-soft hover:border-primary/40 hover:shadow-elevated"
                  }`}
                >
                  {isPopular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <span className="rounded-full bg-primary text-primary-foreground px-5 py-1.5 text-xs font-bold shadow-lg">
                        Mais popular
                      </span>
                    </div>
                  )}

                  <div className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${tier.color} mb-5`}>
                    <Icon className="h-6 w-6 text-primary-foreground" />
                  </div>

                  <h2 className="font-display text-xl font-semibold capitalize mb-1">{key}</h2>

                  <div className="flex items-baseline gap-1 mb-6">
                    <span className="font-display text-4xl font-bold">{tier.price}</span>
                    <span className="text-muted-foreground text-sm">/mês</span>
                  </div>

                  <ul className="space-y-3 mb-8 flex-1">
                    {tier.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                        <Check className="h-4 w-4 text-mint mt-0.5 shrink-0" aria-hidden="true" />
                        {f}
                      </li>
                    ))}
                  </ul>

                  <Button
                    size="lg"
                    onClick={() => handleSubscribe(tier.price_id, key)}
                    disabled={loading === key}
                    className={`rounded-full w-full h-12 font-semibold transition-all ${
                      isPopular
                        ? "shadow-glow"
                        : ""
                    }`}
                    variant={isPopular ? "default" : "secondary"}
                  >
                    {loading === key ? (
                      <div role="status" aria-label="Carregando" className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    ) : (
                      <>
                        Assinar {key}
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </>
                    )}
                  </Button>
                </motion.div>
              );
            }
          )}
        </motion.div>
      </section>

      <Footer />
    </div>
  );
}
