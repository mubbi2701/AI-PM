import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Cpu,
  History,
  KeyRound,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { WORKFLOW_PRESETS } from "../lib/agent/samples";
import type { WorkflowType } from "../lib/agent/schemas";
import type { AuditLogRecord } from "../lib/security/audit";
import type { StoredProposal } from "../lib/store/workspace-store";

interface ConnectionView {
  id: string;
  provider: "jira" | "linear" | "github" | "slack" | "email";
  accountLabel: string;
  encryptedPreview: string;
  tokenFingerprint: string;
  scopes: string[];
  status: string;
  updatedAt: string;
}

interface AuditIntegrity {
  valid: boolean;
  checkedCount: number;
}

export function ControlCenter({
  userEmail,
  authMode,
}: {
  userEmail: string;
  authMode: "supabase-authenticated" | "local-demo-workspace";
}) {
  const [proposals, setProposals] = useState<StoredProposal[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [auditIntegrity, setAuditIntegrity] = useState<AuditIntegrity>({
    valid: true,
    checkedCount: 0,
  });
  const [connections, setConnections] = useState<ConnectionView[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending_approval" | "executed" | "rejected"
  >("all");
  const [editedPayloads, setEditedPayloads] = useState<Record<string, string>>(
    {}
  );
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [scanWorkflow, setScanWorkflow] = useState<WorkflowType>("sprint_radar");
  const [scanInput, setScanInput] = useState(
    WORKFLOW_PRESETS.sprint_radar.defaultInput
  );
  const [scanning, setScanning] = useState(false);

  const [newProvider, setNewProvider] =
    useState<ConnectionView["provider"]>("linear");
  const [newLabel, setNewLabel] = useState("linear.app/acme-agency");
  const [newToken, setNewToken] = useState("");
  const [savingToken, setSavingToken] = useState(false);

  async function refreshAll() {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [pRes, aRes, cRes] = await Promise.all([
        fetch("/api/proposals"),
        fetch("/api/audit-logs"),
        fetch("/api/connections"),
      ]);
      const pJson = await pRes.json();
      const aJson = await aRes.json();
      const cJson = await cRes.json();

      if (pJson.proposals) setProposals(pJson.proposals);
      if (aJson.auditLogs) setAuditLogs(aJson.auditLogs);
      if (aJson.integrity) setAuditIntegrity(aJson.integrity);
      if (cJson.connections) setConnections(cJson.connections);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to load workspace data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshAll();
  }, []);

  async function handleDecide(
    proposalId: string,
    decision: "approved" | "rejected"
  ) {
    setDecidingId(proposalId);
    setBanner(null);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/actions/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proposalId,
          decision,
          editedPayloadBody: editedPayloads[proposalId],
          reason:
            decision === "approved"
              ? `Approved in Control Center by ${userEmail}`
              : `Rejected in Control Center by ${userEmail}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Decision failed");

      setBanner(
        decision === "approved"
          ? `Write-Gate Passed: Executed ${data.proposal.action.targetSystem} action (${data.proposal.executionReceipt?.externalReferenceId}).`
          : `Write-Gate Blocked: Rejected "${data.proposal.action.title}". Zero external writes occurred.`
      );
      await refreshAll();
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Error processing decision."
      );
    } finally {
      setDecidingId(null);
    }
  }

  async function handleRunWorkspaceScan() {
    setScanning(true);
    setBanner(null);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/agent/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflow: scanWorkflow,
          inputText: scanInput,
          sowBaseline:
            scanWorkflow === "scope_guard"
              ? WORKFLOW_PRESETS.scope_guard.defaultSowBaseline
              : undefined,
          mode: "workspace",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Workspace scan failed");
      setBanner(
        `Agent queued ${data.queuedProposals.length} new write-gated proposals via ${data.engine}.`
      );
      await refreshAll();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Scan failed.");
    } finally {
      setScanning(false);
    }
  }

  function handleGenerateTestToken() {
    const array = new Uint8Array(12);
    window.crypto.getRandomValues(array);
    const hex = Array.from(array, (b) => b.toString(16).padStart(2, "0")).join(
      ""
    );
    setNewToken(`sandbox_${newProvider}_${hex}`);
  }

  async function handleSaveConnection(e: FormEvent) {
    e.preventDefault();
    if (newToken.trim().length < 8) {
      setErrorBanner(
        "Token must be at least 8 characters before AES-256-GCM encryption."
      );
      return;
    }
    setSavingToken(true);
    setBanner(null);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: newProvider,
          accountLabel: newLabel,
          rawToken: newToken,
          scopes: ["read:issues", "write:issues (human-gated)"],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to encrypt token");
      setBanner(
        `Encrypted ${newProvider.toUpperCase()} token (${data.connection.tokenFingerprint}) with AES-256-GCM.`
      );
      setNewToken("");
      await refreshAll();
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Encryption failed."
      );
    } finally {
      setSavingToken(false);
    }
  }

  const pendingCount = proposals.filter(
    (p) => p.status === "pending_approval"
  ).length;
  const protectedRevenue = proposals.reduce(
    (acc, p) => acc + (p.action.billableImpactUsd || 0),
    0
  );

  const visibleProposals =
    statusFilter === "all"
      ? proposals
      : proposals.filter((p) => p.status === statusFilter);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Delivery Control Center
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Operator:{" "}
            <span className="font-mono text-slate-200">{userEmail}</span> ·{" "}
            {authMode === "supabase-authenticated"
              ? "Supabase RLS Active"
              : "Local Demo Workspace"}{" "}
            · Zero external writes execute without explicit approval.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshAll}
          className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-lg border border-slate-700 bg-[#0D131F] px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 whitespace-nowrap"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
          />
          Refresh Queue
        </button>
      </div>

      {/* KPI Metrics Row */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0D131F] p-4">
          <p className="text-xs text-slate-400">Pending Human Approval</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-300 tabular-nums">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0D131F] p-4">
          <p className="text-xs text-slate-400">Scope-Creep Margin Protected</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-400 tabular-nums">
            ${protectedRevenue.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0D131F] p-4">
          <p className="text-xs text-slate-400">AES-256-GCM Vault Tokens</p>
          <p className="mt-1 font-display text-2xl font-bold text-cyan-300 tabular-nums">
            {connections.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0D131F] p-4">
          <p className="text-xs text-slate-400">Immutable Audit Events</p>
          <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
            {auditLogs.length}
          </p>
        </div>
      </div>

      {banner && (
        <div className="mt-6 flex items-center justify-between gap-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          <span>{banner}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="font-medium text-emerald-300 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorBanner && (
        <div className="mt-6 flex items-center justify-between gap-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="font-medium text-rose-300 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Grid: Approval Queue + Side Panels */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left 7 Cols: Write-Gated Approval Queue */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <Lock className="h-4 w-4 text-amber-400" />
              Human Write-Gate Approval Queue
            </h2>
            <div className="flex flex-wrap gap-1 rounded-lg border border-slate-800 bg-[#0D131F] p-1">
              {(
                ["all", "pending_approval", "executed", "rejected"] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-3 py-1 font-mono text-[11px] capitalize transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? "bg-emerald-500 text-slate-950 font-semibold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {st === "pending_approval" ? "Pending" : st}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="h-48 animate-pulse rounded-xl border border-slate-800 bg-[#0D131F]"
                />
              ))}
            </div>
          ) : visibleProposals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D131F] p-8 text-center">
              <p className="text-sm font-medium text-white">
                No proposals match this filter
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Switch filter status or run an autonomous read scan on the right to stage new proposals.
              </p>
            </div>
          ) : (
            visibleProposals.map((prop) => {
              const draftBody =
                editedPayloads[prop.id] ?? prop.action.payloadBody;

              return (
                <div
                  key={prop.id}
                  className="rounded-xl border border-slate-800 bg-[#0D131F] p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400">
                        <span className="text-cyan-300">
                          {prop.action.targetSystem}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{prop.action.actionType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{prop.workflow}</span>
                        {prop.action.billableImpactUsd > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-emerald-300 tabular-nums">
                              +${prop.action.billableImpactUsd.toLocaleString()}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-white">
                        {prop.action.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">
                        {prop.action.rationale}
                      </p>
                    </div>

                    <span
                      className={`font-mono text-[11px] font-medium whitespace-nowrap ${
                        prop.status === "pending_approval"
                          ? "text-amber-300"
                          : prop.status === "executed"
                          ? "text-emerald-300"
                          : "text-rose-300"
                      }`}
                    >
                      {prop.status === "pending_approval"
                        ? "Pending Approval"
                        : prop.status === "executed"
                        ? "Executed"
                        : "Rejected"}
                    </span>
                  </div>

                  {/* Editable Outbound Payload Inspector */}
                  <div className="mt-4">
                    <label
                      htmlFor={`payload-${prop.id}`}
                      className="mb-1.5 block font-mono text-[11px] text-slate-400"
                    >
                      Outbound Target: {prop.action.targetIdentifier} (editable prior to approval)
                    </label>
                    <textarea
                      id={`payload-${prop.id}`}
                      rows={4}
                      disabled={prop.status !== "pending_approval"}
                      value={draftBody}
                      onChange={(e) =>
                        setEditedPayloads((prev) => ({
                          ...prev,
                          [prop.id]: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-800 bg-[#070B12] p-3 font-mono text-xs leading-relaxed text-slate-200 focus:border-emerald-500 focus:outline-none disabled:opacity-70"
                    />
                  </div>

                  {prop.status === "pending_approval" ? (
                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={decidingId === prop.id}
                        onClick={() => handleDecide(prop.id, "approved")}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve &amp; Execute Write
                      </button>
                      <button
                        type="button"
                        disabled={decidingId === prop.id}
                        onClick={() => handleDecide(prop.id, "rejected")}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50 whitespace-nowrap"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 border-t border-slate-800 pt-2.5 font-mono text-xs text-slate-300">
                      {prop.executionReceipt
                        ? `Receipt ${prop.executionReceipt.externalReferenceId}: ${prop.executionReceipt.message}`
                        : `Decision: ${prop.decisionReason ?? "Rejected"} (by ${prop.decidedBy})`}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Right 5 Cols: Trigger Autonomous Scan + AES-256-GCM Vault + Audit Log */}
        <div className="space-y-6 lg:col-span-5">
          {/* Trigger Autonomous Workspace Scan */}
          <div className="rounded-xl border border-slate-800 bg-[#0D131F] p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Cpu className="h-4 w-4 text-cyan-400" />
              Trigger Autonomous Read Scan
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Queues new write-gated proposals into your workspace approval queue.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(
                [
                  "sprint_radar",
                  "meeting_to_stories",
                  "scope_guard",
                ] as WorkflowType[]
              ).map((wf) => (
                <button
                  key={wf}
                  type="button"
                  onClick={() => {
                    setScanWorkflow(wf);
                    setScanInput(WORKFLOW_PRESETS[wf].defaultInput);
                  }}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    scanWorkflow === wf
                      ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                      : "bg-[#070B12] text-slate-400 border border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {WORKFLOW_PRESETS[wf].shortTitle}
                </button>
              ))}
            </div>
            <textarea
              rows={4}
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              className="mt-3 w-full rounded-lg border border-slate-800 bg-[#070B12] p-3 font-mono text-xs leading-relaxed text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={scanning}
              onClick={handleRunWorkspaceScan}
              className="mt-3 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60 whitespace-nowrap"
            >
              {scanning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              Run Scan &amp; Stage Proposals
            </button>
          </div>

          {/* AES-256-GCM Encrypted OAuth Vault */}
          <div className="rounded-xl border border-slate-800 bg-[#0D131F] p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <KeyRound className="h-4 w-4 text-emerald-400" />
              AES-256-GCM OAuth Token Vault
            </h2>
            <div className="mt-3 divide-y divide-slate-800 border-y border-slate-800">
              {connections.map((conn) => (
                <div key={conn.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-white truncate">
                      {conn.provider.toUpperCase()} · {conn.accountLabel}
                    </span>
                    <span className="font-mono text-[11px] text-emerald-300 shrink-0">
                      {conn.tokenFingerprint}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-slate-500 truncate">
                    Ciphertext: {conn.encryptedPreview}
                  </p>
                </div>
              ))}
            </div>

            <form onSubmit={handleSaveConnection} className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Encrypt &amp; Store Connector Token
                </span>
                <button
                  type="button"
                  onClick={handleGenerateTestToken}
                  className="text-[11px] font-medium text-cyan-400 hover:underline"
                >
                  Generate Sandbox Token
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Connector provider"
                  value={newProvider}
                  onChange={(e) =>
                    setNewProvider(e.target.value as ConnectionView["provider"])
                  }
                  className="rounded-lg border border-slate-700 bg-[#070B12] px-2.5 py-2 text-xs text-slate-200"
                >
                  <option value="linear">Linear</option>
                  <option value="jira">Jira</option>
                  <option value="github">GitHub</option>
                  <option value="slack">Slack</option>
                  <option value="email">SMTP / Resend</option>
                </select>
                <input
                  type="text"
                  aria-label="Workspace label"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Workspace label"
                  className="rounded-lg border border-slate-700 bg-[#070B12] px-2.5 py-2 text-xs text-slate-200"
                />
              </div>
              <input
                type="password"
                aria-label="OAuth token"
                value={newToken}
                onChange={(e) => setNewToken(e.target.value)}
                placeholder="Paste OAuth token to encrypt"
                className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 font-mono text-xs text-slate-200"
              />
              <button
                type="submit"
                disabled={savingToken}
                className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {savingToken ? "Encrypting..." : "Encrypt & Save Token"}
              </button>
            </form>
          </div>

          {/* Live Immutable Audit Log */}
          <div className="rounded-xl border border-slate-800 bg-[#0D131F] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <History className="h-4 w-4 text-indigo-400" />
                Immutable Hash-Chained Audit Log
              </h2>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  auditIntegrity.valid ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {auditIntegrity.valid
                  ? `Chain Verified (${auditIntegrity.checkedCount})`
                  : "Chain Tamper Detected"}
              </span>
            </div>
            <div className="mt-3 max-h-[380px] divide-y divide-slate-800 overflow-y-auto border-y border-slate-800 pr-1">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-3 font-mono text-xs">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-cyan-300 truncate">
                      {log.eventType}
                    </span>
                    <span className="text-slate-500 tabular-nums shrink-0">
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="mt-1 font-sans text-xs leading-relaxed text-slate-200">
                    {log.summary}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>actor: {log.actorIdentifier}</span>
                    <span className="text-emerald-400 tabular-nums">
                      sha256:{log.entryHash.slice(0, 12)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
