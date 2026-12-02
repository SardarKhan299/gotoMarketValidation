import Link from "next/link";

export function Logo({ title, compact = false }: { title: string; compact?: boolean }) {
  return (
    <Link
      href="/"
      className="group inline-flex min-h-[44px] items-center gap-2.5 rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black text-white shadow-sm transition-transform group-hover:scale-105">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M4.5 12h10.1M12 3.75c2 2.15 3 4.9 3 8.25 0 2.8-.7 5.2-2.1 7.15M12 3.75c-2 2.15-3 4.9-3 8.25 0 1.4.16 2.7.48 3.9"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.35"
          />
          <path
            d="m13 15.5 2.55-2.55 1.8 1.35 3.1-4.05m0 0h-2.8m2.8 0v2.8"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
      </span>
      <span className={`truncate text-[15px] font-semibold tracking-tight text-slate-900 ${compact ? "max-md:sr-only" : ""}`}>
        {title}
      </span>
    </Link>
  );
}
