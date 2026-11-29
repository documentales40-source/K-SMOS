import { describe, expect, it } from "vitest";
import {
  budgetUsage,
  currentMonth,
  expensesByCategory,
  formatMoney,
  formatMonth,
  goalPercent,
  monthSummary,
  monthlyTrend,
  parseAmount,
  shiftMonth,
  sumMoney,
} from "./finance";
import type { Budget, SavingsGoal, Transaction } from "./types";

let seq = 0;
const tx = (values: Partial<Transaction>): Transaction => ({
  id: `t${seq++}`,
  user_id: "u",
  type: "gasto",
  amount: 10,
  category: "Alimentación",
  description: null,
  date: "2026-11-10",
  created_at: "2026-11-10T00:00:00Z",
  ...values,
});
const budget = (category: string, monthly_limit: number, month = "2026-11"): Budget => ({
  id: `b-${category}-${month}`,
  user_id: "u",
  category,
  monthly_limit,
  month,
  created_at: "",
});

describe("dinero", () => {
  it("formatea en dólares", () => {
    expect(formatMoney(0)).toBe("$0.00");
    expect(formatMoney(1234.5)).toBe("$1,234.50");
    expect(formatMoney(-5)).toBe("-$5.00");
    expect(formatMoney(-0)).toBe("$0.00");
  });

  it("suma sin errores de coma flotante", () => {
    expect(sumMoney([0.1, 0.2])).toBe(0.3);
    expect(sumMoney([19.99, 0.01, -5.5])).toBe(14.5);
  });

  it("valida montos", () => {
    expect(parseAmount("12,50")).toBe(12.5);
    expect(parseAmount("3")).toBe(3);
    expect(parseAmount("")).toBeTypeOf("string");
    expect(parseAmount("0")).toBeTypeOf("string");
    expect(parseAmount("0", { allowZero: true })).toBe(0);
    expect(parseAmount("1.234")).toBeTypeOf("string");
    expect(parseAmount("-4")).toBeTypeOf("string");
    expect(parseAmount("abc")).toBeTypeOf("string");
    expect(parseAmount("100000000")).toBeTypeOf("string");
  });
});

describe("meses", () => {
  it("calcula y mueve meses", () => {
    expect(currentMonth(new Date(2026, 0, 31))).toBe("2026-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(formatMonth("2026-11")).toBe("noviembre 2026");
  });
});

describe("resumen del mes", () => {
  const list = [
    tx({ type: "ingreso", amount: 300, category: "Trabajo / Mesada", date: "2026-10-01" }),
    tx({ amount: 50.25, date: "2026-10-15" }),
    tx({ type: "ingreso", amount: 200, category: "Trabajo / Mesada", date: "2026-11-01" }),
    tx({ amount: 40.1, date: "2026-11-02" }),
    tx({ amount: 19.9, category: "Transporte", date: "2026-11-20" }),
    tx({ amount: 99, date: "2026-12-01" }),
  ];

  it("separa ingresos, gastos y balance acumulado", () => {
    const summary = monthSummary(list, [budget("Alimentación", 50), budget("Transporte", 30)], "2026-11");
    expect(summary.income).toBe(200);
    expect(summary.expense).toBe(60);
    expect(summary.net).toBe(140);
    expect(summary.balance).toBe(389.75);
    expect(summary.budget).toBe(80);
    expect(summary.budgetPercent).toBe(75);
  });

  it("sin presupuestos no hay porcentaje", () => {
    const summary = monthSummary(list, [budget("Ocio", 10, "2026-10")], "2026-11");
    expect(summary.budget).toBeNull();
    expect(summary.budgetPercent).toBeNull();
  });

  it("agrupa gastos por categoría", () => {
    expect(expensesByCategory(list, "2026-11")).toEqual([
      { category: "Alimentación", amount: 40.1 },
      { category: "Transporte", amount: 19.9 },
    ]);
  });

  it("marca alertas desde el 80% del presupuesto", () => {
    const usage = budgetUsage(
      [budget("Alimentación", 50), budget("Transporte", 24), budget("Ocio", 40), budget("Otros", 5, "2026-10")],
      [...list, tx({ amount: 15, date: "2026-11-21" })],
      "2026-11",
    );
    expect(usage.map((u) => [u.budget.category, u.alert, u.exceeded])).toEqual([
      ["Alimentación", true, true],
      ["Transporte", true, false],
      ["Ocio", false, false],
    ]);
  });

  it("arma la tendencia de los últimos meses", () => {
    expect(monthlyTrend(list, "2026-11", 3)).toEqual([
      { month: "2026-09", income: 0, expense: 0 },
      { month: "2026-10", income: 300, expense: 50.25 },
      { month: "2026-11", income: 200, expense: 60 },
    ]);
  });
});

it("limita el avance de una meta al 100%", () => {
  const goal = (current_amount: number): SavingsGoal => ({
    id: "g", user_id: "u", title: "Laptop", target_amount: 800, current_amount, deadline: null, created_at: "",
  });
  expect(goalPercent(goal(200))).toBe(25);
  expect(goalPercent(goal(1000))).toBe(100);
});
