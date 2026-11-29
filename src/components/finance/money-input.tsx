import { Input } from "@/components/ui/form";

export function MoneyInput(props: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">$</span>
      <Input type="text" inputMode="decimal" autoComplete="off" placeholder="0.00" {...props} className="pl-7 tabular-nums" />
    </div>
  );
}

/** Texto inicial de un monto para editarlo (sin ceros de más). */
export function amountText(value: number | null | undefined): string {
  return value === null || value === undefined ? "" : String(value);
}
