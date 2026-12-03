"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Flame, FolderKanban, Globe2, Plus, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";

type NavItem = { href: string; label: string; icon: LucideIcon; matches?: string[] };

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "New Scan", icon: Plus },
  { href: "/trending", label: "Trending", icon: Flame },
  { href: "/scans", label: "Saved Scans", icon: FolderKanban, matches: ["/results"] },
  { href: "/markets", label: "Markets", icon: Globe2 },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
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
              <Button
                key={item.href}
                asChild
                variant={active ? "secondary" : "ghost"}
                className={cn("min-h-[44px] gap-1.5 px-2.5 text-xs sm:px-3 sm:text-sm", !active && "text-slate-500")}
              >
                <Link href={item.href} aria-current={active ? "page" : undefined}>
                  <Icon className="hidden h-4 w-4 sm:block" aria-hidden="true" />
                  {item.label}
                </Link>
              </Button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
