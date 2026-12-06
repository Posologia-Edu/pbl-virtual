import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { BrandingProvider } from "@/contexts/BrandingContext";
import LandingPage from "./pages/LandingPage";
import Pricing from "./pages/Pricing";
import Features from "./pages/Features";
import Onboarding from "./pages/Onboarding";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import AdminPanel from "./pages/AdminPanel";
import PBLSession from "./pages/PBLSession";
import DemoSession from "./pages/DemoSession";
import Rooms from "./pages/Rooms";
import Reports from "./pages/Reports";
import Documentation from "./pages/Documentation";
import PBLGuide from "./pages/PBLGuideDetailed";
import PBLProblemTypes from "./pages/PBLProblemTypes";
import PBLMethodology from "./pages/PBLMethodology";
import PBLToolDetail from "./pages/PBLToolDetail";
import SemesterPlanning from "./pages/SemesterPlanning";
import StudentDashboard from "./pages/StudentDashboard";
import Contact from "./pages/Contact";
import Support from "./pages/Support";
import PublicContact from "./pages/PublicContact";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import Cookies from "./pages/Cookies";
import NotFound from "./pages/NotFound";
import CookieConsentBanner from "./components/CookieConsentBanner";
import FloatingAgent from "./components/FloatingAgent";
import { Bot, Sparkles } from "lucide-react";

const queryClient = new QueryClient();

function ProtectedRoute({ children, requiredRole }: { children: React.ReactNode; requiredRole?: string | string[] }) {
  const { user, loading, roles, isDemoUser } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-background"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>;
  if (!user) return <Navigate to="/auth" replace />;
  // Demo users can only access demo session and pricing
  if (isDemoUser && requiredRole) {
    return <Navigate to="/demo" replace />;
  }
  if (requiredRole) {
    const allowed = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
    if (!allowed.some((r) => roles.includes(r as any))) return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, isDemoUser } = useAuth();
  if (loading) return null;
  if (user && isDemoUser) return <Navigate to="/demo" replace />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function OracleAgentWrapper() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <FloatingAgent
      agentType="oracle"
      title="Oráculo PBL Flow"
      subtitle="Seu guia completo do sistema"
      welcomeMessage="Olá! 👋 Sou o Oráculo do PBL Flow. Posso te ajudar a entender qualquer funcionalidade do sistema e te ensinar a usá-la. O que você precisa fazer?"
      placeholder="Pergunte sobre qualquer funcionalidade..."
      accentColor="bg-gradient-to-br from-primary to-accent"
      icon={<Bot className="h-5 w-5" />}
    />
  );
}

function SalesAgentWrapper() {
  const { user } = useAuth();
  if (user) return null;
  return (
    <FloatingAgent
      agentType="sales"
      title="Consultor PBL Flow"
      subtitle="Conheça a plataforma ideal para PBL"
      welcomeMessage="Olá! 😊 Sou o consultor do PBL Flow. Posso te ajudar a encontrar o plano ideal para sua instituição. Me conta: você já usa metodologias ativas como PBL nas suas aulas?"
      placeholder="Tire suas dúvidas sobre o PBL Flow..."
      accentColor="bg-gradient-to-br from-emerald-500 to-teal-600"
      icon={<Sparkles className="h-5 w-5" />}
    />
  );
}

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} storageKey="pbl-theme">
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <BrandingProvider>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/onboarding" element={<Onboarding />} />
              <Route path="/docs" element={<ProtectedRoute><Documentation /></ProtectedRoute>} />
              <Route path="/como-funciona" element={<PBLGuide />} />
              <Route path="/como-funciona/tipos-de-problema" element={<PBLProblemTypes />} />
              <Route path="/como-funciona/metodologia" element={<PBLMethodology />} />
              <Route path="/como-funciona/ferramentas/:toolSlug" element={<PBLToolDetail />} />
              <Route path="/auth" element={<PublicRoute><Auth /></PublicRoute>} />
              <Route path="/auth/reset-password" element={<ResetPassword />} />
              <Route path="/demo" element={<ProtectedRoute><DemoSession /></ProtectedRoute>} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute requiredRole={["admin", "institution_admin"]}><AdminPanel /></ProtectedRoute>} />
              <Route path="/reports" element={<ProtectedRoute requiredRole={["admin", "professor", "institution_admin"]}><Reports /></ProtectedRoute>} />
              <Route path="/rooms" element={<ProtectedRoute><Rooms /></ProtectedRoute>} />
              <Route path="/session/:roomId" element={<ProtectedRoute><PBLSession /></ProtectedRoute>} />
              <Route path="/semester" element={<ProtectedRoute requiredRole={["admin", "professor", "institution_admin"]}><SemesterPlanning /></ProtectedRoute>} />
              <Route path="/student-dashboard" element={<ProtectedRoute><StudentDashboard /></ProtectedRoute>} />
              <Route path="/contact" element={<ProtectedRoute><Contact /></ProtectedRoute>} />
              <Route path="/support" element={<ProtectedRoute><Support /></ProtectedRoute>} />
              <Route path="/public-contact" element={<PublicContact />} />
              <Route path="/features" element={<Features />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/cookies" element={<Cookies />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            <OracleAgentWrapper />
            <SalesAgentWrapper />
          </BrandingProvider>
        </AuthProvider>
        <CookieConsentBanner />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
  </ThemeProvider>
);

export default App;
