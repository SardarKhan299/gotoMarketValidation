"use client";

import { ExternalLink } from "lucide-react";
import type { ProblemRegisterItem } from "./types";

export function ProblemRegisterResults({
  items,
  showNativeExcerpt,
}: {
  items: ProblemRegisterItem[];
  showNativeExcerpt: boolean;
}) {
  return (
    <>
      <div className="space-y-3 px-4 py-4 md:hidden">
        {items.map((item) => (
          <article key={item.evidenceCode} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700">
                {item.evidenceCode}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">
                  {item.platform}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-1 font-mono text-[10px] font-semibold text-slate-600">
                  {item.evidenceClass}
                </span>
              </div>
            </div>
            <div className="mt-3">
              <span className={`inline-flex rounded-md border px-2 py-1 text-[10px] font-semibold ${item.categoryBadgeClass}`}>
                {item.categoryShortLabel}
              </span>
              <p className="mt-2 text-[11px] leading-4 text-slate-500">{item.persona}</p>
              <h3 className="mt-2 text-sm font-semibold leading-5 text-slate-900">{item.englishSummary}</h3>
            </div>
            <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-3 text-[11px] leading-4 text-slate-600">
              <p>
                <span className="font-semibold text-slate-700">Workaround: </span>
                {item.impactWorkaround}
              </p>
              <p>
                <span className="font-semibold text-slate-700">Opportunity: </span>
                {item.businessIdea}
              </p>
            </div>
            {showNativeExcerpt && (
              <p className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-[11px] leading-4 text-slate-600">
                <span className="font-semibold text-slate-700">Original excerpt: </span>
                {item.nativeExcerpt}
              </p>
            )}
            <div className="mt-3 border-t border-slate-100 pt-3">
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-lg px-2.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 hover:text-blue-900"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.domainHost}</span>
              </a>
            </div>
          </article>
        ))}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[1040px] border-separate border-spacing-0 text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="border-b border-slate-200 px-4 py-3.5">Evidence</th>
              <th className="border-b border-slate-200 px-3 py-3.5">Category &amp; persona</th>
              <th className="border-b border-slate-200 px-3 py-3.5">Platform</th>
              <th className="border-b border-slate-200 px-3 py-3.5">Class</th>
              <th className="border-b border-slate-200 px-4 py-3.5">Problem &amp; opportunity</th>
              <th className="border-b border-slate-200 px-4 py-3.5 text-right">Source</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.evidenceCode} className="group transition-colors hover:bg-slate-50/80">
                <td className="whitespace-nowrap border-b border-slate-100 px-4 py-4 align-top">
                  <span className="inline-flex rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 shadow-sm">
                    {item.evidenceCode}
                  </span>
                </td>
                <td className="max-w-[220px] border-b border-slate-100 px-3 py-4 align-top">
                  <span className={`inline-flex rounded-md border px-2 py-1 text-[10px] font-semibold ${item.categoryBadgeClass}`}>
                    {item.categoryShortLabel}
                  </span>
                  <div className="mt-2 line-clamp-2 leading-5 text-slate-600">{item.persona}</div>
                </td>
                <td className="whitespace-nowrap border-b border-slate-100 px-3 py-4 align-top font-medium text-slate-700">
                  {item.platform}
                </td>
                <td className="whitespace-nowrap border-b border-slate-100 px-3 py-4 align-top">
                  <span className="inline-flex rounded-full bg-slate-100 px-2 py-1 font-mono text-[10px] font-semibold text-slate-700">
                    {item.evidenceClass}
                  </span>
                </td>
                <td className="min-w-[360px] border-b border-slate-100 px-4 py-4 align-top">
                  <p className="font-medium leading-5 text-slate-900">{item.englishSummary}</p>
                  <div className="mt-2 space-y-1 text-[11px] leading-4 text-slate-600">
                    <p>
                      <span className="font-semibold text-slate-700">Current workaround:</span>{" "}
                      {item.impactWorkaround}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-700">Opportunity:</span>{" "}
                      {item.businessIdea}
                    </p>
                  </div>
                  {showNativeExcerpt && (
                    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-4 text-slate-600">
                      <span className="font-semibold text-slate-700">Original excerpt: </span>
                      {item.nativeExcerpt}
                    </div>
                  )}
                </td>
                <td className="whitespace-nowrap border-b border-slate-100 px-4 py-4 text-right align-top">
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-9 max-w-[180px] items-center justify-end gap-1.5 rounded-lg px-2.5 text-[11px] font-medium text-blue-700 transition hover:bg-blue-50 hover:text-blue-900"
                  >
                    <span className="truncate">{item.domainHost}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
