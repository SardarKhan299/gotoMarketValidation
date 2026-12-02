import { cookies } from "next/headers";
import { desc, eq } from "drizzle-orm";
import { ensureCountryPacksSeeded, getDb } from "@/db";
import { scans, type ScanJobRow, type ScanRow } from "@/db/schema";
import {
  TIER1_COUNTRY_LIST,
  TIER2_COUNTRY_LIST,
  TIER3_COUNTRY_LIST,
  TIER4_COUNTRY_LIST,
} from "@/db/seedCountryPacks";
import { listWorkspaceJobs } from "@/lib/engine/jobRunner";
import {
  DEFAULT_WORKSPACE_ID,
  sanitizePublicError,
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type WorkspaceRole,
} from "@/lib/security/session";

export const TOTAL_SUPPORTED_MARKETS =
  TIER1_COUNTRY_LIST.length +
  TIER2_COUNTRY_LIST.length +
  TIER3_COUNTRY_LIST.length +
  TIER4_COUNTRY_LIST.length;

export interface WorkspaceData {
  workspaceId: string;
  role: WorkspaceRole;
  scans: ScanRow[];
  jobs: ScanJobRow[];
  loadError: string | null;
}

/** Resolves the workspace session cookie and loads its recent scans + jobs from D1. */
export async function loadWorkspaceData(): Promise<WorkspaceData> {
  let workspaceId = DEFAULT_WORKSPACE_ID;
  let role: WorkspaceRole = "owner";

  try {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (rawCookie) {
      const verified = await verifySessionToken(rawCookie);
      if (verified) {
        workspaceId = verified.workspaceId;
        role = verified.role;
      }
    }
  } catch {
    // Default workspace fallback
  }

  try {
    const db = await getDb();
    await ensureCountryPacksSeeded(db);
    const [scanRows, jobRows] = await Promise.all([
      db
        .select()
        .from(scans)
        .where(eq(scans.workspaceId, workspaceId))
        .orderBy(desc(scans.createdAt))
        .limit(30),
      listWorkspaceJobs(db, workspaceId, 15),
    ]);
    return { workspaceId, role, scans: scanRows, jobs: jobRows, loadError: null };
  } catch (err) {
    return {
      workspaceId,
      role,
      scans: [],
      jobs: [],
      loadError: sanitizePublicError(err, "Unable to load persisted workspace scans"),
    };
  }
}
