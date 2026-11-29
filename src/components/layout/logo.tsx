import { cn } from "@/lib/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/kosmos-mark.webp"
      alt=""
      width={256}
      height={256}
      className={cn("size-10 shrink-0 rounded-xl ring-1 ring-nebula/25 shadow-[0_0_20px_-4px_rgba(57,212,226,0.45)]", className)}
    />
  );
}

export function Logo({ tagline = true }: { tagline?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark />
      <div className="min-w-0 leading-tight">
        <p className="font-display text-xl font-semibold tracking-[0.18em] text-fg">KÓSMOS</p>
        {tagline && <p className="truncate text-[11px] font-medium tracking-wide text-muted">Estudios • Finanzas • Progreso</p>}
      </div>
    </div>
  );
}

/** Pantalla de carga con el isotipo. */
export function BrandLoader() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5" role="status" aria-label="Cargando">
      <LogoMark className="animate-breathe size-24 rounded-3xl" />
      <p className="font-display text-2xl font-semibold tracking-[0.25em] text-fg">KÓSMOS</p>
      <p className="text-sm text-muted">Estudios • Finanzas • Progreso</p>
    </div>
  );
}
