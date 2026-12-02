import { z } from "zod";

export const WorkflowTypeSchema = z.enum([
  "sprint_radar",
  "meeting_to_stories",
  "scope_guard",
]);
export type WorkflowType = z.infer<typeof WorkflowTypeSchema>;

export const TargetSystemSchema = z.enum(["jira", "github", "slack", "email"]);
export type TargetSystem = z.infer<typeof TargetSystemSchema>;

export const RiskLevelSchema = z.enum(["low", "medium", "high", "critical"]);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const ProposedActionSchema = z.object({
  targetSystem: TargetSystemSchema,
  actionType: z.enum([
    "slack_nudge",
    "jira_comment",
    "jira_priority_bump",
    "jira_create_story",
    "email_change_order_draft",
    "jira_tag_scope_creep",
  ]),
  riskLevel: RiskLevelSchema,
  title: z.string(),
  rationale: z.string(),
  targetIdentifier: z.string(),
  payloadTitle: z.string(),
  payloadBody: z.string(),
  storyPointsOrHours: z.number(),
  billableImpactUsd: z.number(),
  acceptanceCriteria: z.array(z.string()),
});

export type ProposedAction = z.infer<typeof ProposedActionSchema>;

export const AgentAnalysisOutputSchema = z.object({
  workflow: WorkflowTypeSchema,
  executiveSummary: z.string(),
  healthScore: z.number(),
  detectedFindings: z.array(
    z.object({
      severity: RiskLevelSchema,
      category: z.string(),
      evidence: z.string(),
      impact: z.string(),
    })
  ),
  proposedActions: z.array(ProposedActionSchema),
});

export type AgentAnalysisOutput = z.infer<typeof AgentAnalysisOutputSchema>;

export const AnalyzeRequestSchema = z.object({
  workflow: WorkflowTypeSchema,
  inputText: z.string().min(20, "Provide at least 20 characters of context.").max(20000),
  sowBaseline: z.string().max(15000).optional(),
  mode: z.enum(["sandbox", "workspace"]).default("sandbox"),
});

export const DecideActionRequestSchema = z.object({
  proposalId: z.string().min(1).max(120),
  decision: z.enum(["approved", "rejected"]),
  reason: z.string().max(500).optional(),
  editedPayloadBody: z.string().max(8000).optional(),
  sandboxAction: ProposedActionSchema.optional(),
});

export const SaveConnectionSchema = z.object({
  provider: z.enum(["jira", "linear", "github", "slack", "email"]),
  accountLabel: z.string().min(2).max(80),
  rawToken: z.string().min(8).max(2000),
  scopes: z.array(z.string()).min(1).max(20),
});
