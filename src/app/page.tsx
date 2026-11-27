import React from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { desc, eq } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { ensureCountryPacksSeeded, getDb } from "@/db";
import { scans, type ScanJobRow, type ScanRow } from "@/db/schema";
import {
  TIER1_COUNTRY_LIST,
  TIER2_COUNTRY_LIST,
  TIER3_COUNTRY_LIST,
  TIER4_COUNTRY_LIST,
} from "@/db/seedCountryPacks";
import { isSupportedCountryCode } from "@/lib/capabilities/markets";
import { listWorkspaceJobs } from "@/lib/engine/jobRunner";
import { SHORT_CODE_TO_SEO_SLUG } from "@/lib/seo/siteConfig";
import {
  DEFAULT_WORKSPACE_ID,
  sanitizePublicError,
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type WorkspaceRole,
} from "@/lib/security/session";
import {
  WorkspaceDashboard,
  type WorkspaceSection,
} from "@/components/workspace/WorkspaceDashboard";

export const dynamic = "force-dynamic";

function resolveQueryParams(raw: Record<string, string | string[] | undefined>) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") params.set(k, v);
    else if (Array.isArray(v) && v[0]) params.set(k, v[0]);
  }
  const countryParam = params.get("country")?.trim().toUpperCase();
  const viewParam = params.get("view")?.trim().toLowerCase();
  const allowedViews: WorkspaceSection[] = [
    "overview",
    "new",
    "scans",
    "benchmarks",
    "reports",
    "settings",
  ];
  const initialSection: WorkspaceSection = countryParam
    ? "new"
    : allowedViews.includes(viewParam as WorkspaceSection)
      ? (viewParam as WorkspaceSection)
      : "overview";
  return { countryParam, initialSection };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedSearch = await searchParams;
  const { countryParam, initialSection } = resolveQueryParams(resolvedSearch);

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

  let initialScans: ScanRow[] = [];
  let initialJobs: ScanJobRow[] = [];
  let initialLoadError: string | null = null;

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
    initialScans = scanRows;
    initialJobs = jobRows;
  } catch (err) {
    initialLoadError = sanitizePublicError(
      err,
      "Unable to load persisted workspace scans"
    );
  }

  const totalSupportedMarkets =
    TIER1_COUNTRY_LIST.length +
    TIER2_COUNTRY_LIST.length +
    TIER3_COUNTRY_LIST.length +
    TIER4_COUNTRY_LIST.length;

  const validatedCountryParam =
    countryParam && isSupportedCountryCode(countryParam) ? countryParam : undefined;
  const effectiveSection: WorkspaceSection = validatedCountryParam
    ? "new"
    : countryParam
      ? "overview"
      : initialSection;
  const latestScan = initialScans[0];
  const latestMarketBriefSlug = latestScan
    ? SHORT_CODE_TO_SEO_SLUG[latestScan.countryCode.toLowerCase()]
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            Market Validation Workspace · {totalSupportedMarkets} Supported Countries (T1–T4)
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Country Market Research &amp; Opportunity Scoring
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Harvest live public market friction, score opportunities deterministically (0–100), and model country acquisition benchmarks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {latestMarketBriefSlug && (
            <Link
              href={`/markets/${latestMarketBriefSlug}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <span>{latestScan.countryCode} Brief</span>
            </Link>
          )}
          {latestScan && (
            <Link
              href={`/results/${latestScan.id}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition hover:bg-slate-50"
            >
              <span>Latest: {latestScan.countryName}</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                {latestScan.totalCollected} items
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      <WorkspaceDashboard
        initialScans={initialScans}
        initialJobs={initialJobs}
        initialWorkspaceId={workspaceId}
        initialRole={role}
        initialLoadError={initialLoadError}
        initialSection={effectiveSection}
        initialCountryCode={validatedCountryParam}
        totalSupportedMarkets={totalSupportedMarkets}
      />
    </div>
  );
}
