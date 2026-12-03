import * as React from "react";
import { cn } from "@/lib/utils";

/** shadcn/ui Label. */
function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn("flex items-center gap-2 text-xs font-medium leading-snug text-slate-700 select-none peer-disabled:opacity-50", className)}
      {...props}
    />
  );
}

export { Label };
