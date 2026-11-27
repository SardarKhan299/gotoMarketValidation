import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Privacy Policy (GDPR / AVG)",
  description:
    "How GTM Validation Engine scrubs PII, minimizes personal data, and enforces 1-click Art. 17 deletion across all 50 Tier-1 to Tier-4 validation workflows.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <Link
            href="/"
            className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Workspace</span>
          </Link>
          <div className="mt-2 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Privacy Policy &amp; GDPR / AVG Data Handling
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Step 13 Compliance Standard · Deterministic PII Scrubbing &amp; Right to Erasure (Art. 17 GDPR)
          </p>
        </div>
        <Link
          href="/terms"
          className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
        >
          View Terms &amp; Disclaimer
        </Link>
      </div>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-xs leading-relaxed text-slate-700 shadow-2xs">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">1. Public Research &amp; PII Redaction</h2>
          <p className="mt-1">
            Live market discovery queries public web discussions, open government data, regulatory notices,
            and app store reviews. Before persisting evidence rows, the deterministic scrubber replaces
            email addresses, IBAN numbers, phone numbers, and social @handles with masked tokens.
          </p>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-slate-900">2. Waitlist, Pilot Leads &amp; Stripe Deposits</h2>
          <p className="mt-1">
            When you submit an email on a Gate 2 validation pilot page (/v/[slug]), we store only your email,
            diagnostic exposure score, and pilot/deposit intent status in encrypted Cloudflare D1 / SQLite
            storage solely to coordinate beta access or process refundable pilot reservations via Stripe.
          </p>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-slate-900">3. 1-Click Self-Service Deletion (Art. 17)</h2>
          <p className="mt-1">
            Every Gate 2 validation page provides a direct 1-click GDPR deletion button backed by{" "}
            <span className="font-mono font-semibold text-slate-900">DELETE /api/validate/[slug]</span>{" "}
            so any visitor can immediately purge their stored lead record without contacting support.
          </p>
        </div>
      </section>
    </div>
  );
}
