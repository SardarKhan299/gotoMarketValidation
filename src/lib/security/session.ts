import { and, eq, isNull } from "drizzle-orm";
import { getCloudflareEnv, type AppDb } from "@/db";
import {
  rateLimitBuckets,
  securityAuditEvents,
  workspaceShares,
  type ScanRow,
} from "@/db/schema";

export type WorkspaceRole = "owner" | "admin" | "researcher" | "read_only_client";

export interface WorkspaceSession {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  issuedAt: number;
  authenticatedCookie: boolean;
}

export const SESSION_COOKIE_NAME = "gtm_ws_session";
export const DEFAULT_WORKSPACE_ID = "ws_default";

async function resolveSigningSecret(): Promise<string> {
  if (process.env.WORKSPACE_AUTH_SECRET && process.env.WORKSPACE_AUTH_SECRET.length >= 16) {
    return process.env.WORKSPACE_AUTH_SECRET;
  }
  try {
    const env = (await getCloudflareEnv()) as unknown as Record<string, unknown>;
    if (typeof env.WORKSPACE_AUTH_SECRET === "string" && env.WORKSPACE_AUTH_SECRET.length >= 16) {
      return env.WORKSPACE_AUTH_SECRET;
    }
  } catch {
    // Cloudflare context unavailable (plain Node dev) — process.env already checked
  }
  throw new Error(
    "WORKSPACE_AUTH_SECRET is not set (min 16 chars). Add it to .env / .dev.vars, or `wrangler secret put WORKSPACE_AUTH_SECRET` in production."
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function hmacSign(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return toBase64Url(new Uint8Array(sig));
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function signSessionToken(session: Omit<WorkspaceSession, "authenticatedCookie">): Promise<string> {
  const secret = await resolveSigningSecret();
  const json = JSON.stringify({
    w: session.workspaceId,
    u: session.userId,
    r: session.role,
    t: session.issuedAt,
  });
  const body = toBase64Url(new TextEncoder().encode(json));
  const sig = await hmacSign(body, secret);
  return `${body}.${sig}`;
}

export async function verifySessionToken(token: string): Promise<WorkspaceSession | null> {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  try {
    const secret = await resolveSigningSecret();
    const expectedSig = await hmacSign(parts[0], secret);
    if (expectedSig.length !== parts[1].length) return null;
    let diff = 0;
    for (let i = 0; i < expectedSig.length; i++) {
      diff |= expectedSig.charCodeAt(i) ^ parts[1].charCodeAt(i);
    }
    if (diff !== 0) return null;

    const decoded = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[0]))) as {
      w?: string;
      u?: string;
      r?: WorkspaceRole;
      t?: number;
    };
    if (
      !decoded.w ||
      !decoded.u ||
      !decoded.r ||
      !["owner", "admin", "researcher", "read_only_client"].includes(decoded.r)
    ) {
      return null;
    }
    return {
      workspaceId: decoded.w,
      userId: decoded.u,
      role: decoded.r,
      issuedAt: Number(decoded.t ?? Date.now()),
      authenticatedCookie: true,
    };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export async function resolveWorkspaceSession(request?: Request): Promise<WorkspaceSession> {
  if (request) {
    const authBearer = request.headers.get("authorization");
    if (authBearer?.startsWith("Bearer ")) {
      const verified = await verifySessionToken(authBearer.slice(7).trim());
      if (verified) return verified;
    }
    const cookies = parseCookies(request.headers.get("cookie"));
    const rawCookie = cookies[SESSION_COOKIE_NAME];
    if (rawCookie) {
      const verified = await verifySessionToken(rawCookie);
      if (verified) return verified;
    }
  }
  return {
    workspaceId: DEFAULT_WORKSPACE_ID,
    userId: "workspace-owner",
    role: "owner",
    issuedAt: Date.now(),
    authenticatedCookie: false,
  };
}

export function buildSessionSetCookieHeader(token: string, requestUrl?: string): string {
  const isSecure = requestUrl ? requestUrl.startsWith("https://") : process.env.NODE_ENV === "production";
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${60 * 60 * 24 * 30}`,
  ];
  if (isSecure) parts.push("Secure");
  return parts.join("; ");
}

export function canWriteWorkspace(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin" || role === "researcher";
}

export function canAdminWorkspace(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin";
}

export async function verifyScanAccess(options: {
  db: AppDb;
  scan: Pick<ScanRow, "id" | "workspaceId">;
  session: WorkspaceSession;
  shareToken?: string | null;
  requireWrite?: boolean;
}): Promise<{ allowed: boolean; viaShare?: boolean; effectiveRole: WorkspaceRole; reason?: string }> {
  const scanWs = options.scan.workspaceId || DEFAULT_WORKSPACE_ID;

  if (scanWs === options.session.workspaceId) {
    if (options.requireWrite && !canWriteWorkspace(options.session.role)) {
      return {
        allowed: false,
        effectiveRole: options.session.role,
        reason: "Read-only client role cannot modify or mutate research data",
      };
    }
    return { allowed: true, effectiveRole: options.session.role };
  }

  if (options.shareToken && !options.requireWrite) {
    const tokenHash = await sha256Hex(options.shareToken.trim());
    const [share] = await options.db
      .select()
      .from(workspaceShares)
      .where(
        and(
          eq(workspaceShares.scanId, options.scan.id),
          eq(workspaceShares.tokenHash, tokenHash),
          isNull(workspaceShares.revokedAt)
        )
      )
      .limit(1);

    if (share) {
      const expiresMs = Date.parse(share.expiresAt);
      if (!Number.isNaN(expiresMs) && expiresMs > Date.now()) {
        return {
          allowed: true,
          viaShare: true,
          effectiveRole: share.role,
        };
      }
      return {
        allowed: false,
        effectiveRole: "read_only_client",
        reason: "Share link has expired",
      };
    }
  }

  return {
    allowed: false,
    effectiveRole: options.session.role,
    reason: "Scan belongs to a different workspace",
  };
}

export async function checkRateLimit(options: {
  db: AppDb;
  bucketKey: string;
  maxRequests: number;
  windowMs: number;
}): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  const now = Date.now();
  try {
    const [existing] = await options.db
      .select()
      .from(rateLimitBuckets)
      .where(eq(rateLimitBuckets.key, options.bucketKey))
      .limit(1);

    if (!existing || now - existing.windowStartMs >= options.windowMs) {
      await options.db
        .insert(rateLimitBuckets)
        .values({
          key: options.bucketKey,
          windowStartMs: now,
          count: 1,
        })
        .onConflictDoUpdate({
          target: rateLimitBuckets.key,
          set: { windowStartMs: now, count: 1 },
        });
      return { allowed: true, remaining: options.maxRequests - 1, retryAfterSeconds: 0 };
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.windowStartMs + options.windowMs - now) / 1000)
      );
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    const nextCount = existing.count + 1;
    await options.db
      .update(rateLimitBuckets)
      .set({ count: nextCount })
      .where(eq(rateLimitBuckets.key, options.bucketKey));

    return {
      allowed: true,
      remaining: Math.max(0, options.maxRequests - nextCount),
      retryAfterSeconds: 0,
    };
  } catch {
    // Fail open only if rate_limit_buckets table isn't migrated yet
    return { allowed: true, remaining: 1, retryAfterSeconds: 0 };
  }
}

export function extractClientRateKey(request: Request, prefix: string, workspaceId: string): string {
  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local";
  return `${prefix}:${workspaceId}:${ip}`;
}

export async function logSecurityAuditEvent(
  db: AppDb,
  event: {
    workspaceId: string;
    actorRole: string;
    action: string;
    targetId?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    await db.insert(securityAuditEvents).values({
      id: `aud_${crypto.randomUUID().slice(0, 12)}`,
      workspaceId: event.workspaceId,
      actorRole: event.actorRole,
      action: event.action,
      targetId: event.targetId ?? null,
      metadataJson: event.metadata ? JSON.stringify(event.metadata) : null,
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Non-fatal if audit table is unavailable
  }
}

export function sanitizePublicError(error: unknown, fallbackMessage: string): string {
  if (!(error instanceof Error)) return fallbackMessage;
  const msg = error.message || "";
  if (
    /SQLITE|D1_ERROR|syntax error|secret|token|api[_-]?key|stack|EPERM|ENOENT/i.test(msg)
  ) {
    return fallbackMessage;
  }
  return msg.slice(0, 220) || fallbackMessage;
}
