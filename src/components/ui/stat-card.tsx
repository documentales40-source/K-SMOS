import { Card } from "./card";
import { cn } from "@/lib/cn";

export function StatCard({
  icon: Icon,
  label,
  value,
  detail,
  tone,
  valueClassName,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
  tone: string;
  valueClassName?: string;
}) {
  return (
    <Card className="flex items-start gap-3">
      <div className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", tone)}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted">{label}</p>
        <p className={cn("truncate text-2xl font-bold tabular-nums text-fg", valueClassName)}>{value}</p>
        {detail && <p className="truncate text-xs text-muted">{detail}</p>}
      </div>
    </Card>
  );
}
