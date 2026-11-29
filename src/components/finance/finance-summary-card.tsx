"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { cardClass, interactiveClass, ProgressBar } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { BUDGET_ALERT_PERCENT, budgetUsage, currentMonth, formatMoney, formatMonth, monthSummary } from "@/lib/finance";

/** Resumen para "Hoy": balance disponible y gastos del mes actual. */
export function FinanceSummaryCard({ now, className }: { now: Date; className?: string }) {
  const { transactions, budgets } = useData();
  const month = currentMonth(now);
  const summary = monthSummary(transactions, budgets, month);
  const alerts = budgetUsage(budgets, transactions, month).filter((u) => u.alert).length;
  const overBudget = summary.budgetPercent !== null && summary.budgetPercent >= BUDGET_ALERT_PERCENT;

  return (
    <Link href="/finanzas" className={cn(cardClass, interactiveClass, "block", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-semibold text-fg">Finanzas del mes</h2>
          <p className="text-xs capitalize text-muted">
            {formatMonth(month)}
            {alerts > 0 && (
              <span className="font-semibold normal-case text-pulse">
                {" "}· {alerts} {alerts === 1 ? "presupuesto en alerta" : "presupuestos en alerta"}
              </span>
            )}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center text-sm font-medium text-nebula">
          Finanzas <ChevronRight className="size-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-deep/50 p-3">
          <p className="text-xs text-muted">Balance disponible</p>
          <p className={cn("truncate text-xl font-bold tabular-nums", summary.balance < 0 ? "text-pulse" : "text-fg")}>
            {formatMoney(summary.balance)}
          </p>
          <p className="truncate text-xs tabular-nums text-muted">
            Ingresos: <span className="text-nebula">{formatMoney(summary.income)}</span>
          </p>
        </div>
        <div className="rounded-xl bg-deep/50 p-3">
          <p className="text-xs text-muted">Gastos del mes</p>
          <p className="truncate text-xl font-bold tabular-nums text-fg">{formatMoney(summary.expense)}</p>
          {summary.budget !== null ? (
            <>
              <ProgressBar value={summary.budgetPercent ?? 0} tone={overBudget ? "pulse" : "nebula"} className="mt-1.5 h-1.5" />
              <p className={cn("mt-1 truncate text-xs tabular-nums", overBudget ? "font-medium text-pulse" : "text-muted")}>
                {Math.round(summary.budgetPercent ?? 0)}% de {formatMoney(summary.budget)}
              </p>
            </>
          ) : (
            <p className="truncate text-xs text-muted">Sin presupuesto</p>
          )}
        </div>
      </div>
    </Link>
  );
}
