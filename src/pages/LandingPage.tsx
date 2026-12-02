import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  KeyRound,
  Lock,
} from "lucide-react";
import { SandboxWidget } from "../components/SandboxWidget";
import type { AppRoute } from "../components/Navbar";

interface LandingPageProps {
  onNavigate: (route: AppRoute, hash?: string) => void;
}

const HERO_IMAGE_PATH =
  "/src/assets/images/hero_delivery_control_1796225359970.jpg";

export function LandingPage({ onNavigate }: LandingPageProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="bg-grid-subtle">
      {/* Hero Section: Balanced 2-column split with single focal CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="font-mono text-xs font-medium text-emerald-400">
              Read-Autonomous · Write-Gated Security Architecture
            </p>

            <h1
              className="mt-4 font-display font-bold tracking-tight text-white [text-wrap:balance]"
              style={{ fontSize: "clamp(2.25rem, 4vw, 3.5rem)", lineHeight: 1.08 }}
            >
              Your Autonomous AI Delivery Manager. Zero Unapproved Writes.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
              AutoPilot PM monitors Jira, GitHub, Slack, and meeting transcripts around the clock to catch stalled sprints, convert calls into structured Jira stories, and stop SOW scope creep—while locking every external write behind a human PM approval click.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <a
                href="#sandbox"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-emerald-400 whitespace-nowrap"
              >
                Launch Live Sandbox
                <ArrowRight className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => onNavigate("/security")}
                className="text-sm font-medium text-slate-300 underline-offset-4 hover:text-white hover:underline whitespace-nowrap"
              >
                Inspect Security Architecture
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] overflow-hidden rounded-xl border border-slate-800 bg-[#0D131F]">
              {!imgError ? (
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Software engineering delivery workstation displaying code and system monitors at dusk"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[280px] flex-col items-center justify-center bg-gradient-to-br from-[#0D131F] to-[#070B12] p-8 text-center">
                  <Lock className="h-10 w-10 text-emerald-400" />
                  <p className="mt-3 text-sm font-medium text-slate-200">
                    Write-Gated Delivery Control Plane
                  </p>
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B12]/90 via-[#070B12]/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 px-5 py-4 text-xs text-slate-200">
                <span>Read-only AI telemetry analysis</span>
                <span className="font-mono text-emerald-300 tabular-nums">
                  100% Human-Gated Writes
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 01-03 Core Workflows (Editorial numbered list, hairline dividers) */}
        <div className="mt-16 grid grid-cols-1 gap-8 border-t border-slate-800 pt-10 md:grid-cols-3">
          <div>
            <p className="font-mono text-xs text-cyan-400">
              01 · Jira, GitHub &amp; Slack
            </p>
            <h3 className="mt-2 text-lg font-semibold text-white">
              Sprint Risk &amp; Blocker Radar
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Flags pull requests waiting over 48 hours, PTO reviewer deadlocks, and silent Slack blockers. Stages targeted nudges for 1-click PM sign-off.
            </p>
          </div>

          <div>
            <p className="font-mono text-xs text-indigo-400">
              02 · Zoom / Meet Transcripts
            </p>
            <h3 className="mt-2 text-lg font-semibold text-white">
              Transcript to Structured Stories
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Converts client and engineering call transcripts into scoped Jira stories complete with Gherkin acceptance criteria and scaling guardrails.
            </p>
          </div>

          <div>
            <p className="font-mono text-xs text-amber-400">
              03 · Contracted SOW Baselines
            </p>
            <h3 className="mt-2 text-lg font-semibold text-white">
              SOW Scope-Creep Guard
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Checks incoming client requests against signed SOW exclusions, quarantines unbudgeted tasks, and drafts billable Change Orders with hour math.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive No-Login Agent Sandbox */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <SandboxWidget />
      </section>

      {/* Enterprise Security Proof Strip */}
      <section className="border-t border-slate-800/80 bg-[#0D131F]/50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="flex items-start gap-3.5">
              <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <h4 className="text-sm font-semibold text-white">
                  AES-256-GCM Encrypted Token Vault
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Every Jira, GitHub, and Slack OAuth token is encrypted at rest with authenticated GCM envelopes and never returned in plaintext.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <Database className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" />
              <div>
                <h4 className="text-sm font-semibold text-white">
                  Multi-Tenant PostgreSQL RLS
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Strict Row-Level Security policies isolate every agency workspace and client SOW baseline at the database engine layer.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" />
              <div>
                <h4 className="text-sm font-semibold text-white">
                  Immutable Hash-Chained Audit Log
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Database append-only triggers and SHA-256 hash chaining prove exactly which human PM approved every external write.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
