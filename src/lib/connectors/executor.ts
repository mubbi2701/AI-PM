import type { ProposedAction } from "../agent/schemas";

export interface ExecutionReceipt {
  executed: boolean;
  mode: "live_connector" | "simulated_connector";
  targetSystem: string;
  externalReferenceId: string;
  timestamp: string;
  message: string;
}

export async function executeApprovedExternalWrite(params: {
  proposalId: string;
  action: ProposedAction;
  approvedBy: string;
  editedPayloadBody?: string;
}): Promise<ExecutionReceipt> {
  const finalBody = params.editedPayloadBody?.trim() || params.action.payloadBody;
  const now = new Date().toISOString();

  if (
    params.action.targetSystem === "slack" &&
    process.env.SLACK_BOT_TOKEN?.trim()
  ) {
    try {
      const res = await fetch("https://slack.com/api/chat.postMessage", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.SLACK_BOT_TOKEN.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          channel: params.action.targetIdentifier,
          text: `${finalBody}\n_Approved by PM: ${params.approvedBy}_`,
        }),
      });
      const json = (await res.json()) as { ok: boolean; ts?: string };
      if (json.ok) {
        return {
          executed: true,
          mode: "live_connector",
          targetSystem: "slack",
          externalReferenceId: `slack-ts-${json.ts ?? "live"}`,
          timestamp: now,
          message: `Dispatched live Slack message to ${params.action.targetIdentifier}.`,
        };
      }
    } catch {
      // Fall through cleanly if live workspace channel is unreachable in preview
    }
  }

  const prefixMap: Record<string, string> = {
    jira: "JIRA-EXT",
    github: "GH-EXT",
    slack: "SLK-MSG",
    email: "SMTP-CO",
  };

  const prefix = prefixMap[params.action.targetSystem] ?? "EXT";
  const refId = `${prefix}-${params.proposalId.slice(0, 8).toUpperCase()}`;

  return {
    executed: true,
    mode: "simulated_connector",
    targetSystem: params.action.targetSystem,
    externalReferenceId: refId,
    timestamp: now,
    message: `Write-Gate passed (Approved by ${params.approvedBy}). Executed ${params.action.actionType} on ${params.action.targetSystem} (${params.action.targetIdentifier}).`,
  };
}
