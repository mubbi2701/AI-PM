import type { AppRoute } from "./Navbar";

interface FooterProps {
  onNavigate: (route: AppRoute, hash?: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-slate-800/80 bg-[#0D131F]/60">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div>
          <p className="font-display text-sm font-semibold text-white">
            AutoPilot PM
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Read-Autonomous, Write-Gated delivery intelligence for technical PMs and software agencies.
          </p>
        </div>
        <div className="flex flex-wrap gap-6 text-xs text-slate-400">
          <a
            href="/#sandbox"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/", "sandbox");
            }}
            className="hover:text-white transition-colors"
          >
            Interactive Sandbox
          </a>
          <a
            href="/security"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/security");
            }}
            className="hover:text-white transition-colors"
          >
            Security &amp; Trust Center
          </a>
          <a
            href="/pricing"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/pricing");
            }}
            className="hover:text-white transition-colors"
          >
            Pricing
          </a>
          <a
            href="/dashboard"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/dashboard");
            }}
            className="hover:text-white transition-colors"
          >
            Control Center
          </a>
        </div>
      </div>
    </footer>
  );
}
