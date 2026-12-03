"use client";

import * as React from "react";
import * as CollapsiblePrimitive from "@radix-ui/react-collapsible";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** shadcn/ui Collapsible. */
function Collapsible(props: React.ComponentProps<typeof CollapsiblePrimitive.Root>) {
  return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />;
}

function CollapsibleTrigger(props: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>) {
  return <CollapsiblePrimitive.CollapsibleTrigger data-slot="collapsible-trigger" {...props} />;
}

function CollapsibleContent(props: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
  return <CollapsiblePrimitive.CollapsibleContent data-slot="collapsible-content" {...props} />;
}

/** Bordered card with a full-width trigger row — the common "show more" pattern. */
function CollapsibleCard({
  title,
  meta,
  defaultOpen,
  className,
  contentClassName,
  children,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <Collapsible defaultOpen={defaultOpen} className={cn("group/collapsible rounded-xl border border-slate-200 bg-white shadow-xs", className)}>
      <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-left text-sm outline-none hover:bg-slate-50/70 focus-visible:ring-2 focus-visible:ring-blue-600/40">
        <span className="flex min-w-0 flex-wrap items-center gap-2 font-medium text-slate-900">{title}</span>
        <span className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
          {meta}
          <ChevronDown className="size-4 text-slate-400 transition-transform group-data-[state=open]/collapsible:rotate-180" aria-hidden="true" />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className={cn("border-t border-slate-100", contentClassName)}>{children}</CollapsibleContent>
    </Collapsible>
  );
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent, CollapsibleCard };
