import { cn } from "@/lib/cn";
import { formatGrade, gradeTone } from "@/lib/grades";

const TONES = {
  good: "bg-emerald-50 text-emerald-700",
  warn: "bg-amber-50 text-amber-700",
  bad: "bg-red-50 text-red-700",
  none: "bg-slate-100 text-slate-500",
};

export function GradeBadge({ value, className }: { value: number | null; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-w-12 justify-center rounded-lg px-2 py-0.5 text-sm font-semibold tabular-nums",
        TONES[gradeTone(value)],
        className,
      )}
    >
      {formatGrade(value)}
    </span>
  );
}
