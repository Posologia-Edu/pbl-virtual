import { useLocation } from "react-router-dom";
import { useEffect } from "react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-6">
      <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0 opacity-60" />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/3 h-80 w-80 -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
      <main className="relative animate-fade-up text-center">
        <p className="font-display text-8xl font-bold tracking-tight text-gradient sm:text-9xl">404</p>
        <h1 className="font-display mt-2 mb-2 text-2xl font-semibold text-foreground">Oops! Page not found</h1>
        <p className="mb-8 text-muted-foreground">The page you are looking for does not exist.</p>
        <a
          href="/"
          className="inline-flex h-11 items-center rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-glow transition-all hover:bg-primary/90 hover:scale-[1.02]"
        >
          Return to Home
        </a>
      </main>
    </div>
  );
};

export default NotFound;
