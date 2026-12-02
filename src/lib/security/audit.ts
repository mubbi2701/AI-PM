import crypto from "crypto";

export interface AuditLogInput {
  workspaceId: string;
  proposalId: string | null;
  actorType: "agent" | "human_pm" | "system";
  actorIdentifier: string;
  eventType:
    | "AGENT_READ_ANALYSIS"
    | "PROPOSAL_CREATED_WRITE_GATED"
    | "PROPOSAL_APPROVED_AND_EXECUTED"
    | "PROPOSAL_REJECTED"
    | "OAUTH_TOKEN_ENCRYPTED";
  targetSystem: "jira" | "github" | "slack" | "email" | "linear" | "vault";
  summary: string;
  metadata: Record<string, string | number | boolean | null>;
  previousHash: string;
}

export interface AuditLogRecord extends AuditLogInput {
  id: string;
  entryHash: string;
  createdAt: string;
}

export function computeAuditHash(
  input: AuditLogInput,
  createdAt: string
): string {
  const canonical = JSON.stringify({
    workspaceId: input.workspaceId,
    proposalId: input.proposalId,
    actorType: input.actorType,
    actorIdentifier: input.actorIdentifier,
    eventType: input.eventType,
    targetSystem: input.targetSystem,
    summary: input.summary,
    metadata: input.metadata,
    previousHash: input.previousHash,
    createdAt,
  });

  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export function buildAuditEntry(input: AuditLogInput): AuditLogRecord {
  const createdAt = new Date().toISOString();
  const entryHash = computeAuditHash(input, createdAt);
  return {
    ...input,
    id: crypto.randomUUID(),
    entryHash,
    createdAt,
  };
}

export function verifyAuditChain(logsDescending: AuditLogRecord[]): {
  valid: boolean;
  checkedCount: number;
} {
  if (logsDescending.length === 0) {
    return { valid: true, checkedCount: 0 };
  }

  for (let i = 0; i < logsDescending.length; i++) {
    const entry = logsDescending[i];
    const expectedHash = computeAuditHash(
      {
        workspaceId: entry.workspaceId,
        proposalId: entry.proposalId,
        actorType: entry.actorType,
        actorIdentifier: entry.actorIdentifier,
        eventType: entry.eventType,
        targetSystem: entry.targetSystem,
        summary: entry.summary,
        metadata: entry.metadata,
        previousHash: entry.previousHash,
      },
      entry.createdAt
    );

    if (expectedHash !== entry.entryHash) {
      return { valid: false, checkedCount: i + 1 };
    }

    const olderEntry = logsDescending[i + 1];
    if (olderEntry && entry.previousHash !== olderEntry.entryHash) {
      return { valid: false, checkedCount: i + 1 };
    }
  }

  return { valid: true, checkedCount: logsDescending.length };
}
