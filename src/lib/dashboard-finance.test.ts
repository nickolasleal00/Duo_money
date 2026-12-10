import { describe, expect, it } from "vitest";
import { budgetUsage, dashboardFinance, isRealized } from "./dashboard-finance";

const now = new Date("2026-11-22T12:00:00");
const entry = (type: "income" | "expense", amount: number, date: string, status = "pendente", paid_at: string | null = null) => ({ type, amount, date, status, paid_at });

describe("dashboard: somente valores efetivados", () => {
  it("não soma receitas nem despesas não validadas ao saldo ou desempenho", () => {
    const s = dashboardFinance([
      entry("income", 1000, "2026-11-20", "pago"),
      entry("expense", 200, "2026-11-21", "pago"),
      entry("income", 13700, "2026-12-10"),
      entry("expense", 4511.46, "2026-12-07"),
      entry("income", 500, "2026-11-10"),
      entry("expense", 300, "2026-11-10", "atrasado"),
    ], 50, now);
    expect(s.balance).toBe(850);
    expect(s.income).toBe(1000);
    expect(s.expense).toBe(200);
    expect(s.realizedMonth).toHaveLength(2);
  });
  it("confirmação e reversão atualizam o valor real", () => {
    const t = entry("income", 3358.08, "2026-12-31");
    expect(dashboardFinance([t], 0, now).balance).toBe(0);
    const confirmed = { ...t, status: "pago", paid_at: "2026-11-22T10:00:00" };
    expect(dashboardFinance([confirmed], 0, now).balance).toBe(3358.08);
    expect(dashboardFinance([confirmed], 0, now).income).toBe(3358.08);
    expect(dashboardFinance([{ ...confirmed, status: "pendente", paid_at: null }], 0, now).balance).toBe(0);
  });
  it("datas futuras legadas sem confirmação e status ausente não são saldo atual", () => {
    expect(isRealized(entry("income", 100, "2026-12-10", "pago"), now)).toBe(false);
    expect(isRealized({ ...entry("income", 100, "2026-11-10"), status: null }, now)).toBe(false);
  });
  it("previsão considera apenas o próximo mês e não duplica confirmações antecipadas", () => {
    const s = dashboardFinance([
      entry("income", 1000, "2026-12-10"), entry("expense", 200, "2026-12-15"),
      entry("income", 5000, "2027-01-10"),
      entry("income", 100, "2026-12-01", "pago", "2026-11-22T10:00:00"),
    ], 0, now);
    expect(s.nextIncome).toBe(1000);
    expect(s.nextExpense).toBe(200);
    expect(s.balance).toBe(100);
  });
  it("próximo mês respeita a virada do ano", () => {
    expect(dashboardFinance([entry("income", 99, "2027-01-01")], 0, new Date("2026-12-22T12:00:00")).nextIncome).toBe(99);
  });
});
describe("dashboard: uso do orçamento", () => {
  const tx = (amount: number, category_id: string | null, type: "income" | "expense" = "expense") => ({ type, amount, category_id });

  it("sem orçamento definido retorna null em vez de inventar um progresso", () => {
    expect(budgetUsage([], [tx(100, "mercado")])).toBeNull();
    expect(budgetUsage([{ category_id: "mercado", amount: 0 }], [tx(100, "mercado")])).toBeNull();
  });

  it("soma só despesas das categorias com limite", () => {
    const usage = budgetUsage(
      [{ category_id: "mercado", amount: 500 }, { category_id: "lazer", amount: 500 }],
      [tx(300, "mercado"), tx(100, "lazer"), tx(999, "aluguel"), tx(50, null), tx(2000, "mercado", "income")],
    );
    expect(usage).toEqual({ spent: 400, limit: 1000, remaining: 600, percent: 40, overBudget: false });
  });

  it("marca quando o gasto passa do limite", () => {
    const usage = budgetUsage([{ category_id: "mercado", amount: 200 }], [tx(250, "mercado")]);
    expect(usage?.overBudget).toBe(true);
    expect(usage?.percent).toBe(125);
    expect(usage?.remaining).toBe(-50);
  });
});
