import crypto from "crypto";
import type { ProposedAction, WorkflowType } from "../agent/schemas";
import type { ExecutionReceipt } from "../connectors/executor";
import {
  buildAuditEntry,
  verifyAuditChain,
  type AuditLogRecord,
} from "../security/audit";
import { encryptSecret } from "../security/crypto";

export type ProposalStatus =
  | "pending_approval"
  | "approved"
  | "executed"
  | "rejected";

export interface StoredProposal {
  id: string;
  workspaceId: string;
  workflow: WorkflowType;
  action: ProposedAction;
  status: ProposalStatus;
  proposedBy: string;
  decidedBy: string | null;
  decisionReason: string | null;
  executionReceipt: ExecutionReceipt | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface StoredConnection {
  id: string;
  workspaceId: string;
  provider: "jira" | "linear" | "github" | "slack" | "email";
  accountLabel: string;
  encryptedToken: string;
  tokenFingerprint: string;
  scopes: string[];
  status: "active" | "revoked";
  updatedAt: string;
}

interface DemoMemoryState {
  workspaceId: string;
  proposals: StoredProposal[];
  auditLogs: AuditLogRecord[];
  connections: StoredConnection[];
}

const DEMO_WORKSPACE_ID = "ws_agency_demo_01";

function createSeedCredential(label: string): string {
  return `demo-${label}-${crypto.randomBytes(6).toString("hex")}`;
}

function createInitialDemoState(): DemoMemoryState {
  const seedTokenJira = encryptSecret(createSeedCredential("jira"));
  const seedTokenGithub = encryptSecret(createSeedCredential("github"));
  const seedTokenSlack = encryptSecret(createSeedCredential("slack"));

  const initialProposals: StoredProposal[] = [
    {
      id: "prop-demo-101",
      workspaceId: DEMO_WORKSPACE_ID,
      workflow: "scope_guard",
      status: "pending_approval",
      proposedBy: "autopilot-agent-v1",
      decidedBy: null,
      decisionReason: null,
      executionReceipt: null,
      createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
      decidedAt: null,
      action: {
        targetSystem: "email",
        actionType: "email_change_order_draft",
        riskLevel: "critical",
        title: "Send Billable Change Order #04 ($14,000) to Acme VP Ops",
        rationale:
          "Client requested Okta SAML SSO + bi-directional Salesforce sync in #acme-client-delivery; both are explicitly excluded in SOW v2.1.",
        targetIdentifier: "rachel.ops@acmelogistics.example",
        payloadTitle:
          "Change Order #04: Okta SAML SSO & Bi-Directional Salesforce Sync",
        payloadBody:
          "Hi Rachel,\n\nThanks for flagging Okta SAML SSO and Salesforce invoice sync ahead of Friday's demo. Under SOW v2.1, both sit under Phase 2 Exclusions (80 hrs @ $175/hr = $14,000). Approving Change Order #04 keeps Friday's core launch intact and schedules both integrations for the next 2-week sprint.\n\nBest,\nAutoPilot Delivery Team",
        storyPointsOrHours: 80,
        billableImpactUsd: 14000,
        acceptanceCriteria: [
          "Requires explicit human PM approval before email transmission",
          "Cites SOW v2.1 exclusion clauses verbatim",
        ],
      },
    },
    {
      id: "prop-demo-102",
      workspaceId: DEMO_WORKSPACE_ID,
      workflow: "sprint_radar",
      status: "pending_approval",
      proposedBy: "autopilot-agent-v1",
      decidedBy: null,
      decisionReason: null,
      executionReceipt: null,
      createdAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
      decidedAt: null,
      action: {
        targetSystem: "slack",
        actionType: "slack_nudge",
        riskLevel: "high",
        title: "Nudge #eng-delivery to Reassign Stalled PR #884 (64h Unreviewed)",
        rationale:
          "PR #884 (PROJ-401: Stripe Webhook Idempotency) is blocking 5 sprint points; assigned reviewer @alex is on PTO.",
        targetIdentifier: "#eng-delivery",
        payloadTitle: "Slack Nudge in #eng-delivery",
        payloadBody:
          "Heads-up @channel — PR #884 (PROJ-401) has waited 64h for review while @alex is out. Can a @backend-reviewers member pick this up today to protect Sprint 42?",
        storyPointsOrHours: 5,
        billableImpactUsd: 0,
        acceptanceCriteria: [
          "Targets #eng-delivery only",
          "Zero modifications to GitHub repository permissions",
        ],
      },
    },
    {
      id: "prop-demo-103",
      workspaceId: DEMO_WORKSPACE_ID,
      workflow: "meeting_to_stories",
      status: "pending_approval",
      proposedBy: "autopilot-agent-v1",
      decidedBy: null,
      decisionReason: null,
      executionReceipt: null,
      createdAt: new Date(Date.now() - 1000 * 60 * 75).toISOString(),
      decidedAt: null,
      action: {
        targetSystem: "jira",
        actionType: "jira_create_story",
        riskLevel: "medium",
        title: "Create Jira Story: Async 90-Day Billing Audit CSV (PII Masked)",
        rationale:
          "Extracted from Fintech Client Sync transcript; includes async S3 signed-URL spec for >10k rows.",
        targetIdentifier: "PROJECT-BILLING",
        payloadTitle: "Async 90-Day Billing Audit CSV Export with PII Masking",
        payloadBody:
          "Build Audit Export button on Admin Billing page exporting trailing 90 days of invoice adjustments. Mask bank numbers to last 4 digits. >10k rows must process via async worker and email a 15-minute signed S3 link.",
        storyPointsOrHours: 5,
        billableImpactUsd: 0,
        acceptanceCriteria: [
          "GIVEN Admin on Billing page WHEN clicking Export THEN 90-day CSV downloads or queues async.",
          "GIVEN bank account fields WHEN serialized THEN only last 4 digits appear.",
          "GIVEN >10,000 rows WHEN exported THEN signed S3 URL (15m TTL) is emailed.",
        ],
      },
    },
  ];

  const firstLog = buildAuditEntry({
    workspaceId: DEMO_WORKSPACE_ID,
    proposalId: null,
    actorType: "system",
    actorIdentifier: "vault-crypto-engine",
    eventType: "OAUTH_TOKEN_ENCRYPTED",
    targetSystem: "vault",
    summary: "Encrypted 3 workspace OAuth tokens at rest using AES-256-GCM.",
    metadata: {
      algorithm: "aes-256-gcm",
      keyVersion: "v1",
      providersCount: 3,
    },
    previousHash: "GENESIS_0000000000000000000000000000000000000000",
  });

  const secondLog = buildAuditEntry({
    workspaceId: DEMO_WORKSPACE_ID,
    proposalId: "prop-demo-101",
    actorType: "agent",
    actorIdentifier: "autopilot-agent-v1",
    eventType: "PROPOSAL_CREATED_WRITE_GATED",
    targetSystem: "email",
    summary:
      "Scope-Creep Guard flagged $14,000 SOW v2.1 exclusion; external email blocked pending human PM click.",
    metadata: {
      workflow: "scope_guard",
      billableImpactUsd: 14000,
      writeGated: true,
    },
    previousHash: firstLog.entryHash,
  });

  return {
    workspaceId: DEMO_WORKSPACE_ID,
    proposals: initialProposals,
    auditLogs: [secondLog, firstLog],
    connections: [
      {
        id: "conn-jira-01",
        workspaceId: DEMO_WORKSPACE_ID,
        provider: "jira",
        accountLabel: "acme-agency.atlassian.net",
        encryptedToken: seedTokenJira.ciphertext,
        tokenFingerprint: seedTokenJira.fingerprint,
        scopes: ["read:jira-work", "write:jira-work (human-gated)"],
        status: "active",
        updatedAt: new Date().toISOString(),
      },
      {
        id: "conn-gh-01",
        workspaceId: DEMO_WORKSPACE_ID,
        provider: "github",
        accountLabel: "github.com/acme-delivery-org",
        encryptedToken: seedTokenGithub.ciphertext,
        tokenFingerprint: seedTokenGithub.fingerprint,
        scopes: ["repo:status", "pull_requests:read"],
        status: "active",
        updatedAt: new Date().toISOString(),
      },
      {
        id: "conn-slack-01",
        workspaceId: DEMO_WORKSPACE_ID,
        provider: "slack",
        accountLabel: "Acme Delivery Workspace",
        encryptedToken: seedTokenSlack.ciphertext,
        tokenFingerprint: seedTokenSlack.fingerprint,
        scopes: ["channels:history", "chat:write (human-gated)"],
        status: "active",
        updatedAt: new Date().toISOString(),
      },
    ],
  };
}

let memoryState: DemoMemoryState | null = null;

function getDemoState(): DemoMemoryState {
  if (!memoryState) {
    memoryState = createInitialDemoState();
  }
  return memoryState;
}

export function listProposals(workspaceId = DEMO_WORKSPACE_ID): StoredProposal[] {
  return getDemoState().proposals.filter((p) => p.workspaceId === workspaceId);
}

export function listAuditLogs(workspaceId = DEMO_WORKSPACE_ID): AuditLogRecord[] {
  return getDemoState().auditLogs.filter((l) => l.workspaceId === workspaceId);
}

export function getAuditIntegrity(workspaceId = DEMO_WORKSPACE_ID) {
  return verifyAuditChain(listAuditLogs(workspaceId));
}

export function listConnections(workspaceId = DEMO_WORKSPACE_ID): StoredConnection[] {
  return getDemoState().connections.filter((c) => c.workspaceId === workspaceId);
}

export function getLatestAuditHash(workspaceId = DEMO_WORKSPACE_ID): string {
  const logs = listAuditLogs(workspaceId);
  return logs[0]?.entryHash ?? "GENESIS_0000000000000000000000000000000000000000";
}

export function appendAuditLog(log: AuditLogRecord): AuditLogRecord {
  const state = getDemoState();
  state.auditLogs = [log, ...state.auditLogs];
  return log;
}

export function enqueueProposals(params: {
  workspaceId?: string;
  workflow: WorkflowType;
  actions: ProposedAction[];
  actorIdentifier?: string;
}): StoredProposal[] {
  const state = getDemoState();
  const workspaceId = params.workspaceId ?? DEMO_WORKSPACE_ID;

  return params.actions.map((action) => {
    const proposal: StoredProposal = {
      id: `prop-${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      workflow: params.workflow,
      action,
      status: "pending_approval",
      proposedBy: params.actorIdentifier ?? "autopilot-agent-v1",
      decidedBy: null,
      decisionReason: null,
      executionReceipt: null,
      createdAt: new Date().toISOString(),
      decidedAt: null,
    };

    const log = buildAuditEntry({
      workspaceId,
      proposalId: proposal.id,
      actorType: "agent",
      actorIdentifier: proposal.proposedBy,
      eventType: "PROPOSAL_CREATED_WRITE_GATED",
      targetSystem: action.targetSystem,
      summary: `Queued write-gated action "${action.title}" (blocked until human approval).`,
      metadata: {
        workflow: params.workflow,
        actionType: action.actionType,
        riskLevel: action.riskLevel,
      },
      previousHash: getLatestAuditHash(workspaceId),
    });

    state.proposals = [proposal, ...state.proposals];
    state.auditLogs = [log, ...state.auditLogs];
    return proposal;
  });
}

export function findProposal(proposalId: string): StoredProposal | undefined {
  return getDemoState().proposals.find((p) => p.id === proposalId);
}

export function updateProposalDecision(params: {
  proposalId: string;
  status: ProposalStatus;
  decidedBy: string;
  reason?: string;
  editedPayloadBody?: string;
  executionReceipt?: ExecutionReceipt | null;
}): StoredProposal {
  const state = getDemoState();
  const idx = state.proposals.findIndex((p) => p.id === params.proposalId);
  if (idx === -1) {
    throw new Error("Proposal not found.");
  }

  const existing = state.proposals[idx];
  const updated: StoredProposal = {
    ...existing,
    action: params.editedPayloadBody?.trim()
      ? { ...existing.action, payloadBody: params.editedPayloadBody.trim() }
      : existing.action,
    status: params.status,
    decidedBy: params.decidedBy,
    decisionReason: params.reason ?? null,
    executionReceipt: params.executionReceipt ?? null,
    decidedAt: new Date().toISOString(),
  };

  state.proposals[idx] = updated;
  return updated;
}

export function upsertEncryptedConnection(params: {
  workspaceId?: string;
  provider: StoredConnection["provider"];
  accountLabel: string;
  rawToken: string;
  scopes: string[];
  actorIdentifier: string;
}): {
  connection: StoredConnection;
  auditEntry: AuditLogRecord;
  usingEphemeralDevKey: boolean;
} {
  const state = getDemoState();
  const workspaceId = params.workspaceId ?? DEMO_WORKSPACE_ID;

  const encrypted = encryptSecret(params.rawToken);
  const existingIdx = state.connections.findIndex(
    (c) => c.workspaceId === workspaceId && c.provider === params.provider
  );

  const connection: StoredConnection = {
    id:
      existingIdx >= 0
        ? state.connections[existingIdx].id
        : `conn-${crypto.randomUUID().slice(0, 8)}`,
    workspaceId,
    provider: params.provider,
    accountLabel: params.accountLabel,
    encryptedToken: encrypted.ciphertext,
    tokenFingerprint: encrypted.fingerprint,
    scopes: params.scopes,
    status: "active",
    updatedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    state.connections[existingIdx] = connection;
  } else {
    state.connections = [connection, ...state.connections];
  }

  const auditEntry = appendAuditLog(
    buildAuditEntry({
      workspaceId,
      proposalId: null,
      actorType: "human_pm",
      actorIdentifier: params.actorIdentifier,
      eventType: "OAUTH_TOKEN_ENCRYPTED",
      targetSystem: "vault",
      summary: `Encrypted ${params.provider.toUpperCase()} OAuth token (${encrypted.fingerprint}) with AES-256-GCM.`,
      metadata: {
        provider: params.provider,
        algorithm: encrypted.algorithm,
        keyVersion: encrypted.keyVersion,
        usingEphemeralDevKey: encrypted.usingEphemeralDevKey,
      },
      previousHash: getLatestAuditHash(workspaceId),
    })
  );

  return {
    connection,
    auditEntry,
    usingEphemeralDevKey: encrypted.usingEphemeralDevKey,
  };
}
