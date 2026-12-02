import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { runAutonomousAnalysis } from "./src/lib/agent/analyzer.ts";
import {
  AnalyzeRequestSchema,
  DecideActionRequestSchema,
  SaveConnectionSchema,
} from "./src/lib/agent/schemas.ts";
import { executeApprovedExternalWrite } from "./src/lib/connectors/executor.ts";
import { buildAuditEntry } from "./src/lib/security/audit.ts";
import { isMasterKeyConfigured } from "./src/lib/security/crypto.ts";
import {
  appendAuditLog,
  enqueueProposals,
  findProposal,
  getAuditIntegrity,
  getLatestAuditHash,
  listAuditLogs,
  listConnections,
  listProposals,
  updateProposalDecision,
  upsertEncryptedConnection,
} from "./src/lib/store/workspace-store.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: "1mb" }));

  // Health & Runtime Mode
  app.get("/api/health", (_req, res) => {
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    const supabaseConfigured = Boolean(
      process.env.VITE_SUPABASE_URL?.trim() &&
        process.env.VITE_SUPABASE_ANON_KEY?.trim()
    );
    const encryptionKeyConfigured = isMasterKeyConfigured();

    res.json({
      ok: true,
      product: "AutoPilot PM",
      securityModel: "Read-Autonomous, Write-Gated",
      runtime: {
        mode:
          geminiConfigured && supabaseConfigured
            ? "production"
            : "local-sandbox-ready",
        geminiConfigured,
        supabaseConfigured,
        encryptionKeyConfigured,
      },
      timestamp: new Date().toISOString(),
    });
  });

  // Strict Read-Only Autonomous Analysis
  app.post("/api/agent/analyze", async (req, res) => {
    try {
      const parsed = AnalyzeRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid analysis payload",
          details: parsed.error.flatten(),
        });
        return;
      }

      const { workflow, inputText, sowBaseline, mode } = parsed.data;
      const { analysis, engine, model } = await runAutonomousAnalysis({
        workflow,
        inputText,
        sowBaseline,
      });

      if (mode === "workspace") {
        const queuedProposals = enqueueProposals({
          workflow,
          actions: analysis.proposedActions,
        });

        res.json({
          mode: "workspace",
          engine,
          model,
          analysis,
          queuedProposals,
          writeGateNotice:
            "Zero external writes executed. All proposed actions are queued as pending_approval.",
        });
        return;
      }

      const sandboxProposals = analysis.proposedActions.map((action, index) => ({
        id: `sbx-${Date.now()}-${index}`,
        workspaceId: "public-sandbox",
        workflow,
        action,
        status: "pending_approval" as const,
        proposedBy: "autopilot-agent-v1",
        decidedBy: null,
        decisionReason: null,
        executionReceipt: null,
        createdAt: new Date().toISOString(),
        decidedAt: null,
      }));

      res.json({
        mode: "sandbox",
        engine,
        model,
        analysis,
        queuedProposals: sandboxProposals,
        writeGateNotice:
          "Sandbox Read-Autonomous complete. Click Approve & Execute or Reject to test the Write-Gate.",
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Autonomous analysis failed.";
      res.status(500).json({ error: message });
    }
  });

  // Approval Queue Reader
  app.get("/api/proposals", (_req, res) => {
    res.json({ proposals: listProposals() });
  });

  // Write-Gate Enforcement & Connector Execution
  app.post("/api/actions/decide", async (req, res) => {
    try {
      const parsed = DecideActionRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid decision request",
          details: parsed.error.flatten(),
        });
        return;
      }

      const { proposalId, decision, reason, editedPayloadBody, sandboxAction } =
        parsed.data;
      const isSandbox = proposalId.startsWith("sbx-");
      const actorEmail = "pm-demo@agency.local";

      if (isSandbox && sandboxAction) {
        if (decision === "rejected") {
          const auditEntry = buildAuditEntry({
            workspaceId: "public-sandbox",
            proposalId,
            actorType: "human_pm",
            actorIdentifier: "sandbox-visitor",
            eventType: "PROPOSAL_REJECTED",
            targetSystem: sandboxAction.targetSystem,
            summary: `Human PM rejected "${sandboxAction.title}". Zero external writes occurred.`,
            metadata: { reason: reason ?? "Rejected in sandbox" },
            previousHash: "SANDBOX_PREV_HASH",
          });

          res.json({
            status: "rejected",
            proposalId,
            executionReceipt: null,
            auditEntry,
          });
          return;
        }

        const receipt = await executeApprovedExternalWrite({
          proposalId,
          action: sandboxAction,
          approvedBy: "sandbox-visitor",
          editedPayloadBody,
        });

        const auditEntry = buildAuditEntry({
          workspaceId: "public-sandbox",
          proposalId,
          actorType: "human_pm",
          actorIdentifier: "sandbox-visitor",
          eventType: "PROPOSAL_APPROVED_AND_EXECUTED",
          targetSystem: sandboxAction.targetSystem,
          summary: `Human PM approved & executed "${sandboxAction.title}" (${receipt.externalReferenceId}).`,
          metadata: {
            externalReferenceId: receipt.externalReferenceId,
            connectorMode: receipt.mode,
          },
          previousHash: "SANDBOX_PREV_HASH",
        });

        res.json({
          status: "executed",
          proposalId,
          executionReceipt: receipt,
          auditEntry,
        });
        return;
      }

      const proposal = findProposal(proposalId);
      if (!proposal) {
        res.status(404).json({ error: "Proposal not found in active workspace." });
        return;
      }

      if (proposal.status !== "pending_approval") {
        res.status(409).json({
          error: `Write-Gate blocked duplicate transition: proposal is already ${proposal.status}.`,
        });
        return;
      }

      if (decision === "rejected") {
        const updated = updateProposalDecision({
          proposalId,
          status: "rejected",
          decidedBy: actorEmail,
          reason: reason ?? "Rejected by Human PM",
          executionReceipt: null,
        });

        const auditEntry = appendAuditLog(
          buildAuditEntry({
            workspaceId: proposal.workspaceId,
            proposalId,
            actorType: "human_pm",
            actorIdentifier: actorEmail,
            eventType: "PROPOSAL_REJECTED",
            targetSystem: proposal.action.targetSystem,
            summary: `Rejected "${proposal.action.title}". External write permanently blocked.`,
            metadata: {
              reason: reason ?? "No reason provided",
              targetIdentifier: proposal.action.targetIdentifier,
            },
            previousHash: getLatestAuditHash(proposal.workspaceId),
          })
        );

        res.json({ proposal: updated, auditEntry });
        return;
      }

      const receipt = await executeApprovedExternalWrite({
        proposalId,
        action: proposal.action,
        approvedBy: actorEmail,
        editedPayloadBody,
      });

      const updated = updateProposalDecision({
        proposalId,
        status: "executed",
        decidedBy: actorEmail,
        reason: reason ?? "Approved by Human PM",
        editedPayloadBody,
        executionReceipt: receipt,
      });

      const auditEntry = appendAuditLog(
        buildAuditEntry({
          workspaceId: proposal.workspaceId,
          proposalId,
          actorType: "human_pm",
          actorIdentifier: actorEmail,
          eventType: "PROPOSAL_APPROVED_AND_EXECUTED",
          targetSystem: proposal.action.targetSystem,
          summary: `Approved & executed "${proposal.action.title}" -> ${receipt.externalReferenceId}.`,
          metadata: {
            externalReferenceId: receipt.externalReferenceId,
            connectorMode: receipt.mode,
            targetIdentifier: proposal.action.targetIdentifier,
          },
          previousHash: getLatestAuditHash(proposal.workspaceId),
        })
      );

      res.json({ proposal: updated, auditEntry });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to process Write-Gate decision.";
      res.status(500).json({ error: message });
    }
  });

  // Immutable Audit Log Reader
  app.get("/api/audit-logs", (_req, res) => {
    res.json({
      auditLogs: listAuditLogs(),
      integrity: getAuditIntegrity(),
    });
  });

  // AES-256-GCM Encrypted OAuth Vault
  app.get("/api/connections", (_req, res) => {
    const sanitized = listConnections().map((c) => ({
      id: c.id,
      provider: c.provider,
      accountLabel: c.accountLabel,
      encryptedPreview: `${c.encryptedToken.slice(0, 28)}... (AES-256-GCM)`,
      tokenFingerprint: c.tokenFingerprint,
      scopes: c.scopes,
      status: c.status,
      updatedAt: c.updatedAt,
    }));

    res.json({ connections: sanitized });
  });

  app.post("/api/connections", (req, res) => {
    try {
      const parsed = SaveConnectionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid OAuth connection input",
          details: parsed.error.flatten(),
        });
        return;
      }

      const { connection, auditEntry, usingEphemeralDevKey } =
        upsertEncryptedConnection({
          provider: parsed.data.provider,
          accountLabel: parsed.data.accountLabel,
          rawToken: parsed.data.rawToken,
          scopes: parsed.data.scopes,
          actorIdentifier: "pm-demo@agency.local",
        });

      res.json({
        connection: {
          id: connection.id,
          provider: connection.provider,
          accountLabel: connection.accountLabel,
          encryptedPreview: `${connection.encryptedToken.slice(0, 28)}... (AES-256-GCM)`,
          tokenFingerprint: connection.tokenFingerprint,
          scopes: connection.scopes,
          status: connection.status,
          updatedAt: connection.updatedAt,
        },
        auditEntry,
        usingEphemeralDevKey,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to encrypt OAuth token.";
      res.status(500).json({ error: message });
    }
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build artifacts not found. Run npm run build.");
      }
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`AutoPilot PM listening on http://localhost:${port}`);
  });
}

startServer();
