import Link from "next/link";
import { cn } from "@/lib/cn";

export const cardClass =
  "rounded-2xl border border-nebula/15 bg-gradient-to-br from-abyss/90 to-deep/85 p-4 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(247,247,255,0.05)] backdrop-blur-md sm:p-5";

/** Tarjeta clicable: borde e ícono (`group`) se iluminan en Nebula al pasar el cursor. */
export const interactiveClass =
  "group cursor-pointer transition duration-200 hover:border-nebula/45 hover:shadow-[0_0_24px_-6px_rgba(57,212,226,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nebula/70";

/** Para el contenedor del ícono dentro de una tarjeta clicable. */
export const interactiveIconClass =
  "transition duration-200 group-hover:bg-nebula/25 group-hover:text-nebula group-hover:shadow-[0_0_16px_rgba(57,212,226,0.5)]";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn(cardClass, className)} {...props} />;
}

export function ProgressBar({
  value,
  color,
  tone = "nebula",
  className,
}: {
  value: number;
  color?: string;
  /** Degradado Pulse → Nebula; "pulse" (todo rosa) para alertas, como un presupuesto casi agotado. */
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
            ? "bg-gradient-to-r from-[#c2186b] to-pulse shadow-[0_0_12px_rgba(255,61,142,0.6)]"
            : "bg-gradient-to-r from-pulse to-nebula shadow-[0_0_12px_rgba(57,212,226,0.45)]",
        )}
        style={{ width: `${clamped}%`, ...(color && { background: color }) }}
      />
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  children?: React.ReactNode;
  /** Vuelve clicable todo el contenedor (solo sin `children`, que pueden traer botones). */
  href?: string;
}) {
  const content = (
    <>
      <div className={cn("mb-3 flex size-12 items-center justify-center rounded-2xl bg-nebula/15 text-nebula", href && interactiveIconClass)}>
        <Icon className="size-6" />
      </div>
      <h3 className="font-semibold text-fg">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </>
  );
  const className = "flex flex-col items-center rounded-2xl border border-dashed border-nebula/25 bg-abyss/50 px-6 py-10 text-center";
  if (href && !children) {
    return (
      <Link href={href} className={cn(className, interactiveClass, "hover:bg-abyss/60")}>
        {content}
      </Link>
    );
  }
  return <div className={className}>{content}</div>;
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
        <h1 className="font-display text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
