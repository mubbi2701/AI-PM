import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  Play,
  Radar,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { WORKFLOW_PRESETS } from "../lib/agent/samples";
import type {
  AgentAnalysisOutput,
  ProposedAction,
  WorkflowType,
} from "../lib/agent/schemas";
import type { ExecutionReceipt } from "../lib/connectors/executor";
import type { AuditLogRecord } from "../lib/security/audit";

interface SandboxProposalItem {
  id: string;
  action: ProposedAction;
  status: "pending_approval" | "executed" | "rejected";
  receipt: ExecutionReceipt | null;
}

const TAB_ICONS: Record<WorkflowType, ReactNode> = {
  sprint_radar: <Radar className="h-4 w-4 text-cyan-400 shrink-0" />,
  meeting_to_stories: <FileText className="h-4 w-4 text-indigo-400 shrink-0" />,
  scope_guard: <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />,
};

export function SandboxWidget() {
  const [activeWorkflow, setActiveWorkflow] =
    useState<WorkflowType>("scope_guard");
  const [inputText, setInputText] = useState<string>(
    WORKFLOW_PRESETS.scope_guard.defaultInput
  );
  const [sowBaseline, setSowBaseline] = useState<string>(
    WORKFLOW_PRESETS.scope_guard.defaultSowBaseline ?? ""
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [engineLabel, setEngineLabel] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AgentAnalysisOutput | null>(null);
  const [proposals, setProposals] = useState<SandboxProposalItem[]>([]);
  const [sandboxAudit, setSandboxAudit] = useState<AuditLogRecord[]>([]);
  const [decidingId, setDecidingId] = useState<string | null>(null);

  const preset = WORKFLOW_PRESETS[activeWorkflow];

  function handleTabChange(workflow: WorkflowType) {
    setActiveWorkflow(workflow);
    setInputText(WORKFLOW_PRESETS[workflow].defaultInput);
    setSowBaseline(WORKFLOW_PRESETS[workflow].defaultSowBaseline ?? "");
    setAnalysis(null);
    setProposals([]);
    setError(null);
  }

  async function runAnalysis() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflow: activeWorkflow,
          inputText,
          sowBaseline:
            activeWorkflow === "scope_guard" ? sowBaseline : undefined,
          mode: "sandbox",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Analysis failed.");
      }
      setAnalysis(data.analysis);
      setEngineLabel(`${data.engine} · ${data.model}`);
      setProposals(
        data.queuedProposals.map(
          (p: { id: string; action: ProposedAction }) => ({
            id: p.id,
            action: p.action,
            status: "pending_approval",
            receipt: null,
          })
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run analysis.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDecision(
    item: SandboxProposalItem,
    decision: "approved" | "rejected"
  ) {
    setDecidingId(item.id);
    setError(null);
    try {
      const res = await fetch("/api/actions/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proposalId: item.id,
          decision,
          reason:
            decision === "approved"
              ? "Approved in Live Interactive Sandbox"
              : "Rejected in Live Interactive Sandbox",
          sandboxAction: item.action,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Decision failed.");
      }

      setProposals((prev) =>
        prev.map((p) =>
          p.id === item.id
            ? {
                ...p,
                status: data.status,
                receipt: data.executionReceipt ?? null,
              }
            : p
        )
      );

      if (data.auditEntry) {
        setSandboxAudit((prev) => [data.auditEntry, ...prev]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to process decision."
      );
    } finally {
      setDecidingId(null);
    }
  }

  return (
    <div
      id="sandbox"
      className="rounded-xl border border-slate-800 bg-[#0D131F]"
    >
      {/* Sandbox Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-slate-800 px-6 py-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Live Interactive Agent Sandbox
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            No login required · Test Read-Autonomous analysis and approve or reject actions at the Write-Gate.
          </p>
        </div>
        <span className="font-mono text-xs text-emerald-400 tabular-nums whitespace-nowrap shrink-0">
          0 Unapproved External Writes
        </span>
      </div>

      {/* Scenario Selector Tabs */}
      <div className="grid grid-cols-1 gap-2 border-b border-slate-800 bg-[#111927]/70 p-4 sm:grid-cols-3">
        {(Object.keys(WORKFLOW_PRESETS) as WorkflowType[]).map((key) => {
          const item = WORKFLOW_PRESETS[key];
          const isSelected = activeWorkflow === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleTabChange(key)}
              className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                isSelected
                  ? "border-emerald-500/60 bg-emerald-500/10"
                  : "border-slate-800 bg-[#070B12]/70 hover:border-slate-700"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold text-white whitespace-nowrap shrink-0">
                  {TAB_ICONS[key]}
                  {item.shortTitle}
                </span>
                <span className="font-mono text-[11px] text-slate-400 truncate">
                  {item.badge}
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">
                {item.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Input Context */}
        <div className="border-b border-slate-800 p-6 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-sm font-semibold text-white">
              1. Raw Telemetry &amp; Context
            </h3>
            <button
              type="button"
              onClick={() => handleTabChange(activeWorkflow)}
              className="text-xs font-medium text-cyan-400 hover:underline whitespace-nowrap shrink-0"
            >
              Reset Sample
            </button>
          </div>
          <p className="mt-1 font-mono text-xs text-slate-400">
            Source: {preset.badge}
          </p>

          {activeWorkflow === "scope_guard" && (
            <div className="mt-4">
              <label
                htmlFor="sow-baseline-input"
                className="mb-1.5 block text-xs font-medium text-amber-300"
              >
                Contracted SOW Baseline Clauses
              </label>
              <textarea
                id="sow-baseline-input"
                rows={5}
                value={sowBaseline}
                onChange={(e) => setSowBaseline(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070B12] p-3 font-mono text-xs leading-relaxed text-slate-200 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          <div className="mt-4">
            <label
              htmlFor="sandbox-stream-input"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Live Data Stream (Editable)
            </label>
            <textarea
              id="sandbox-stream-input"
              rows={activeWorkflow === "scope_guard" ? 7 : 12}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070B12] p-3 font-mono text-xs leading-relaxed text-slate-200 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={runAnalysis}
            className="mt-5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-emerald-400 disabled:opacity-60 whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Running Read Analysis...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Run Read Analysis
              </>
            )}
          </button>

          {error && (
            <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}
        </div>

        {/* Right: Structured Findings + Write-Gated Queue */}
        <div className="p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">
              2. Read Output &amp; Human Write-Gate
            </h3>
            {engineLabel && (
              <span className="font-mono text-xs text-cyan-300">
                {engineLabel}
              </span>
            )}
          </div>

          {!analysis ? (
            <div className="mt-5 flex min-h-[360px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-[#070B12]/50 p-8 text-center">
              <ShieldCheck className="h-10 w-10 text-emerald-400/70" />
              <p className="mt-3 text-sm font-semibold text-white">
                Ready to inspect {preset.label}
              </p>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
                Click &ldquo;Run Read Analysis&rdquo; on the left. AutoPilot PM extracts structured findings and holds every external write behind a mandatory Human PM approval step.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-6">
              {/* Executive Summary & Findings (clean divider layout, no cards-within-cards) */}
              <div className="border-b border-slate-800 pb-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-cyan-400">
                    Autonomous Read Summary
                  </span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    Sprint Health: {analysis.healthScore}/100
                  </span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                  {analysis.executiveSummary}
                </p>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {analysis.detectedFindings.map((finding, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-800 bg-[#070B12] p-3.5"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{finding.category}</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                        {finding.evidence}
                      </p>
                      <p className="mt-2 font-mono text-[11px] text-slate-400">
                        Impact: {finding.impact}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Proposed Write-Gated Actions */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-amber-300">
                    Proposed External Writes (Blocked Until Human Approval)
                  </h4>
                </div>

                {proposals.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-lg border p-4 transition-colors duration-150 ${
                      item.status === "executed"
                        ? "border-emerald-500/50 bg-emerald-500/5"
                        : item.status === "rejected"
                        ? "border-rose-500/40 bg-rose-500/5 opacity-80"
                        : "border-amber-500/40 bg-[#070B12]"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400">
                          <span className="text-cyan-300">
                            {item.action.targetSystem}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.action.actionType}</span>
                          {item.action.billableImpactUsd > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-emerald-300 tabular-nums">
                                +${item.action.billableImpactUsd.toLocaleString()} Billable
                              </span>
                            </>
                          )}
                        </div>
                        <h5 className="mt-1.5 text-sm font-semibold text-white">
                          {item.action.title}
                        </h5>
                      </div>

                      <span
                        className={`font-mono text-[11px] font-medium whitespace-nowrap ${
                          item.status === "pending_approval"
                            ? "text-amber-300"
                            : item.status === "executed"
                            ? "text-emerald-300"
                            : "text-rose-300"
                        }`}
                      >
                        {item.status === "pending_approval"
                          ? "Blocked · Pending Approval"
                          : item.status === "executed"
                          ? "Approved & Executed"
                          : "Rejected · No Write"}
                      </span>
                    </div>

                    <div className="mt-3 rounded-lg border border-slate-800 bg-[#0D131F] p-3 font-mono text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
                      <div className="mb-1.5 text-[11px] text-slate-400">
                        Target: {item.action.targetIdentifier} —{" "}
                        {item.action.payloadTitle}
                      </div>
                      {item.action.payloadBody}
                    </div>

                    {item.action.acceptanceCriteria.length > 0 && (
                      <ul className="mt-3 space-y-1 text-xs text-slate-400">
                        {item.action.acceptanceCriteria.map((ac, i) => (
                          <li key={i}>
                            <span className="mr-1.5 text-emerald-400">✓</span>
                            {ac}
                          </li>
                        ))}
                      </ul>
                    )}

                    {item.status === "pending_approval" ? (
                      <div className="mt-4 flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          disabled={decidingId === item.id}
                          onClick={() => handleDecision(item, "approved")}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors duration-150 hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve &amp; Execute
                        </button>
                        <button
                          type="button"
                          disabled={decidingId === item.id}
                          onClick={() => handleDecision(item, "rejected")}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 transition-colors duration-150 hover:bg-rose-500/20 disabled:opacity-50 whitespace-nowrap"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject Action
                        </button>
                      </div>
                    ) : (
                      item.receipt && (
                        <div className="mt-3 border-t border-emerald-500/30 pt-2.5 font-mono text-xs text-emerald-300">
                          Receipt {item.receipt.externalReferenceId} —{" "}
                          {item.receipt.message}
                        </div>
                      )
                    )}
                  </div>
                ))}
              </div>

              {/* Sandbox Live Audit Log */}
              {sandboxAudit.length > 0 && (
                <div className="border-t border-slate-800 pt-5">
                  <h4 className="text-xs font-semibold text-slate-300">
                    Sandbox Audit Trail (SHA-256 Hash-Chained)
                  </h4>
                  <div className="mt-2.5 divide-y divide-slate-800 border-y border-slate-800">
                    {sandboxAudit.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-col justify-between gap-1 py-2.5 font-mono text-xs sm:flex-row sm:items-center"
                      >
                        <span className="text-slate-200">{entry.summary}</span>
                        <span className="text-emerald-400 tabular-nums shrink-0">
                          sha256:{entry.entryHash.slice(0, 12)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
