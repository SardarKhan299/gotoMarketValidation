import Link from "next/link";
import { ArrowLeft, Compass, Globe } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl py-12">
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          HTTP 404 · Route Not Found
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          This workspace view or report could not be located
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Verify the scan ID, pilot page slug, or market URL, or return to the main GTM Validation
          Workspace.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white shadow-2xs transition hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Workspace</span>
          </Link>
          <Link
            href="/markets"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
          >
            <Globe className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
            <span>Browse All 28 Markets</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
