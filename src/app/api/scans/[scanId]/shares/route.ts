import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { scans, workspaceShares } from "@/db/schema";
import { getSiteUrl } from "@/lib/seo/siteConfig";
import {
  canAdminWorkspace,
  logSecurityAuditEvent,
  resolveWorkspaceSession,
  sanitizePublicError,
  sha256Hex,
} from "@/lib/security/session";

const CreateShareSchema = z.object({
  label: z.string().trim().max(80).optional(),
  expiresInDays: z.number().int().min(1).max(90).default(14),
  role: z.enum(["read_only_client", "researcher"]).default("read_only_client"),
});

const RevokeShareSchema = z.object({
  shareId: z.string().min(4).max(64),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ scanId: string }> }
) {
  try {
    const { scanId } = await context.params;
    const session = await resolveWorkspaceSession(request);
    if (!canAdminWorkspace(session.role)) {
      return NextResponse.json(
        { error: "Only workspace owners or admins can view share links" },
        { status: 403 }
      );
    }

    const db = await getDb();
    const [scan] = await db.select().from(scans).where(eq(scans.id, scanId)).limit(1);
    if (!scan) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }
    if (scan.workspaceId !== session.workspaceId) {
      return NextResponse.json(
        { error: "Forbidden: scan belongs to another workspace" },
        { status: 403 }
      );
    }

    const rows = await db
      .select({
        id: workspaceShares.id,
        scanId: workspaceShares.scanId,
        role: workspaceShares.role,
        label: workspaceShares.label,
        expiresAt: workspaceShares.expiresAt,
        revokedAt: workspaceShares.revokedAt,
        createdAt: workspaceShares.createdAt,
      })
      .from(workspaceShares)
      .where(eq(workspaceShares.scanId, scanId))
      .orderBy(desc(workspaceShares.createdAt));

    return NextResponse.json({ shares: rows });
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to list share links") },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ scanId: string }> }
) {
  try {
    const { scanId } = await context.params;
    const session = await resolveWorkspaceSession(request);
    if (!canAdminWorkspace(session.role)) {
      return NextResponse.json(
        { error: "Only workspace owners or admins can create share links" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = CreateShareSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid share link payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [scan] = await db.select().from(scans).where(eq(scans.id, scanId)).limit(1);
    if (!scan) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }
    if (scan.workspaceId !== session.workspaceId) {
      return NextResponse.json(
        { error: "Forbidden: scan belongs to another workspace" },
        { status: 403 }
      );
    }

    const rawToken = `sh_${crypto.randomUUID().replace(/-/g, "")}`;
    const tokenHash = await sha256Hex(rawToken);
    const shareId = `shr_${crypto.randomUUID().slice(0, 10)}`;
    const now = Date.now();
    const expiresAt = new Date(now + parsed.data.expiresInDays * 24 * 60 * 60 * 1000).toISOString();

    await db.insert(workspaceShares).values({
      id: shareId,
      tokenHash,
      scanId,
      workspaceId: session.workspaceId,
      role: parsed.data.role,
      label: parsed.data.label ?? "Client read-only share",
      expiresAt,
      revokedAt: null,
      createdAt: new Date(now).toISOString(),
    });

    await logSecurityAuditEvent(db, {
      workspaceId: session.workspaceId,
      actorRole: session.role,
      action: "share_link_created",
      targetId: shareId,
      metadata: { scanId, expiresAt, role: parsed.data.role },
    });

    const origin = (() => {
      try {
        return new URL(request.url).origin;
      } catch {
        return getSiteUrl();
      }
    })();

    return NextResponse.json(
      {
        share: {
          id: shareId,
          scanId,
          role: parsed.data.role,
          label: parsed.data.label ?? "Client read-only share",
          expiresAt,
          shareUrl: `${origin}/results/${scanId}?share=${rawToken}`,
          token: rawToken,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to create share link") },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ scanId: string }> }
) {
  try {
    const { scanId } = await context.params;
    const session = await resolveWorkspaceSession(request);
    if (!canAdminWorkspace(session.role)) {
      return NextResponse.json(
        { error: "Only workspace owners or admins can revoke share links" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = RevokeShareSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "shareId is required to revoke a share link" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [scan] = await db.select().from(scans).where(eq(scans.id, scanId)).limit(1);
    if (!scan || scan.workspaceId !== session.workspaceId) {
      return NextResponse.json({ error: "Scan not found or forbidden" }, { status: 403 });
    }

    const revokedAt = new Date().toISOString();
    await db
      .update(workspaceShares)
      .set({ revokedAt })
      .where(
        and(
          eq(workspaceShares.id, parsed.data.shareId),
          eq(workspaceShares.scanId, scanId)
        )
      );

    await logSecurityAuditEvent(db, {
      workspaceId: session.workspaceId,
      actorRole: session.role,
      action: "share_link_revoked",
      targetId: parsed.data.shareId,
      metadata: { scanId },
    });

    return NextResponse.json({ revoked: true, shareId: parsed.data.shareId, revokedAt });
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to revoke share link") },
      { status: 500 }
    );
  }
}
