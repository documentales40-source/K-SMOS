import { forwardRef } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "accent" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-nebula font-semibold text-deep hover:bg-[#5fe0eb] shadow-[0_0_20px_-6px_rgba(57,212,226,0.6)]",
  accent: "bg-pulse font-semibold text-deep hover:bg-[#ff5fa3] shadow-[0_0_22px_-6px_rgba(255,61,142,0.7)]",
  secondary: "border border-nebula/15 bg-abyss/60 text-fg hover:border-nebula/30 hover:bg-abyss",
  ghost: "text-muted hover:bg-nebula/10",
  danger: "bg-red-500 text-white hover:bg-red-600",
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "sm" | "md";
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, className, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nebula",
        "disabled:cursor-not-allowed disabled:opacity-60",
        size === "sm" ? "h-9 px-3 text-sm" : "h-11 px-4 text-sm",
        VARIANTS[variant],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export function IconButton({
  label,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-lg text-muted transition-colors",
        "hover:bg-nebula/10 hover:text-fg focus-visible:outline-2 focus-visible:outline-nebula",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
