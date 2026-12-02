import { useState } from "react";
import { Check } from "lucide-react";
import type { AppRoute } from "./Navbar";

interface PricingCardsProps {
  onNavigate: (route: AppRoute, hash?: string) => void;
}

const TIERS = [
  {
    name: "Starter",
    monthlyPrice: 0,
    annualPrice: 0,
    audience: "For solo PMs & evaluation",
    description:
      "Validate Write-Gated AI workflows on a single project with full audit trail visibility.",
    cta: "Start Free in Sandbox",
    targetRoute: "/dashboard" as AppRoute,
    highlighted: false,
    features: [
      "1 workspace and 1 connected integration",
      "25 Write-Gated agent runs per month",
      "Sprint Risk Radar and Transcript to Stories",
      "Mandatory Human PM Approval Queue",
      "7-day immutable audit log retention",
    ],
  },
  {
    name: "Pro",
    monthlyPrice: 29,
    annualPrice: 24,
    audience: "For scaling product & tech leads",
    description:
      "Full autonomous monitoring across Jira, GitHub, and Slack for high-velocity product teams.",
    cta: "Launch Pro Workspace",
    targetRoute: "/dashboard" as AppRoute,
    highlighted: true,
    features: [
      "3 workspaces with Jira, GitHub, Slack, and Email",
      "500 Write-Gated agent runs per month",
      "All 3 workflows including SOW Scope-Creep Guard",
      "AES-256-GCM encrypted OAuth vault",
      "90-day hash-chained audit log export",
      "Custom Gherkin acceptance criteria templates",
    ],
  },
  {
    name: "Agency",
    monthlyPrice: 79,
    annualPrice: 66,
    audience: "For multi-client software agencies",
    description:
      "Protect billable agency margins across unlimited client SOWs with multi-tenant RLS isolation.",
    cta: "Deploy Agency Tier",
    targetRoute: "/dashboard" as AppRoute,
    highlighted: false,
    features: [
      "Unlimited client workspaces and SOW baselines",
      "Unlimited Write-Gated runs and Change Order drafts",
      "PostgreSQL Row-Level Security (RLS) isolation",
      "Role-based approvers (Owner, PM, Tech Lead)",
      "365-day immutable compliance audit ledger",
      "Priority webhook and custom Jira field mapping",
    ],
  },
];

export function PricingCards({ onNavigate }: PricingCardsProps) {
  const [annual, setAnnual] = useState(false);

  return (
    <div>
      {/* Billing Cycle Segmented Control */}
      <div className="mt-8 flex items-center justify-center">
        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0D131F] p-1">
          <button
            type="button"
            onClick={() => setAnnual(false)}
            className={`min-h-[36px] rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              !annual
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Monthly Billing
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            className={`min-h-[36px] rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              annual
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Annual Billing (Save 17%)
          </button>
        </div>
      </div>

      {/* Pricing Grid */}
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {TIERS.map((tier) => {
          const price = annual ? tier.annualPrice : tier.monthlyPrice;
          return (
            <div
              key={tier.name}
              className={`flex flex-col justify-between rounded-xl border p-7 ${
                tier.highlighted
                  ? "border-emerald-500/60 bg-[#0D131F]"
                  : "border-slate-800 bg-[#0D131F]"
              }`}
            >
              <div>
                <p
                  className={`font-mono text-xs ${
                    tier.highlighted ? "text-emerald-400" : "text-slate-400"
                  }`}
                >
                  {tier.audience}
                </p>
                <h3 className="mt-2 font-display text-xl font-bold text-white">
                  {tier.name}
                </h3>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-bold text-white tabular-nums">
                    ${price}
                  </span>
                  <span className="text-sm text-slate-400">/month</span>
                </div>
                {annual && price > 0 && (
                  <p className="mt-1 font-mono text-xs text-emerald-400 tabular-nums">
                    Billed annually (${price * 12}/yr)
                  </p>
                )}

                <p className="mt-4 text-sm leading-relaxed text-slate-300">
                  {tier.description}
                </p>

                <ul className="mt-6 space-y-3 border-t border-slate-800 pt-6">
                  {tier.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-sm text-slate-200"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onNavigate(tier.targetRoute)}
                className={`mt-8 min-h-[44px] w-full rounded-lg py-2.5 text-center text-sm font-semibold transition-colors duration-150 whitespace-nowrap ${
                  tier.highlighted
                    ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                    : "border border-slate-700 bg-[#070B12] text-white hover:border-slate-500"
                }`}
              >
                {tier.cta}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
