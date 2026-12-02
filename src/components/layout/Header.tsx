"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderKanban, Globe2, Plus, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";

type NavItem = { href: string; label: string; icon: LucideIcon; matches?: string[] };

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "New Scan", icon: Plus },
  { href: "/scans", label: "Saved Scans", icon: FolderKanban, matches: ["/results"] },
  { href: "/markets", label: "Markets", icon: Globe2 },
];

function isActive(pathname: string, item: NavItem) {
  if (item.href === "/") return pathname === "/";
  return [item.href, ...(item.matches ?? [])].some((p) => pathname.startsWith(p));
}

/** Top bar: logo + primary nav. */
export function Header() {
  const pathname = usePathname() || "/";
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
        <Logo title="GTM Validation Engine" compact />
        <nav aria-label="Primary" className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition sm:px-3 sm:text-sm",
                  active ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <Icon className="hidden h-4 w-4 sm:block" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
