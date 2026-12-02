# AutoPilot PM — Autonomous AI Delivery Manager

Read-Autonomous, Write-Gated AI Delivery Manager for software agencies. Built with React 19, TypeScript, Tailwind CSS, Express, Zod Structured Outputs, AES-256-GCM Token Encryption, and a PostgreSQL multi-tenant RLS schema (`supabase/schema.sql`).

## Features

- **`/`** — Landing page and **No-Login Interactive Agent Sandbox** supporting Sprint Risk & Blocker Radar, Meeting Transcript → Jira Stories, and SOW Scope-Creep Guard with a live Human Write-Gate.
- **`/security`** — Security & Trust Center detailing the Read-Autonomous / Write-Gated pipeline, AES-256-GCM token vault, PostgreSQL RLS isolation, and SHA-256 hash-chained audit ledger.
- **`/pricing`** — Commercial SaaS tiers (`$0` Starter, `$29/mo` Pro, `$79/mo` Agency) with monthly/annual billing toggle.
- **`/dashboard`** — Delivery Control Center featuring the editable Write-Gate Approval Queue, AES-256-GCM OAuth Token Vault, and verified SHA-256 Hash-Chained Audit Log.

## Running Locally

```bash
npm install
npm run dev
```
