import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cardClass, interactiveClass, interactiveIconClass } from "./card";
import { cn } from "@/lib/cn";

export function StatCard({
  icon: Icon,
  label,
  value,
  detail,
  tone,
  valueClassName,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
  tone: string;
  valueClassName?: string;
  /** Si se indica, toda la tarjeta lleva a esa sección. */
  href?: string;
}) {
  const content = (
    <>
      <div className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", tone, href && interactiveIconClass)}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-muted">{label}</p>
        <p className={cn("truncate text-2xl font-bold tabular-nums text-fg", valueClassName)}>{value}</p>
        {detail && <p className="line-clamp-2 text-xs text-muted">{detail}</p>}
      </div>
    </>
  );
  const className = cn(cardClass, "flex items-start gap-3");
  if (!href) return <div className={className}>{content}</div>;
  return (
    <Link href={href} className={cn(className, interactiveClass, "relative pr-7")}>
      {content}
      <ChevronRight className="absolute right-2.5 top-2.5 size-4 text-muted/40 transition group-hover:translate-x-0.5 group-hover:text-nebula" />
    </Link>
  );
}
