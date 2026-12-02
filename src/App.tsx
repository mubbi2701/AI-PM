import { useEffect, useState } from "react";
import { Footer } from "./components/Footer";
import { Navbar, type AppRoute } from "./components/Navbar";
import { DashboardPage } from "./pages/DashboardPage";
import { LandingPage } from "./pages/LandingPage";
import { PricingPage } from "./pages/PricingPage";
import { SecurityPage } from "./pages/SecurityPage";

function parseRoute(pathname: string): AppRoute {
  if (pathname.startsWith("/security")) return "/security";
  if (pathname.startsWith("/pricing")) return "/pricing";
  if (pathname.startsWith("/dashboard")) return "/dashboard";
  return "/";
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(window.location.pathname)
  );

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function handleNavigate(nextRoute: AppRoute, hash?: string) {
    const targetUrl = hash ? `${nextRoute}#${hash}` : nextRoute;
    if (window.location.pathname + window.location.hash !== targetUrl) {
      window.history.pushState({}, "", targetUrl);
    }
    setRoute(nextRoute);

    if (hash) {
      requestAnimationFrame(() => {
        const el = document.getElementById(hash);
        if (el) {
          el.scrollIntoView({ behavior: "smooth" });
        }
      });
    } else {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#070B12] text-slate-200">
      <Navbar currentRoute={route} onNavigate={handleNavigate} />
      <main className="flex-1">
        {route === "/" && <LandingPage onNavigate={handleNavigate} />}
        {route === "/security" && <SecurityPage onNavigate={handleNavigate} />}
        {route === "/pricing" && <PricingPage onNavigate={handleNavigate} />}
        {route === "/dashboard" && <DashboardPage />}
      </main>
      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
