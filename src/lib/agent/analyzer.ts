import { GoogleGenAI, Type } from "@google/genai";
import {
  AgentAnalysisOutputSchema,
  type AgentAnalysisOutput,
  type WorkflowType,
} from "./schemas";

export interface AnalysisResultEnvelope {
  analysis: AgentAnalysisOutput;
  engine: "gemini-structured-outputs" | "openai-structured-outputs" | "deterministic-sandbox-engine";
  model: string;
}

const SYSTEM_PROMPTS: Record<WorkflowType, string> = {
  sprint_radar: `You are AutoPilot PM running the "Sprint Risk & Blocker Radar" workflow.
Analyze Jira tickets, GitHub PRs, and Slack messages strictly in READ-ONLY mode.
Identify stalled work, unreviewed PRs >48h, PTO reviewer bottlenecks, and silent blockers.
Propose concrete, helpful write-gated actions (slack_nudge, jira_comment, jira_priority_bump) that MUST wait for human PM approval.
Keep storyPointsOrHours as estimated hours or story points at-risk (number) and billableImpactUsd as 0 unless direct SLA penalty applies.`,

  meeting_to_stories: `You are AutoPilot PM running the "Meeting Transcript -> Structured Jira Stories" workflow.
Extract actionable engineering deliverables from the transcript.
For each deliverable, generate a proposed action with actionType "jira_create_story", targetSystem "jira",
clear payloadTitle, detailed technical specification in payloadBody, estimated storyPointsOrHours (Fibonacci story points),
billableImpactUsd = 0, and 3-5 testable Gherkin-style acceptanceCriteria strings.`,

  scope_guard: `You are AutoPilot PM running the "SOW Scope-Creep Guard" workflow.
Compare incoming client messages against the provided SOW baseline deliverables and exclusions.
Flag every out-of-scope requirement with explicit clause citations.
Propose:
1) A "jira_tag_scope_creep" action to flag/quarantine the request internally.
2) An "email_change_order_draft" action addressed to the client stakeholder with a polite, firm, commercial Change Order including estimated hours (storyPointsOrHours) and billableImpactUsd calculated at the SOW hourly rate.`,
};

export async function runAutonomousAnalysis(params: {
  workflow: WorkflowType;
  inputText: string;
  sowBaseline?: string;
}): Promise<AnalysisResultEnvelope> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (geminiKey) {
    const ai = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const userContent =
      params.workflow === "scope_guard" && params.sowBaseline
        ? `SOW BASELINE:\n${params.sowBaseline}\n\nINCOMING CLIENT COMMUNICATION:\n${params.inputText}`
        : params.inputText;

    let response;
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: userContent,
          config: {
            systemInstruction: SYSTEM_PROMPTS[params.workflow],
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                workflow: {
                  type: Type.STRING,
                  enum: ["sprint_radar", "meeting_to_stories", "scope_guard"],
                },
                executiveSummary: { type: Type.STRING },
                healthScore: { type: Type.NUMBER },
                detectedFindings: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      severity: {
                        type: Type.STRING,
                        enum: ["low", "medium", "high", "critical"],
                      },
                      category: { type: Type.STRING },
                      evidence: { type: Type.STRING },
                      impact: { type: Type.STRING },
                    },
                    required: ["severity", "category", "evidence", "impact"],
                  },
                },
                proposedActions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      targetSystem: {
                        type: Type.STRING,
                        enum: ["jira", "github", "slack", "email"],
                      },
                      actionType: {
                        type: Type.STRING,
                        enum: [
                          "slack_nudge",
                          "jira_comment",
                          "jira_priority_bump",
                          "jira_create_story",
                          "email_change_order_draft",
                          "jira_tag_scope_creep",
                        ],
                      },
                      riskLevel: {
                        type: Type.STRING,
                        enum: ["low", "medium", "high", "critical"],
                      },
                      title: { type: Type.STRING },
                      rationale: { type: Type.STRING },
                      targetIdentifier: { type: Type.STRING },
                      payloadTitle: { type: Type.STRING },
                      payloadBody: { type: Type.STRING },
                      storyPointsOrHours: { type: Type.NUMBER },
                      billableImpactUsd: { type: Type.NUMBER },
                      acceptanceCriteria: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                    },
                    required: [
                      "targetSystem",
                      "actionType",
                      "riskLevel",
                      "title",
                      "rationale",
                      "targetIdentifier",
                      "payloadTitle",
                      "payloadBody",
                      "storyPointsOrHours",
                      "billableImpactUsd",
                      "acceptanceCriteria",
                    ],
                  },
                },
              },
              required: [
                "workflow",
                "executiveSummary",
                "healthScore",
                "detectedFindings",
                "proposedActions",
              ],
            },
          },
        });
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient =
          msg.includes("503") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("429");
        if (!isTransient || attempt === maxAttempts) {
          throw new Error(
            isTransient
              ? "The AI analysis service is temporarily busy. Please try again in a few seconds."
              : msg
          );
        }
        await new Promise((r) => setTimeout(r, 500 * attempt));
      }
    }

    const rawText = (response?.text ?? "").trim();
    if (!rawText) {
      throw new Error("Gemini returned an empty structured response.");
    }

    const parsedJson = JSON.parse(rawText);
    const validated = AgentAnalysisOutputSchema.parse({
      ...parsedJson,
      workflow: params.workflow,
    });

    return {
      analysis: validated,
      engine: "gemini-structured-outputs",
      model: "gemini-4-hydrogen",
    };
  }

  return {
    analysis: runDeterministicEngine(params),
    engine: "deterministic-sandbox-engine",
    model: "autopilot-deterministic-v1 (Local Sandbox Mode)",
  };
}

function runDeterministicEngine(params: {
  workflow: WorkflowType;
  inputText: string;
  sowBaseline?: string;
}): AgentAnalysisOutput {
  const text = params.inputText.toLowerCase();

  if (params.workflow === "sprint_radar") {
    const hasPrLag =
      text.includes("pr") ||
      text.includes("review") ||
      text.includes("64h") ||
      text.includes("62");
    const hasBlocker =
      text.includes("blocked") ||
      text.includes("stuck") ||
      text.includes("saml") ||
      text.includes("0 replies");

    return {
      workflow: "sprint_radar",
      executiveSummary:
        "Sprint 42 carries HIGH delivery risk (Health Score: 44/100). Two critical-path items are stalled: an unreviewed billing PR waiting on a reviewer who may be on PTO, and a SAML auth story blocked 5 days without DevOps Okta metadata.",
      healthScore: 44,
      detectedFindings: [
        {
          severity: "critical",
          category: "Unreviewed PR Bottleneck (>48h)",
          evidence: hasPrLag
            ? "PR #884 (PROJ-401) has sat in review for 62-64h with 0 reviews; assigned reviewer @alex appears to be on PTO."
            : "Detected prolonged review queue exceeding 48-hour SLA threshold.",
          impact:
            "5 story points stalled on critical Stripe billing path with <36h left in sprint.",
        },
        {
          severity: "high",
          category: "Silent Slack Blocker & Failing CI",
          evidence: hasBlocker
            ? "PROJ-404 (8 pts) has 0 commits since Tuesday; @devon's Slack request for Okta metadata received 0 replies in 24h."
            : "Detected unacknowledged engineering dependency request in delivery channel.",
          impact: "8 story points at imminent risk of spillover into Sprint 43.",
        },
      ],
      proposedActions: [
        {
          targetSystem: "slack",
          actionType: "slack_nudge",
          riskLevel: "low",
          title: "Nudge #eng-delivery to Reassign PR #884 Reviewer",
          rationale:
            "PR #884 has waited 64h because @alex is away. Reassigning to an active senior backend engineer unblocks 5 sprint points.",
          targetIdentifier: "#eng-delivery",
          payloadTitle: "Slack Message to #eng-delivery",
          payloadBody:
            "Heads-up @channel — PR #884 (PROJ-401: Stripe Webhook Idempotency) has been awaiting review for 64h while @alex is out. Can someone from @backend-reviewers pick up the review today so we protect Sprint 42 burn-down?",
          storyPointsOrHours: 5,
          billableImpactUsd: 0,
          acceptanceCriteria: [
            "Posts strictly to #eng-delivery after human PM click",
            "Tags @backend-reviewers without modifying GitHub branch protections",
          ],
        },
        {
          targetSystem: "jira",
          actionType: "jira_comment",
          riskLevel: "medium",
          title:
            "Flag PROJ-404 Sprint Spillover Risk & Escalate DevOps Metadata",
          rationale:
            "PROJ-404 is Critical (8 pts) with failing auth CI and an unanswered Okta XML dependency.",
          targetIdentifier: "PROJ-404",
          payloadTitle: "Jira Escalation Comment on PROJ-404",
          payloadBody:
            "[AutoPilot PM — Human-Approved Escalation]\nStatus: AT RISK (5 days in progress, failing integration-auth CI).\nBlocker: Waiting on staging Okta metadata XML from @devops.\nRecommended Action: Pair @devops + @devon for 15-min unblock today or descope PROJ-404 from Sprint 42.",
          storyPointsOrHours: 8,
          billableImpactUsd: 0,
          acceptanceCriteria: [
            "Appends audit-logged comment to PROJ-404",
            "Does not reassign or change ticket status automatically",
          ],
        },
      ],
    };
  }

  if (params.workflow === "meeting_to_stories") {
    const mentionsCsv =
      text.includes("csv") || text.includes("export") || text.includes("audit");
    const mentionsWebhook =
      text.includes("plaid") ||
      text.includes("webhook") ||
      text.includes("retry");

    return {
      workflow: "meeting_to_stories",
      executiveSummary:
        "Parsed meeting transcript into 2 production-ready Jira stories with security masking, async S3 signed-URL architecture, and role-gated retry controls.",
      healthScore: 88,
      detectedFindings: [
        {
          severity: "medium",
          category: "Compliance Export Scaling Requirement",
          evidence: mentionsCsv
            ? "Client requires 90-day billing audit CSV with masked bank numbers; Tech Lead mandated async worker >10k rows."
            : "Detected async background export requirement from stakeholder discussion.",
          impact:
            "Prevents HTTP request timeouts and satisfies PII masking compliance.",
        },
        {
          severity: "medium",
          category: "Operational Visibility Gap",
          evidence: mentionsWebhook
            ? "PM flagged silent Plaid webhook sync failures needing a 3-strike warning banner."
            : "Detected operational alerting requirement for integration retries.",
          impact: "Reduces silent data drift for Workspace Owners.",
        },
      ],
      proposedActions: [
        {
          targetSystem: "jira",
          actionType: "jira_create_story",
          riskLevel: "medium",
          title:
            "Create Jira Story: Async 90-Day Billing Audit CSV Export (PII Masked)",
          rationale:
            "Extracted directly from Sarah (VP Product) and Marcus (Tech Lead) requirements for next Thursday's beta.",
          targetIdentifier: "PROJECT-BILLING",
          payloadTitle:
            "Async 90-Day Billing Audit CSV Export with Account Masking",
          payloadBody:
            "Implement an 'Audit Export' action on the Admin Billing page exporting all invoice adjustments from the trailing 90 days.\n\nTechnical Design:\n- Mask bank account numbers to last 4 digits (e.g. ****1234) at query/serializer layer.\n- For <=10,000 rows, stream CSV directly; for >10,000 rows, enqueue async worker and email a signed S3 URL (15-min TTL).",
          storyPointsOrHours: 5,
          billableImpactUsd: 0,
          acceptanceCriteria: [
            "GIVEN an Admin on Billing page WHEN clicking Audit Export THEN adjustments from last 90 days are exported.",
            "GIVEN exported CSV rows WHEN inspecting bank account columns THEN only the last 4 digits are visible.",
            "GIVEN >10,000 matching rows WHEN export runs THEN job executes async and emails a 15-minute signed S3 link.",
          ],
        },
        {
          targetSystem: "jira",
          actionType: "jira_create_story",
          riskLevel: "low",
          title:
            "Create Jira Story: Plaid 3-Strike Sync Failure Banner & Owner Retry",
          rationale:
            "Captured from Elena (PM) and Marcus (Tech Lead) to prevent silent bank sync outages.",
          targetIdentifier: "PROJECT-OPS",
          payloadTitle:
            "Plaid Consecutive Failure Warning Banner & Owner Retry Trigger",
          payloadBody:
            "Surface a dismissible warning banner in the main dashboard whenever 3 consecutive Plaid webhook/sync deliveries fail for a workspace. Include a 'Retry Sync Now' CTA strictly gated to users with Workspace Owner RBAC.",
          storyPointsOrHours: 3,
          billableImpactUsd: 0,
          acceptanceCriteria: [
            "GIVEN 3 consecutive failed Plaid syncs WHEN user loads dashboard THEN dismissible warning banner renders.",
            "GIVEN a non-Owner member WHEN viewing banner THEN 'Retry Sync Now' button is hidden or disabled.",
            "GIVEN a Workspace Owner WHEN clicking 'Retry Sync Now' THEN manual sync job enqueues and logs audit event.",
          ],
        },
      ],
    };
  }

  const hasSso =
    text.includes("sso") || text.includes("okta") || text.includes("saml");
  const hasErp =
    text.includes("salesforce") ||
    text.includes("erp") ||
    text.includes("netsuite");

  const estimatedHours = (hasSso ? 32 : 16) + (hasErp ? 48 : 16);
  const hourlyRate = 175;
  const totalImpact = estimatedHours * hourlyRate;

  return {
    workflow: "scope_guard",
    executiveSummary: `SCOPE CREEP ALERT: Detected 2 explicit SOW v2.1 exclusions disguised as a "quick ask" in client Slack. Unbilled engineering exposure: ${estimatedHours} hrs ($${totalImpact.toLocaleString()}).`,
    healthScore: 32,
    detectedFindings: [
      {
        severity: "critical",
        category: "Breach of SOW Exclusion Clause #1 (Enterprise SSO)",
        evidence: hasSso
          ? "Client requested Okta SAML SSO for 400 employees. SOW v2.1 explicitly excludes 'Enterprise SSO (SAML 2.0 / Okta / Azure AD)'."
          : "Client requested authentication capability outside contracted SOW baseline.",
        impact: "32 engineering hours ($5,600) unbudgeted if absorbed into sprint.",
      },
      {
        severity: "critical",
        category: "Breach of SOW Exclusion Clause #2 (Bi-Directional CRM/ERP)",
        evidence: hasErp
          ? "Client requested bi-directional Salesforce invoice sync. SOW v2.1 covers only one-way HubSpot signup push and explicitly excludes Salesforce."
          : "Client requested external bi-directional integration excluded by SOW.",
        impact: "48 engineering hours ($8,400) + ongoing sync reconciliation risk.",
      },
    ],
    proposedActions: [
      {
        targetSystem: "jira",
        actionType: "jira_tag_scope_creep",
        riskLevel: "high",
        title:
          "Quarantine Out-of-Scope Requests in Jira Backlog (Pending CO #04)",
        rationale:
          "Prevents engineers from pulling uncontracted Okta SAML + Salesforce sync work into the active sprint.",
        targetIdentifier: "ACME-SCOPE-GUARD",
        payloadTitle:
          "[OUT-OF-SCOPE HOLD] Okta SAML SSO + Bi-Directional Salesforce Sync",
        payloadBody: `Tagged automatically by SOW Scope-Creep Guard.\nContract Reference: SOW v2.1 Explicit Exclusions (Bullets 1 & 2).\nDo NOT schedule into active sprint until Client signs Change Order #04 ($${totalImpact.toLocaleString()} / ${estimatedHours} hrs).`,
        storyPointsOrHours: estimatedHours,
        billableImpactUsd: totalImpact,
        acceptanceCriteria: [
          "Creates quarantined backlog placeholder tagged out-of-scope",
          "Attaches SOW v2.1 clause citation for agency margin protection",
        ],
      },
      {
        targetSystem: "email",
        actionType: "email_change_order_draft",
        riskLevel: "critical",
        title: `Send Billable Change Order #04 ($${totalImpact.toLocaleString()}) to Rachel (Acme VP Ops)`,
        rationale:
          "Turns informal Slack scope creep into structured, professional agency revenue without burning client rapport.",
        targetIdentifier: "rachel.ops@acmelogistics.example",
        payloadTitle:
          "Change Order #04: Okta SAML SSO & Bi-Directional Salesforce Sync",
        payloadBody: `Hi Rachel,\n\nThanks for flagging the security and Salesforce priorities ahead of Friday's demo!\n\nTo keep our core portal launch on schedule, we checked both items against our signed SOW v2.1 baseline:\n1. Okta SAML 2.0 SSO (400-seat provisioning & group mapping) — currently listed under Phase 2 Exclusions (Est. 32 hrs)\n2. Bi-directional Salesforce Invoice Sync (conflict resolution, retries & schema mapping) — currently excluded beyond the one-way HubSpot webhook (Est. 48 hrs)\n\nWe'd love to build both for Acme. Attached is Change Order #04:\n• Scope: Okta SAML SSO + Bi-Directional Salesforce Sync\n• Effort: ${estimatedHours} engineering hours @ $${hourlyRate}/hr = $${totalImpact.toLocaleString()}\n• Timeline: +2 sprint weeks post-signature (keeps Friday's core demo completely intact)\n\nReply "Approved" to authorize kickoff and we'll schedule immediately.\n\nBest regards,\nDelivery Management Team`,
        storyPointsOrHours: estimatedHours,
        billableImpactUsd: totalImpact,
        acceptanceCriteria: [
          "Requires explicit human PM approval before external email dispatch",
          `Protects $${totalImpact.toLocaleString()} in agency billable margin with non-confrontational wording`,
        ],
      },
    ],
  };
}
