import { MONTHS } from "./dates";
import { decimalPlaces, parseDecimal } from "./parse";
import type { Budget, SavingsGoal, Transaction, TransactionType } from "./types";

export const CATEGORIES = [
  "Alimentación",
  "Transporte",
  "Universidad / Materiales",
  "Ocio",
  "Servicios",
  "Trabajo / Mesada",
  "Otros",
] as const;

export const INCOME_CATEGORIES: readonly string[] = ["Trabajo / Mesada", "Otros"];
export const EXPENSE_CATEGORIES: readonly string[] = CATEGORIES.filter((c) => c !== "Trabajo / Mesada");

export function categoriesFor(type: TransactionType): readonly string[] {
  return type === "ingreso" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

/** Máximo que cabe en numeric(10,2). */
export const MAX_AMOUNT = 99_999_999.99;
/** A partir de este porcentaje del límite el presupuesto se marca en alerta. */
export const BUDGET_ALERT_PERCENT = 80;

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatMoney(value: number): string {
  return money.format(Object.is(value, -0) ? 0 : value);
}

/** Suma en centavos para evitar errores de coma flotante (0.1 + 0.2). */
export function sumMoney(values: number[]): number {
  return values.reduce((cents, value) => cents + Math.round(value * 100), 0) / 100;
}

/** Valida un monto escrito por el usuario. Devuelve el número o un mensaje de error. */
export function parseAmount(value: string, { allowZero = false } = {}): number | string {
  const amount = parseDecimal(value);
  if (amount === null) return "Escribe un monto.";
  if (Number.isNaN(amount)) return "Escribe un monto válido, por ejemplo 12.50.";
  if (decimalPlaces(value) > 2) return "Usa máximo 2 decimales.";
  if (amount > MAX_AMOUNT) return "El monto es demasiado grande.";
  if (!allowZero && amount <= 0) return "El monto debe ser mayor que $0.00.";
  return amount;
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function currentMonth(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return currentMonth(date);
}

export function formatMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export interface MonthSummary {
  income: number;
  expense: number;
  /** Ingresos - gastos del mes. */
  net: number;
  /** Balance acumulado de todos los movimientos hasta el final del mes. */
  balance: number;
  /** Suma de los presupuestos del mes (null si no hay ninguno). */
  budget: number | null;
  /** Porcentaje del presupuesto mensual ya gastado. */
  budgetPercent: number | null;
}

const signed = (t: Transaction) => (t.type === "ingreso" ? t.amount : -t.amount);

export function monthSummary(transactions: Transaction[], budgets: Budget[], month: string): MonthSummary {
  const inMonth = transactions.filter((t) => monthOf(t.date) === month);
  const income = sumMoney(inMonth.filter((t) => t.type === "ingreso").map((t) => t.amount));
  const expense = sumMoney(inMonth.filter((t) => t.type === "gasto").map((t) => t.amount));
  const balance = sumMoney(transactions.filter((t) => monthOf(t.date) <= month).map(signed));
  const monthBudgets = budgets.filter((b) => b.month === month);
  const budget = monthBudgets.length ? sumMoney(monthBudgets.map((b) => b.monthly_limit)) : null;
  return {
    income,
    expense,
    net: sumMoney([income, -expense]),
    balance,
    budget,
    budgetPercent: budget ? (expense / budget) * 100 : null,
  };
}

export interface CategoryTotal {
  category: string;
  amount: number;
}

/** Gastos del mes agrupados por categoría, de mayor a menor. */
export function expensesByCategory(transactions: Transaction[], month: string): CategoryTotal[] {
  const totals = new Map<string, number[]>();
  for (const t of transactions) {
    if (t.type !== "gasto" || monthOf(t.date) !== month) continue;
    totals.set(t.category, [...(totals.get(t.category) ?? []), t.amount]);
  }
  return [...totals]
    .map(([category, amounts]) => ({ category, amount: sumMoney(amounts) }))
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category));
}

export interface BudgetUsage {
  budget: Budget;
  spent: number;
  percent: number;
  /** true desde el 80% del límite (o si se excedió). */
  alert: boolean;
  exceeded: boolean;
}

export function budgetUsage(budgets: Budget[], transactions: Transaction[], month: string): BudgetUsage[] {
  const spentBy = new Map(expensesByCategory(transactions, month).map((c) => [c.category, c.amount]));
  return budgets
    .filter((b) => b.month === month)
    .map((budget) => {
      const spent = spentBy.get(budget.category) ?? 0;
      const percent = (spent / budget.monthly_limit) * 100;
      return { budget, spent, percent, alert: percent >= BUDGET_ALERT_PERCENT, exceeded: spent > budget.monthly_limit };
    })
    .sort((a, b) => b.percent - a.percent || a.budget.category.localeCompare(b.budget.category));
}

export interface MonthTotals {
  month: string;
  income: number;
  expense: number;
}

/** Ingresos y gastos de los últimos `count` meses terminando en `month`. */
export function monthlyTrend(transactions: Transaction[], month: string, count = 6): MonthTotals[] {
  return Array.from({ length: count }, (_, i) => {
    const m = shiftMonth(month, i - count + 1);
    const { income, expense } = monthSummary(transactions, [], m);
    return { month: m, income, expense };
  });
}

export function goalPercent(goal: SavingsGoal): number {
  return Math.min(100, (goal.current_amount / goal.target_amount) * 100);
}

export function compareTransactions(a: Transaction, b: Transaction): number {
  return b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at);
}
