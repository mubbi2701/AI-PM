import {
  CheckCircle2,
  Database,
  FileLock2,
  KeyRound,
  Lock,
  TerminalSquare,
} from "lucide-react";
import type { AppRoute } from "../components/Navbar";

interface SecurityPageProps {
  onNavigate: (route: AppRoute, hash?: string) => void;
}

const CONTROLS = [
  {
    icon: <Lock className="h-5 w-5 text-emerald-400" />,
    title: "01. Read-Autonomous, Write-Gated Execution",
    summary:
      "Autonomous AI workers operate strictly with read-only context access. External write adapters (Jira issue creation, Slack channel posts, Client Change Order emails) are isolated inside the decision endpoint and require a human PM approval transition.",
    spec: "State Machine: pending_approval -> (human click) -> approved -> executed | rejected",
  },
  {
    icon: <KeyRound className="h-5 w-5 text-cyan-400" />,
    title: "02. AES-256-GCM OAuth Token Encryption at Rest",
    summary:
      "All third-party OAuth tokens are encrypted using Node crypto AES-256-GCM with 96-bit random IVs and 128-bit authentication tags before persistence. API responses return masked last-4 fingerprints only.",
    spec: "Envelope Format: v1:<iv_base64>:<authTag_base64>:<ciphertext_base64>",
  },
  {
    icon: <Database className="h-5 w-5 text-indigo-400" />,
    title: "03. Multi-Tenant PostgreSQL Row-Level Security (RLS)",
    summary:
      "Agency workspaces and client SOWs are isolated via Supabase PostgreSQL RLS policies enforced on workspaces, oauth_connections, sow_baselines, agent_proposals, and audit_logs.",
    spec: "Policy Guard: public.is_workspace_member(workspace_id) via auth.uid()",
  },
  {
    icon: <FileLock2 className="h-5 w-5 text-amber-400" />,
    title: "04. Immutable, SHA-256 Hash-Chained Audit Ledger",
    summary:
      "Database BEFORE UPDATE OR DELETE triggers enforce strict append-only audit logging. Every row chains a SHA-256 hash of its payload to the preceding entry's hash for tamper detection.",
    spec: "DB Trigger: prevent_audit_log_mutation() + SHA-256 chain verification",
  },
];

export function SecurityPage({ onNavigate }: SecurityPageProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="font-mono text-xs text-emerald-400">
          Trust &amp; Security Center
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl [text-wrap:balance]">
          Built for Agencies That Cannot Risk Unchecked AI Writes in Production
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-300">
          AutoPilot PM treats every AI output as an untrusted draft until a human Delivery Manager inspects the exact payload and clicks Approve.
        </p>
      </div>

      {/* Architecture Flow Diagram */}
      <div className="mt-10 rounded-xl border border-slate-800 bg-[#0D131F] p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
          <TerminalSquare className="h-4 w-4" />
          Write-Gate Execution Pipeline
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-4">
          {[
            {
              step: "Step 1 · Read",
              title: "Autonomous Ingestion",
              desc: "Reads Jira, GitHub PRs, Slack, and SOWs. Zero write credentials loaded.",
              status: "Read-Only",
            },
            {
              step: "Step 2 · Stage",
              title: "Zod Structured Queue",
              desc: "Validates strict JSON schema and stores as pending_approval.",
              status: "Write-Blocked",
            },
            {
              step: "Step 3 · Gate",
              title: "Human PM Inspection",
              desc: "PM reviews target, diff, and billable dollar impact in Control Center.",
              status: "Human Click Required",
            },
            {
              step: "Step 4 · Dispatch",
              title: "Audited Execution",
              desc: "Decrypts AES-256-GCM token in-memory, executes write, logs SHA-256 hash.",
              status: "Immutable Receipt",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-lg border border-slate-800 bg-[#070B12] p-4"
            >
              <p className="font-mono text-xs text-emerald-400">{item.step}</p>
              <h3 className="mt-1.5 text-sm font-semibold text-white">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                {item.desc}
              </p>
              <p className="mt-3 border-t border-slate-800 pt-2 font-mono text-[11px] text-slate-300">
                {item.status}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Detailed Controls */}
      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        {CONTROLS.map((ctrl) => (
          <div
            key={ctrl.title}
            className="rounded-xl border border-slate-800 bg-[#0D131F] p-6"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#070B12] shrink-0">
                {ctrl.icon}
              </div>
              <h3 className="text-base font-semibold text-white">
                {ctrl.title}
              </h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {ctrl.summary}
            </p>
            <div className="mt-4 border-t border-slate-800 pt-3 font-mono text-xs text-emerald-300">
              {ctrl.spec}
            </div>
          </div>
        ))}
      </div>

      {/* Zero Training Pledge */}
      <div className="mt-10 flex flex-col items-start justify-between gap-6 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-6 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-white">
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
            Zero Customer Data Training Guarantee
          </h3>
          <p className="mt-1.5 text-sm text-slate-300">
            Client transcripts, SOW contracts, and source PR metadata are never used to train foundation models.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("/dashboard")}
          className="min-h-[44px] shrink-0 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-emerald-400 whitespace-nowrap"
        >
          Inspect Live Audit Vault
        </button>
      </div>
    </div>
  );
}
