"use client";

import { ExternalLink } from "lucide-react";
import type { ScanRow } from "@/db/schema";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import type { PrimaryReportTab } from "./types";

export function Step1FoundationTab({
  primaryTab,
  scan,
  transparencyReport,
}: {
  primaryTab: PrimaryReportTab;
  scan: ScanRow;
  transparencyReport: TransparencyAuditReport;
}) {
  return (
    <>
      {/* =====================================================================
          STEP 1: COUNTRY MARKET INTELLIGENCE, PORTALS & MACRO CONTEXT (1M / 3M / 6M)
         ===================================================================== */}
      {primaryTab === "step1_foundation" && transparencyReport.step1Foundation && (
        <div role="tabpanel" className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {transparencyReport.step1Foundation.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  100% live-discovered websites and date-windowed indicators for{" "}
                  <strong>{scan.countryName} ({scan.countryCode})</strong> — standardized framework across all Tier-1 &amp; Tier-2 markets.
                </p>
              </div>
              <span className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-blue-800">
                Dynamic Live Discovery
              </span>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {transparencyReport.step1Foundation.portalGroups.map((group) => (
                <div
                  key={group.key}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="text-xs font-semibold text-slate-900">{group.title}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                    {group.evidenceClassFocus}
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {group.portals.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No live portals matched in this category for this scan run.
                      </p>
                    ) : (
                      group.portals.map((portal) => (
                        <div
                          key={`${group.key}-${portal.domainHost}`}
                          className="rounded border border-slate-200 bg-white p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <a
                              href={`https://${portal.domainHost}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 hover:underline"
                            >
                              <span className="max-w-[165px] truncate">{portal.domainHost}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                            </a>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                              {portal.evidenceCount} hits
                            </span>
                          </div>
                          <div className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-600">
                            {portal.sampleHeadline}
                          </div>
                          {portal.url && (
                            <a
                              href={portal.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1 font-mono text-[10px] font-medium text-slate-500 hover:text-blue-700 hover:underline"
                            >
                              <span>Source data link</span>
                              <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Macro Context Tracked ({scan.countryName} · Past 1 Month / 3 Months / 6 Months)
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Identical 3-horizon diagnostic framework executed dynamically via live search for the selected country.
              </p>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {transparencyReport.step1Foundation.macroHorizons.map((horizon) => (
                <div
                  key={horizon.key}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                >
                  <span className="inline-block rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                    {horizon.timeframeLabel}
                  </span>
                  <div className="mt-2 text-xs font-semibold text-slate-900">
                    {horizon.focusTitle}
                  </div>
                  <div className="mt-3 space-y-2">
                    {horizon.signals.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Run a fresh live scan to harvest date-windowed macro headlines for this horizon.
                      </p>
                    ) : (
                      horizon.signals.map((sig) => (
                        <div
                          key={`${horizon.key}-${sig.evidenceCode}`}
                          className="rounded border border-slate-200 bg-white p-2.5 text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-slate-500">
                            <span>{sig.evidenceCode}</span>
                            <span>{sig.publishedDate}</span>
                          </div>
                          <div className="mt-1 font-medium leading-snug text-slate-800">
                            {sig.headline}
                          </div>
                          <a
                            href={sig.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-blue-700 hover:underline"
                          >
                            <span>{sig.domainHost}</span>
                            <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                          </a>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Websites Searched For & Websites Reached That Contained Data */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Websites Searched For ({transparencyReport.step1Foundation.websitesSearched?.length ?? 0} Live Sources)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Every public search engine, app store &amp; official API queried live for {scan.countryName}.
                  </p>
                </div>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                  {transparencyReport.part3ExecutedQueries.length} queries
                </span>
              </div>
              <div className="mt-3 max-h-[380px] divide-y divide-slate-100 overflow-y-auto pr-1">
                {(transparencyReport.step1Foundation.websitesSearched ?? []).map((ws) => (
                  <div key={ws.targetDomain} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={`https://${ws.targetDomain}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 hover:underline"
                      >
                        <span>{ws.targetDomain}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                      <span className="font-mono text-[11px] text-slate-700">
                        {ws.queriesExecuted} queries · {ws.totalResults} hits
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      Classes: {ws.classes.join(", ")} · {ws.platforms.join(", ")}
                    </div>
                    {ws.sampleEndpoints[0] && (
                      <a
                        href={ws.sampleEndpoints[0]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 flex items-center gap-1 truncate font-mono text-[10px] text-slate-500 hover:text-blue-700 hover:underline"
                      >
                        <span className="truncate">{ws.sampleEndpoints[0]}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Websites Reached Containing Data ({transparencyReport.part4DiscoveryWebsites.length} Domains)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    All destination websites reached by live search from which evidence items were extracted.
                  </p>
                </div>
                <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 border border-emerald-200">
                  {transparencyReport.part1Breakdown.totalItems} items
                </span>
              </div>
              <div className="mt-3 max-h-[380px] divide-y divide-slate-100 overflow-y-auto pr-1">
                {transparencyReport.part4DiscoveryWebsites.map((site) => (
                  <div key={site.domainHost} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={`https://${site.domainHost}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 hover:underline"
                      >
                        <span>{site.domainHost}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                        {site.itemCount} URLs
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      Classes: {site.classes.join(", ")} · {site.platforms.join(", ")}
                    </div>
                    {site.sampleUrls[0] && (
                      <a
                        href={site.sampleUrls[0]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 flex items-center gap-1 truncate font-mono text-[10px] text-slate-500 hover:text-blue-700 hover:underline"
                      >
                        <span className="truncate">{site.sampleUrls[0]}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
