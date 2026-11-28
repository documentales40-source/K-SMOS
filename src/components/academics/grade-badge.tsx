import { cn } from "@/lib/cn";
import { formatGrade, gradeTone } from "@/lib/grades";

const TONES = {
  good: "bg-emerald-400/10 text-emerald-300",
  warn: "bg-amber-400/10 text-amber-300",
  bad: "bg-red-500/10 text-red-300",
  none: "bg-white/5 text-muted",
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
