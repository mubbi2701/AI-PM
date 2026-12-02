import type { WorkflowType } from "./schemas";

export interface WorkflowPreset {
  id: WorkflowType;
  label: string;
  shortTitle: string;
  badge: string;
  description: string;
  defaultSowBaseline?: string;
  defaultInput: string;
}

export const WORKFLOW_PRESETS: Record<WorkflowType, WorkflowPreset> = {
  sprint_radar: {
    id: "sprint_radar",
    label: "Sprint Risk & Blocker Radar",
    shortTitle: "Sprint Radar",
    badge: "Jira + GitHub + Slack",
    description:
      "Detects stalled Jira tickets, unreviewed PRs > 48h, and silent Slack blockers before sprint burn-down collapses.",
    defaultInput: `[JIRA SPRINT-42 | Ends in 36 hours]
- PROJ-401 (5 pts, High): "Stripe Webhook Idempotency & Retry Queue" | Status: In Review for 62 hours | Assignee: @maya
- PROJ-404 (8 pts, Critical): "Multi-Tenant SSO SAML Callback" | Status: In Progress for 5 days, 0 commits since Tuesday | Assignee: @devon
- PROJ-409 (3 pts, Medium): "CSV Export Memory Leak Fix" | Status: Blocked (waiting on DevOps IAM role) | Assignee: @liam

[GITHUB OPEN PULL REQUESTS]
- PR #884: "feat(billing): idempotent webhook processor" by @maya — Opened 64h ago, 0 reviews, requested reviewer: @alex (on PTO until Friday?)
- PR #891: "fix(auth): SAML relay state validation" by @devon — Draft PR, CI failing on integration-auth suite for 28h

[SLACK #eng-delivery]
- @devon (Yesterday 4:10 PM): "Hey @devops anyone have staging Okta metadata XML? Still stuck testing SAML." (0 replies)
- @maya (2 days ago): "PR #884 is ready whenever someone has eyes on it." (0 replies)`,
  },
  meeting_to_stories: {
    id: "meeting_to_stories",
    label: "Meeting Transcript → Jira Stories",
    shortTitle: "Transcript → Stories",
    badge: "Zoom / Meet → Jira",
    description:
      "Converts raw engineering & client call transcripts into structured Jira stories with testable Acceptance Criteria.",
    defaultInput: `[MEETING TRANSCRIPT — Fintech Client Sync — 2026-12-01]
Sarah (Client VP Product): "Before beta launch next Thursday, compliance needs an Audit Export button on the Admin Billing page. Admins should download a CSV of all invoice adjustments from the last 90 days, and it has to mask the last 4 digits of bank accounts."
Marcus (Tech Lead): "Got it. If the CSV has more than 10,000 rows we shouldn't block the HTTP request—we should generate it async in a background job and email a signed S3 link valid for 15 minutes."
Elena (PM): "Also remember our earlier note: failed webhook deliveries from Plaid need an automatic retry banner in the dashboard so ops isn't blind when a bank sync drops."
Marcus: "Right, show a dismissible warning banner if 3 consecutive Plaid syncs fail, with a 'Retry Sync Now' button restricted to Workspace Owners."`,
  },
  scope_guard: {
    id: "scope_guard",
    label: "SOW Scope-Creep Guard",
    shortTitle: "Scope-Creep Guard",
    badge: "SOW + Client Slack → Change Order",
    description:
      "Compares incoming client requests against your signed SOW clauses and drafts billable Change Orders automatically.",
    defaultSowBaseline: `SIGNED SOW v2.1 — Acme Logistics Portal ($175/hr blended rate)
INCLUDED DELIVERABLES:
1. Core Web Portal with Email/Password + Magic Link authentication.
2. PostgreSQL reporting dashboard with standard CSV export.
3. HubSpot CRM lead webhook (one-way push on signup).

EXPLICIT EXCLUSIONS:
- Enterprise SSO (SAML 2.0 / Okta / Azure AD) is Phase 2 and out of scope.
- Bi-directional ERP / Salesforce / NetSuite synchronization is excluded.
- Custom native iOS/Android mobile applications are excluded.`,
    defaultInput: `[CLIENT SLACK #acme-client-delivery]
Rachel (Acme VP Ops): "Hey team! Quick ask before Friday's demo—our IT security lead says we actually need Okta SAML SSO turned on for all 400 employees, plus could you sync invoice statuses bi-directionally with our Salesforce org? Should be pretty quick since you already have auth and HubSpot wired up, right? Let's squeeze that into this sprint!"`,
  },
};
