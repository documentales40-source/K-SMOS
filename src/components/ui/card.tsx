import { cn } from "@/lib/cn";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-2xl border border-nebula/15 bg-abyss/80 p-4 shadow-lg shadow-black/20 backdrop-blur-md sm:p-5", className)}
      {...props}
    />
  );
}

export function ProgressBar({
  value,
  color,
  tone = "nebula",
  className,
}: {
  value: number;
  color?: string;
  /** "pulse" para alertas (por ejemplo, presupuesto casi agotado). */
  tone?: "nebula" | "pulse";
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-deep", className)}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all",
          tone === "pulse"
            ? "bg-pulse shadow-[0_0_10px_rgba(255,61,142,0.45)]"
            : "bg-nebula shadow-[0_0_10px_rgba(57,212,226,0.45)]",
        )}
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-nebula/25 bg-abyss/40 px-6 py-10 text-center">
      <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-nebula/15 text-nebula">
        <Icon className="size-6" />
      </div>
      <h3 className="font-semibold text-fg">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-fg sm:text-3xl">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
