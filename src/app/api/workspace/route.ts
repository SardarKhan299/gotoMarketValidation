import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { securityAuditEvents } from "@/db/schema";
import {
  buildSessionSetCookieHeader,
  canAdminWorkspace,
  DEFAULT_WORKSPACE_ID,
  logSecurityAuditEvent,
  resolveWorkspaceSession,
  sanitizePublicError,
  signSessionToken,
} from "@/lib/security/session";

const SwitchWorkspaceSchema = z.object({
  workspaceId: z
    .string()
    .trim()
    .min(3)
    .max(48)
    .regex(/^[a-zA-Z0-9_-]+$/, "workspaceId may only contain letters, digits, hyphens, and underscores")
    .default(DEFAULT_WORKSPACE_ID),
  role: z
    .enum(["owner", "admin", "researcher", "read_only_client"])
    .default("owner"),
  userId: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-zA-Z0-9_.-]+$/)
    .optional(),
});

export async function GET(request: Request) {
  try {
    const session = await resolveWorkspaceSession(request);
    const db = await getDb();

    const auditEvents = canAdminWorkspace(session.role)
      ? await db
          .select()
          .from(securityAuditEvents)
          .where(eq(securityAuditEvents.workspaceId, session.workspaceId))
          .orderBy(desc(securityAuditEvents.createdAt))
          .limit(25)
      : [];

    const headers = new Headers();
    if (!session.authenticatedCookie) {
      const signed = await signSessionToken({
        workspaceId: session.workspaceId,
        userId: session.userId,
        role: session.role,
        issuedAt: session.issuedAt,
      });
      headers.set("Set-Cookie", buildSessionSetCookieHeader(signed, request.url));
    }

    return NextResponse.json(
      {
        session: {
          workspaceId: session.workspaceId,
          userId: session.userId,
          role: session.role,
        },
        auditEvents,
      },
      { headers }
    );
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to resolve workspace session") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = SwitchWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid workspace configuration", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const nextSession = {
      workspaceId: parsed.data.workspaceId,
      userId: parsed.data.userId ?? `user_${parsed.data.role}`,
      role: parsed.data.role,
      issuedAt: Date.now(),
    };

    const token = await signSessionToken(nextSession);
    const db = await getDb();
    await logSecurityAuditEvent(db, {
      workspaceId: nextSession.workspaceId,
      actorRole: nextSession.role,
      action: "workspace_session_updated",
      targetId: nextSession.workspaceId,
      metadata: { role: nextSession.role },
    });

    return NextResponse.json(
      {
        ok: true,
        session: nextSession,
      },
      {
        headers: {
          "Set-Cookie": buildSessionSetCookieHeader(token, request.url),
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to update workspace session") },
      { status: 500 }
    );
  }
}
