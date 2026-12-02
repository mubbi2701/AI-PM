import { PricingCards } from "../components/PricingCards";
import type { AppRoute } from "../components/Navbar";

interface PricingPageProps {
  onNavigate: (route: AppRoute, hash?: string) => void;
}

export function PricingPage({ onNavigate }: PricingPageProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-xs text-emerald-400">
          Commercial Pricing
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl [text-wrap:balance]">
          One Saved Change Order Pays for a Decade of AutoPilot PM
        </h1>
        <p className="mt-4 text-base text-slate-300">
          Start free with full Write-Gate protection. Upgrade when your agency scales across multiple client SOWs.
        </p>
      </div>

      <PricingCards onNavigate={onNavigate} />
    </div>
  );
}
