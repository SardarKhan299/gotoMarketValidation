"use client";

import { useState } from "react";
import { CalendarClock, ExternalLink, Globe, Newspaper, Search } from "lucide-react";
import type { ScanRow } from "@/db/schema";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CollapsibleCard } from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PrimaryReportTab } from "./types";

const PREVIEW = 4;

function SiteLink({ host, href }: { host: string; href?: string }) {
  return (
    <a
      href={href ?? `https://${host}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-w-0 items-center gap-1 font-medium text-blue-700 hover:underline"
    >
      <span className="truncate">{host}</span>
      <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
    </a>
  );
}

export function Step1FoundationTab({
  primaryTab,
  scan,
  transparencyReport,
}: {
  primaryTab: PrimaryReportTab;
  scan: ScanRow;
  transparencyReport: TransparencyAuditReport;
}) {
  const [showAllPortals, setShowAllPortals] = useState(false);
  const foundation = transparencyReport.step1Foundation;
  if (primaryTab !== "step1_foundation" || !foundation) return null;

  const searched = foundation.websitesSearched ?? [];
  const reached = transparencyReport.part4DiscoveryWebsites;
  const firstHorizon = foundation.macroHorizons[0]?.key;

  return (
    <div role="tabpanel" className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Market basics: {scan.countryName}</h2>
        <p className="mt-0.5 max-w-2xl text-xs text-slate-500">
          Where people in {scan.countryName} talk, what has been in the news lately, and which websites we read.
        </p>
      </div>

      {/* Where people talk */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Globe className="size-4 text-slate-400" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900">Where people talk online</h3>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {foundation.portalGroups.map((group) => {
            const portals = showAllPortals ? group.portals : group.portals.slice(0, PREVIEW);
            return (
              <Card key={group.key} className="gap-3 py-4">
                <CardHeader className="px-4">
                  <CardTitle className="text-[13px]">{group.title}</CardTitle>
                  <CardDescription className="text-[11px]">{group.evidenceClassFocus}</CardDescription>
                  <CardAction>
                    <Badge variant="secondary">{group.portals.length}</Badge>
                  </CardAction>
                </CardHeader>
                <CardContent className="space-y-2 px-4">
                  {group.portals.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-xs text-slate-500">
                      Nothing found here in this scan.
                    </p>
                  ) : (
                    portals.map((portal) => (
                      <div key={`${group.key}-${portal.domainHost}`} className="rounded-lg bg-slate-50 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <SiteLink host={portal.domainHost} />
                          <Badge variant="outline" className="tabular-nums">
                            {portal.evidenceCount} posts
                          </Badge>
                        </div>
                        {portal.sampleHeadline && (
                          <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-600">{portal.sampleHeadline}</p>
                        )}
                        {portal.url && (
                          <a
                            href={portal.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-700 hover:underline"
                          >
                            Example post <ExternalLink className="size-2.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
        {foundation.portalGroups.some((g) => g.portals.length > PREVIEW) && (
          <div className="flex justify-center">
            <Button variant="outline" size="sm" className="min-h-10" onClick={() => setShowAllPortals((v) => !v)}>
              {showAllPortals ? "Show fewer" : "Show all websites"}
            </Button>
          </div>
        )}
      </section>

      {/* News by time window */}
      {foundation.macroHorizons.length > 0 && (
        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Newspaper className="size-4 text-slate-400" aria-hidden="true" />
              What&apos;s been happening lately
            </CardTitle>
            <CardDescription>News and trends from the last 1, 3 and 6 months that could affect these ideas.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue={firstHorizon}>
              <TabsList>
                {foundation.macroHorizons.map((h) => (
                  <TabsTrigger key={h.key} value={h.key}>
                    <CalendarClock aria-hidden="true" />
                    {h.timeframeLabel}
                    <Badge variant="secondary" className="px-1.5 text-[10px]">{h.signals.length}</Badge>
                  </TabsTrigger>
                ))}
              </TabsList>
              {foundation.macroHorizons.map((h) => (
                <TabsContent key={h.key} value={h.key} className="space-y-3">
                  <p className="text-xs font-medium text-slate-700">{h.focusTitle}</p>
                  {h.signals.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                      No news found for this time window. Run a fresh scan to collect it.
                    </p>
                  ) : (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {h.signals.map((sig) => (
                        <li key={`${h.key}-${sig.evidenceCode}`} className="flex flex-col rounded-lg border border-slate-200 p-3">
                          <p className="text-[13px] font-medium leading-snug text-slate-900">{sig.headline}</p>
                          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-slate-500">
                            <SiteLink host={sig.domainHost} href={sig.sourceUrl} />
                            <span className="tabular-nums">{sig.publishedDate}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>
      )}

      {/* Websites */}
      <div className="grid gap-3 lg:grid-cols-2">
        <CollapsibleCard
          title={
            <>
              <Search className="size-4 text-slate-400" aria-hidden="true" />
              Websites we searched
            </>
          }
          meta={<Badge variant="secondary">{searched.length} sites · {transparencyReport.part3ExecutedQueries.length} searches</Badge>}
        >
          <ul className="max-h-[380px] divide-y divide-slate-100 overflow-y-auto">
            {searched.map((ws) => (
              <li key={ws.targetDomain} className="px-4 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <SiteLink host={ws.targetDomain} />
                  <span className="shrink-0 tabular-nums text-slate-500">
                    {ws.queriesExecuted} searches · {ws.totalResults} results
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">{ws.platforms.join(", ")}</p>
              </li>
            ))}
          </ul>
        </CollapsibleCard>

        <CollapsibleCard
          title={
            <>
              <Globe className="size-4 text-slate-400" aria-hidden="true" />
              Websites with useful data
            </>
          }
          meta={<Badge variant="success">{reached.length} sites · {transparencyReport.part1Breakdown.totalItems} items</Badge>}
        >
          <ul className="max-h-[380px] divide-y divide-slate-100 overflow-y-auto">
            {reached.map((site) => (
              <li key={site.domainHost} className="px-4 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <SiteLink host={site.domainHost} />
                  <Badge variant="outline" className="tabular-nums">{site.itemCount} pages</Badge>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">{site.platforms.join(", ")}</p>
              </li>
            ))}
          </ul>
        </CollapsibleCard>
      </div>
    </div>
  );
}
