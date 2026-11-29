"use client";

import { useState } from "react";
import { BarChart3, Copy, PiggyBank, Pencil, Plus, Target, Trash2, Trophy } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button, IconButton } from "@/components/ui/button";
import { Card, EmptyState, ProgressBar } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/modal";
import { cn } from "@/lib/cn";
import { daysUntil, formatShortDate, relativeDays } from "@/lib/dates";
import {
  budgetUsage,
  expensesByCategory,
  formatMoney,
  formatMonth,
  goalPercent,
  monthlyTrend,
  shiftMonth,
  sumMoney,
} from "@/lib/finance";
import { MONTHS } from "@/lib/dates";
import type { Budget, SavingsGoal } from "@/lib/types";
import { BudgetForm } from "./budget-form";
import { categoryIcon } from "./category-icon";
import { GoalContributionForm, GoalForm } from "./goal-form";

function CardHeader({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="font-semibold text-fg">{title}</h2>
        {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function BudgetsCard({ month }: { month: string }) {
  const { budgets, transactions, deleteBudget, copyBudgets } = useData();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [deleting, setDeleting] = useState<Budget | null>(null);
  const [copying, setCopying] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const usage = budgetUsage(budgets, transactions, month);
  const previous = shiftMonth(month, -1);
  const currentCategories = new Set(usage.map((u) => u.budget.category));
  const copyable = budgets.filter((b) => b.month === previous && !currentCategories.has(b.category)).length;
  const alerts = usage.filter((u) => u.alert).length;

  const copy = async () => {
    setCopying(true);
    setCopyError(null);
    try {
      await copyBudgets(previous, month);
    } catch (err) {
      setCopyError(err instanceof Error ? err.message : String(err));
    } finally {
      setCopying(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Presupuestos"
        subtitle={
          usage.length === 0 ? (
            "Define un límite mensual por categoría"
          ) : (
            <>
              {usage.length} {usage.length === 1 ? "categoría" : "categorías"}
              {alerts > 0 && <span className="font-semibold text-pulse"> · {alerts} en alerta</span>}
            </>
          )
        }
        action={
          <Button size="sm" variant="secondary" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus className="size-4" /> Presupuesto
          </Button>
        }
      />
      {usage.length === 0 ? (
        <div className="rounded-xl border border-dashed border-nebula/20 px-4 py-5 text-center text-sm text-muted">
          <p>Aún no hay presupuestos para este mes.</p>
          {copyable > 0 && (
            <Button size="sm" variant="ghost" className="mt-2 text-nebula" onClick={() => void copy()} loading={copying}>
              <Copy className="size-4" /> Copiar los de <span className="capitalize">{formatMonth(previous)}</span>
            </Button>
          )}
          {copyError && <p className="mt-2 text-xs text-red-300">{copyError}</p>}
        </div>
      ) : (
        <ul className="space-y-3.5">
          {usage.map(({ budget, spent, percent, alert, exceeded }) => {
            const Icon = categoryIcon(budget.category);
            const left = sumMoney([budget.monthly_limit, -spent]);
            return (
              <li key={budget.id}>
                <div className="mb-1.5 flex items-center gap-2">
                  <Icon className={cn("size-4 shrink-0", alert ? "text-pulse" : "text-nebula")} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{budget.category}</span>
                  <span className="text-xs tabular-nums text-muted">
                    <span className="text-fg">{formatMoney(spent)}</span> / {formatMoney(budget.monthly_limit)}
                  </span>
                  <div className="-my-1 -mr-2 flex">
                    <IconButton label={`Editar presupuesto de ${budget.category}`} className="size-7" onClick={() => { setEditing(budget); setFormOpen(true); }}>
                      <Pencil className="size-3.5" />
                    </IconButton>
                    <IconButton label={`Eliminar presupuesto de ${budget.category}`} className="size-7 hover:text-red-300" onClick={() => setDeleting(budget)}>
                      <Trash2 className="size-3.5" />
                    </IconButton>
                  </div>
                </div>
                <ProgressBar value={percent} tone={alert ? "pulse" : "nebula"} />
                <p className={cn("mt-1 text-xs tabular-nums", alert ? "font-medium text-pulse" : "text-muted")}>
                  {exceeded
                    ? `Excedido por ${formatMoney(-left)} (${Math.round(percent)}%)`
                    : `${Math.round(percent)}% usado · quedan ${formatMoney(left)}`}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {usage.length > 0 && copyable > 0 && (
        <div className="mt-3 border-t border-nebula/10 pt-2">
          <Button size="sm" variant="ghost" className="-ml-2 text-nebula" onClick={() => void copy()} loading={copying}>
            <Copy className="size-4" /> Copiar {copyable} {copyable === 1 ? "faltante" : "faltantes"} de{" "}
            <span className="capitalize">{formatMonth(previous)}</span>
          </Button>
          {copyError && <p className="mt-1 text-xs text-red-300">{copyError}</p>}
        </div>
      )}
      <BudgetForm open={formOpen} onClose={() => setFormOpen(false)} month={month} budget={editing} />
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar presupuesto"
        message={<>¿Eliminar el presupuesto de <strong className="text-fg">{deleting?.category}</strong>? Tus movimientos no se borran.</>}
        onConfirm={() => deleteBudget(deleting!.id)}
        onClose={() => setDeleting(null)}
      />
    </Card>
  );
}

export function CategoryChart({ month }: { month: string }) {
  const { transactions, budgets } = useData();
  const totals = expensesByCategory(transactions, month);
  const alerts = new Set(budgetUsage(budgets, transactions, month).filter((u) => u.alert).map((u) => u.budget.category));
  const total = sumMoney(totals.map((t) => t.amount));
  const max = Math.max(...totals.map((t) => t.amount), 0);

  return (
    <Card>
      <CardHeader title="Gastos por categoría" subtitle={total > 0 ? `${formatMoney(total)} en total` : undefined} />
      {totals.length === 0 ? (
        <EmptyState icon={BarChart3} title="Sin gastos este mes" description="Registra un gasto para ver en qué se va tu dinero." />
      ) : (
        <ul className="space-y-3">
          {totals.map(({ category, amount }) => {
            const Icon = categoryIcon(category);
            const alert = alerts.has(category);
            return (
              <li key={category}>
                <div className="mb-1 flex items-center gap-2 text-sm">
                  <Icon className="size-4 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate text-fg">{category}</span>
                  <span className="tabular-nums text-fg">{formatMoney(amount)}</span>
                  <span className="w-10 text-right text-xs tabular-nums text-muted">{Math.round((amount / total) * 100)}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-deep">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      alert
                        ? "bg-gradient-to-r from-[#c2186b] to-pulse shadow-[0_0_10px_rgba(255,61,142,0.55)]"
                        : "bg-gradient-to-r from-pulse to-nebula shadow-[0_0_10px_rgba(57,212,226,0.4)]",
                    )}
                    style={{ width: `${(amount / max) * 100}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function TrendChart({ month }: { month: string }) {
  const { transactions } = useData();
  const trend = monthlyTrend(transactions, month, 6);
  const max = Math.max(...trend.flatMap((m) => [m.income, m.expense]), 0);

  return (
    <Card>
      <CardHeader
        title="Últimos 6 meses"
        action={
          <div className="flex gap-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-nebula" /> Ingresos</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-pulse" /> Gastos</span>
          </div>
        }
      />
      {max === 0 ? (
        <EmptyState icon={BarChart3} title="Sin movimientos" description="Aquí verás cómo cambian tus ingresos y gastos mes a mes." />
      ) : (
        <div className="flex h-44 items-end gap-2 sm:gap-3">
          {trend.map((m) => {
            const [, monthNumber] = m.month.split("-").map(Number);
            return (
              <div key={m.month} className="flex h-full flex-1 flex-col items-center gap-1.5">
                <div
                  className="flex w-full flex-1 items-end justify-center gap-1"
                  role="img"
                  aria-label={`${formatMonth(m.month)}: ingresos ${formatMoney(m.income)}, gastos ${formatMoney(m.expense)}`}
                  title={`Ingresos ${formatMoney(m.income)} · Gastos ${formatMoney(m.expense)}`}
                >
                  <div className="w-1/3 max-w-5 rounded-t-md bg-gradient-to-t from-nebula/40 to-nebula shadow-[0_0_10px_rgba(57,212,226,0.4)]" style={{ height: `${(m.income / max) * 100}%` }} />
                  <div className="w-1/3 max-w-5 rounded-t-md bg-gradient-to-t from-pulse/40 to-pulse shadow-[0_0_10px_rgba(255,61,142,0.4)]" style={{ height: `${(m.expense / max) * 100}%` }} />
                </div>
                <span className={cn("text-xs capitalize", m.month === month ? "font-semibold text-nebula" : "text-muted")}>
                  {MONTHS[monthNumber - 1].slice(0, 3)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function GoalsCard() {
  const { savingsGoals, deleteGoal } = useData();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SavingsGoal | null>(null);
  const [contributing, setContributing] = useState<SavingsGoal | null>(null);
  const [deleting, setDeleting] = useState<SavingsGoal | null>(null);
  const saved = sumMoney(savingsGoals.map((g) => g.current_amount));

  return (
    <Card>
      <CardHeader
        title="Metas de ahorro"
        subtitle={savingsGoals.length > 0 ? `${formatMoney(saved)} ahorrados en total` : undefined}
        action={
          <Button size="sm" variant="secondary" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus className="size-4" /> Meta
          </Button>
        }
      />
      {savingsGoals.length === 0 ? (
        <EmptyState icon={Target} title="Sin metas" description="Crea una meta (ej. Laptop) y ve abonando para ver tu avance." />
      ) : (
        <ul className="space-y-4">
          {savingsGoals.map((goal) => {
            const percent = goalPercent(goal);
            const done = goal.current_amount >= goal.target_amount;
            const days = goal.deadline ? daysUntil(goal.deadline) : null;
            return (
              <li key={goal.id}>
                <div className="mb-1.5 flex items-center gap-2">
                  {done ? <Trophy className="size-4 shrink-0 text-nebula" /> : <PiggyBank className="size-4 shrink-0 text-nebula" />}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{goal.title}</span>
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-nebula" onClick={() => setContributing(goal)}>
                    Abonar
                  </Button>
                  <div className="-my-1 -mr-2 flex">
                    <IconButton label={`Editar meta ${goal.title}`} className="size-7" onClick={() => { setEditing(goal); setFormOpen(true); }}>
                      <Pencil className="size-3.5" />
                    </IconButton>
                    <IconButton label={`Eliminar meta ${goal.title}`} className="size-7 hover:text-red-300" onClick={() => setDeleting(goal)}>
                      <Trash2 className="size-3.5" />
                    </IconButton>
                  </div>
                </div>
                <ProgressBar value={percent} />
                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 text-xs tabular-nums text-muted">
                  <span>
                    <span className="text-fg">{formatMoney(goal.current_amount)}</span> de {formatMoney(goal.target_amount)} ·{" "}
                    {done ? <span className="font-medium text-nebula">¡Meta cumplida!</span> : `${Math.floor(percent)}%`}
                  </span>
                  {goal.deadline && days !== null && !done && (
                    <span className={cn(days < 0 && "text-pulse")}>
                      {formatShortDate(goal.deadline)} · {relativeDays(days)}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <GoalForm open={formOpen} onClose={() => setFormOpen(false)} goal={editing} />
      <GoalContributionForm goal={contributing} onClose={() => setContributing(null)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar meta"
        message={<>¿Seguro que quieres eliminar la meta <strong className="text-fg">{deleting?.title}</strong>?</>}
        onConfirm={() => deleteGoal(deleting!.id)}
        onClose={() => setDeleting(null)}
      />
    </Card>
  );
}
