"use client";

import { ExternalLink } from "lucide-react";
import type { CompetitorAuditRow } from "@/db/schema";
import type { CandidateDetailTab } from "./types";

export function CandidateCompetitorsTab({ detailTab, candidateAudits, citedUrls }: {
  detailTab: CandidateDetailTab;
  candidateAudits: CompetitorAuditRow[];
  citedUrls: string[];
}) {
  return (
    <>
      {/* SUB-TAB 4: COMPETITORS & CITATIONS */}
      {detailTab === "competitors" && (
        <div className="space-y-6">
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">Incumbent</th>
                  <th className="px-3.5 py-2.5">Platform</th>
                  <th className="px-3.5 py-2.5">Pricing</th>
                  <th className="px-3.5 py-2.5">Verified Weakness</th>
                  <th className="px-3.5 py-2.5">Links</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {candidateAudits.map((comp) => (
                  <tr key={comp.id} className="hover:bg-slate-50">
                    <td className="px-3.5 py-3 font-semibold text-slate-900">
                      {comp.incumbentName}
                    </td>
                    <td className="px-3.5 py-3 text-slate-700">
                      {comp.platform}
                    </td>
                    <td className="px-3.5 py-3 font-mono text-[11px] text-slate-700">
                      {comp.pricingModel}
                    </td>
                    <td className="px-3.5 py-3 text-slate-700">
                      {comp.verifiedWeakness}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3">
                      <a
                        href={comp.competitorUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mr-3 inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                      >
                        Site <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                      <a
                        href={comp.reviewSourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:underline"
                      >
                        Reviews <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <div className="mb-2 font-semibold text-slate-900">
              Cited Primary URLs ({citedUrls.length})
            </div>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {citedUrls.map((u) => (
                <li key={u} className="px-3.5 py-2.5 font-mono text-[11px]">
                  <a
                    href={u}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-slate-700 hover:text-blue-700 hover:underline"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="break-all">{u}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
