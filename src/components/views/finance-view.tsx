"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Pencil, Plus, Receipt, SearchX, TrendingDown, TrendingUp, Trash2, Wallet } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { PageLoader } from "@/components/academics/page-loader";
import { categoryIcon } from "@/components/finance/category-icon";
import { BudgetsCard, CategoryChart, GoalsCard, TrendChart } from "@/components/finance/finance-cards";
import { MonthPicker } from "@/components/finance/month-picker";
import { TransactionForm } from "@/components/finance/transaction-form";
import { Button, IconButton } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { ConfirmDialog } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { StatCard } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import { formatShortDate, toISODate } from "@/lib/dates";
import {
  BUDGET_ALERT_PERCENT,
  CATEGORIES,
  compareTransactions,
  currentMonth,
  formatMoney,
  monthOf,
  monthSummary,
} from "@/lib/finance";
import type { Transaction, TransactionType } from "@/lib/types";

const TYPE_OPTIONS = [
  { value: "all", label: "Todos" },
  { value: "ingreso", label: "Ingresos" },
  { value: "gasto", label: "Gastos" },
] as const;

/** Fecha por defecto de un movimiento nuevo: hoy si se ve el mes actual, si no el día 1 del mes elegido. */
function defaultDateFor(month: string) {
  return month === currentMonth() ? toISODate(new Date()) : `${month}-01`;
}

export function FinanceView() {
  const { loading, transactions, budgets, deleteTransaction } = useData();
  const [month, setMonth] = useState(() => currentMonth());
  const [typeFilter, setTypeFilter] = useState<TransactionType | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [newType, setNewType] = useState<TransactionType>("gasto");
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);

  if (loading) return <PageLoader />;

  const summary = monthSummary(transactions, budgets, month);
  const overBudget = summary.budgetPercent !== null && summary.budgetPercent >= BUDGET_ALERT_PERCENT;
  const inMonth = transactions.filter((t) => monthOf(t.date) === month);
  const categories = [...new Set([...CATEGORIES, ...inMonth.map((t) => t.category)])];
  const visible = inMonth
    .filter((t) => typeFilter === "all" || t.type === typeFilter)
    .filter((t) => categoryFilter === "all" || t.category === categoryFilter)
    .sort(compareTransactions);

  const openNew = (type: TransactionType) => {
    setEditing(null);
    setNewType(type);
    setFormOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Finanzas"
        subtitle="Ingresos, gastos, presupuestos y metas de ahorro"
        actions={
          <>
            <MonthPicker value={month} onChange={setMonth} />
            <Button onClick={() => openNew("gasto")}>
              <Plus className="size-4" /> Movimiento
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          icon={Wallet}
          label="Balance disponible"
          value={formatMoney(summary.balance)}
          valueClassName={summary.balance < 0 ? "text-pulse" : undefined}
          detail={`Este mes: ${summary.net >= 0 ? "+" : ""}${formatMoney(summary.net)}`}
          tone={summary.balance < 0 ? "bg-pulse/15 text-pulse" : "bg-nebula/15 text-nebula"}
        />
        <StatCard
          icon={TrendingUp}
          label="Ingresos del mes"
          value={formatMoney(summary.income)}
          valueClassName="text-nebula"
          detail={(() => {
            const count = inMonth.filter((t) => t.type === "ingreso").length;
            return `${count} ${count === 1 ? "ingreso" : "ingresos"}`;
          })()}
          tone="bg-nebula/15 text-nebula"
        />
        <StatCard
          icon={TrendingDown}
          label="Gastos del mes"
          value={formatMoney(summary.expense)}
          detail={
            summary.budget === null ? (
              "Sin presupuesto definido"
            ) : (
              <span className={cn(overBudget && "font-medium text-pulse")}>
                {Math.round(summary.budgetPercent ?? 0)}% del presupuesto ({formatMoney(summary.budget)})
              </span>
            )
          }
          tone={overBudget ? "bg-pulse/15 text-pulse" : "bg-white/5 text-muted"}
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <Card className="min-w-0 lg:col-span-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-fg">Movimientos</h2>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => openNew("ingreso")}>
                <ArrowDownLeft className="size-4 text-nebula" /> Ingreso
              </Button>
              <Button size="sm" variant="secondary" onClick={() => openNew("gasto")}>
                <ArrowUpRight className="size-4" /> Gasto
              </Button>
            </div>
          </div>
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">
            <Segmented label="Tipo" value={typeFilter} options={TYPE_OPTIONS} onChange={setTypeFilter} className="w-full sm:w-auto" />
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filtrar por categoría"
              className={categoryFilter !== "all" ? "border-nebula/60 text-nebula sm:w-56" : "sm:w-56"}
            >
              <option value="all">Todas las categorías</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </Select>
          </div>
          {inMonth.length === 0 ? (
            <EmptyState icon={Receipt} title="Sin movimientos este mes" description="Registra tus ingresos y gastos para ver tu balance.">
              <Button onClick={() => openNew("gasto")}>
                <Plus className="size-4" /> Registrar gasto
              </Button>
            </EmptyState>
          ) : visible.length === 0 ? (
            <EmptyState icon={SearchX} title="Nada por aquí" description="No hay movimientos con estos filtros." />
          ) : (
            <ul className="-mx-2 divide-y divide-nebula/10">
              {visible.map((transaction) => {
                const income = transaction.type === "ingreso";
                const Icon = categoryIcon(transaction.category);
                return (
                  <li key={transaction.id} className="flex items-center gap-3 px-2 py-2.5">
                    <div
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl",
                        income ? "bg-nebula/15 text-nebula" : "bg-white/5 text-muted",
                      )}
                    >
                      <Icon className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-fg">{transaction.description || transaction.category}</p>
                      <p className="truncate text-xs text-muted">
                        {transaction.category} · {formatShortDate(transaction.date)}
                      </p>
                    </div>
                    <span className={cn("shrink-0 text-sm font-semibold tabular-nums", income ? "text-nebula" : "text-fg")}>
                      {income ? "+" : "−"}
                      {formatMoney(transaction.amount)}
                    </span>
                    <div className="-mr-2 flex shrink-0">
                      <IconButton
                        label="Editar movimiento"
                        className="size-8"
                        onClick={() => {
                          setEditing(transaction);
                          setFormOpen(true);
                        }}
                      >
                        <Pencil className="size-4" />
                      </IconButton>
                      <IconButton label="Eliminar movimiento" className="size-8 hover:text-red-300" onClick={() => setDeleting(transaction)}>
                        <Trash2 className="size-4" />
                      </IconButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="min-w-0 space-y-5 lg:col-span-2">
          <BudgetsCard month={month} />
          <CategoryChart month={month} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <TrendChart month={month} />
        <GoalsCard />
      </div>

      <TransactionForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        transaction={editing}
        defaultType={newType}
        defaultDate={defaultDateFor(month)}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar movimiento"
        message={
          <>
            ¿Eliminar <strong className="text-fg">{deleting?.description || deleting?.category}</strong> por{" "}
            {deleting && formatMoney(deleting.amount)}?
          </>
        }
        onConfirm={() => deleteTransaction(deleting!.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
