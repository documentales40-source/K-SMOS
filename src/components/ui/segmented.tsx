import { cn } from "@/lib/cn";

/** Grupo de botones excluyentes (filtros o selector); la opción activa se resalta en Nebula. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  className,
  size = "md",
}: {
  value: T;
  options: readonly { value: NoInfer<T>; label: React.ReactNode }[];
  onChange(value: NoInfer<T>): void;
  label: string;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex rounded-xl border border-nebula/15 bg-abyss/60 p-1", className)}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors",
            "focus-visible:outline-2 focus-visible:outline-nebula",
            size === "sm" ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm",
            value === option.value ? "bg-nebula/15 text-nebula" : "text-muted hover:text-fg",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
