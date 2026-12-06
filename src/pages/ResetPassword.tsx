import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { GraduationCap, Lock, CheckCircle, Building2, ArrowRight, Loader2, CheckCircle2 } from "lucide-react";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState<"password" | "institution" | "done">("password");
  const [institutionName, setInstitutionName] = useState("");

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === "PASSWORD_RECOVERY") {
          setReady(true);
        }
      }
    );
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast({ title: "Erro", description: "A senha deve ter pelo menos 6 caracteres.", variant: "destructive" });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: "Erro", description: "As senhas não coincidem.", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password, nonce: undefined });
    if (error) {
      const msg = error.message?.toLowerCase().includes("same")
        ? "Esta senha já foi utilizada recentemente. Escolha uma senha diferente."
        : "Não foi possível atualizar a senha. Tente novamente.";
      toast({ title: "Erro", description: msg, variant: "destructive" });
      setLoading(false);
      return;
    }
    toast({ title: "Senha atualizada", description: "Sua senha foi alterada com sucesso." });

    // Check if user is an invited admin without institution
    try {
      const { data } = await supabase.functions.invoke("setup-institution", {
        body: { action: "check-invited-status" },
      });
      if (data?.needsInstitution) {
        setStep("institution");
        setLoading(false);
        return;
      }
    } catch {
      // Not an invited admin, proceed normally
    }

    setLoading(false);
    navigate("/auth");
  };

  const handleCreateInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!institutionName.trim()) {
      toast({ title: "Erro", description: "Informe o nome da instituição.", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("setup-institution", {
        body: { action: "setup-invited", institutionName: institutionName.trim() },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setStep("done");
      setTimeout(() => navigate("/admin"), 3000);
    } catch (err: any) {
      toast({ title: "Erro", description: err.message || "Falha ao criar instituição.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const glow = (
    <>
      <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0 opacity-50" />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/4 h-80 w-80 -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
    </>
  );

  if (!ready) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4">
        {glow}
        <div className="relative w-full max-w-md text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary shadow-glow">
            <GraduationCap className="h-7 w-7 text-primary-foreground" />
          </div>
          <h1 className="font-display text-xl font-bold text-foreground mb-2">Verificando link...</h1>
          <p className="text-sm text-muted-foreground">
            Se o link expirou,{" "}
            <button onClick={() => navigate("/auth")} className="rounded text-primary underline">
              solicite um novo
            </button>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4">
      {glow}
      <div className="relative w-full max-w-md animate-fade-in">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary shadow-glow">
            <GraduationCap className="h-7 w-7 text-primary-foreground" />
          </div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            {step === "password" && "Nova Senha"}
            {step === "institution" && "Configure sua Instituição"}
            {step === "done" && "Tudo pronto!"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {step === "password" && "Defina sua nova senha de acesso"}
            {step === "institution" && "Dê um nome à sua instituição para começar"}
            {step === "done" && "Sua instituição foi criada com sucesso"}
          </p>
        </div>

        <div className="card-premium surface-glass p-6 shadow-elevated hover:translate-y-0">
          {step === "password" && (
            <form onSubmit={handleReset} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">Nova Senha</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="new-password"
                    type="password"
                    placeholder="Mínimo 6 caracteres"
                    className="pl-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    aria-invalid={password.length > 0 && password.length < 6}
                  />
                </div>
                {password.length > 0 && password.length < 6 && (
                  <p className="text-xs text-destructive" role="status">A senha deve ter pelo menos 6 caracteres.</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirmar Senha</Label>
                <div className="relative">
                  <CheckCircle className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="confirm-password"
                    type="password"
                    placeholder="Repita a senha"
                    className="pl-10"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    aria-invalid={confirmPassword.length > 0 && confirmPassword !== password}
                  />
                </div>
                {confirmPassword.length > 0 && confirmPassword !== password && (
                  <p className="text-xs text-destructive" role="status">As senhas não coincidem.</p>
                )}
                {confirmPassword.length > 0 && confirmPassword === password && password.length >= 6 && (
                  <p className="text-xs text-success" role="status">As senhas coincidem.</p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Carregando" /> : "Salvar Nova Senha"}
              </Button>
            </form>
          )}

          {step === "institution" && (
            <form onSubmit={handleCreateInstitution} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="institutionName">Nome da instituição</Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="institutionName"
                    placeholder="Ex: Universidade Federal de..."
                    className="pl-10"
                    value={institutionName}
                    onChange={(e) => setInstitutionName(e.target.value)}
                    required
                    maxLength={200}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Você será o administrador desta instituição e poderá gerenciar cursos, turmas, professores e alunos.
              </p>
              <Button type="submit" className="w-full h-12 rounded-xl font-semibold" disabled={loading}>
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-label="Carregando" />
                ) : (
                  <>Criar instituição <ArrowRight className="ml-2 h-4 w-4" /></>
                )}
              </Button>
            </form>
          )}

          {step === "done" && (
            <div className="text-center py-6 space-y-4">
              <CheckCircle2 className="h-16 w-16 text-success mx-auto" />
              <div>
                <h2 className="font-display text-lg font-bold">Instituição criada!</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Você será redirecionado para o painel de administração em instantes...
                </p>
              </div>
              <Button onClick={() => navigate("/admin")} variant="outline" className="rounded-xl">
                Ir para o painel agora
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
