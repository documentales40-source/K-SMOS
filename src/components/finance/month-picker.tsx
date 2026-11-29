"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "@/components/ui/button";
import { currentMonth, formatMonth, shiftMonth } from "@/lib/finance";
import { cn } from "@/lib/cn";

export function MonthPicker({ value, onChange }: { value: string; onChange(month: string): void }) {
  const isCurrent = value === currentMonth();
  return (
    <div className="inline-flex items-center rounded-xl border border-nebula/15 bg-abyss/60 p-1" role="group" aria-label="Mes">
      <IconButton label="Mes anterior" onClick={() => onChange(shiftMonth(value, -1))} className="size-8">
        <ChevronLeft className="size-4" />
      </IconButton>
      <button
        type="button"
        onClick={() => onChange(currentMonth())}
        title={isCurrent ? undefined : "Volver al mes actual"}
        className={cn(
          "min-w-36 rounded-lg px-2 py-1 text-sm font-semibold capitalize tabular-nums focus-visible:outline-2 focus-visible:outline-nebula",
          isCurrent ? "text-nebula" : "text-fg hover:text-nebula",
        )}
      >
        {formatMonth(value)}
      </button>
      <IconButton label="Mes siguiente" onClick={() => onChange(shiftMonth(value, 1))} className="size-8">
        <ChevronRight className="size-4" />
      </IconButton>
    </div>
  );
}
