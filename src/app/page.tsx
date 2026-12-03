import React from "react";
import { isSupportedCountryCode } from "@/lib/capabilities/markets";
import { loadWorkspaceData, TOTAL_SUPPORTED_MARKETS } from "@/lib/workspace/loadWorkspaceData";
import { WorkspaceDashboard } from "@/components/workspace/WorkspaceDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedSearch = await searchParams;
  const rawCountry = resolvedSearch.country;
  const countryParam = (Array.isArray(rawCountry) ? rawCountry[0] : rawCountry)?.trim().toUpperCase();
  const rawTopic = resolvedSearch.topic;
  const topicParam = (Array.isArray(rawTopic) ? rawTopic[0] : rawTopic)?.trim().slice(0, 120) || undefined;

  const { workspaceId, role, jobs: initialJobs } = await loadWorkspaceData();

  const validatedCountryParam =
    countryParam && isSupportedCountryCode(countryParam) ? countryParam : undefined;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 ">
          Find the market worth building for
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Pick a country and a problem. We score real demand from 0 to 100.
        </p>
      </header>

      <WorkspaceDashboard
        initialJobs={initialJobs}
        initialWorkspaceId={workspaceId}
        initialRole={role}
        initialCountryCode={validatedCountryParam}
        initialTopic={topicParam}
        totalSupportedMarkets={TOTAL_SUPPORTED_MARKETS}
      />
    </div>
  );
}
