type DashboardTransaction = {
  type: "income" | "expense";
  amount: number;
  date: string;
  status?: string | null;
  paid_at?: string | null;
};

/** Explicit early confirmation is effective now; legacy future dates are not cash. */
export function isRealized(t: DashboardTransaction, now = new Date()) {
  if (t.status !== "pago") return false;
  if (t.paid_at) return new Date(t.paid_at).getTime() <= now.getTime();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return t.date <= today;
}

export function dashboardFinance<T extends DashboardTransaction>(transactions: T[], initialBalance = 0, now = new Date()) {
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const nextMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const nextMonth = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, "0")}`;
  const realized = transactions.filter(t => isRealized(t, now));
  // Early confirmations belong to the month money actually moved.
  const realizedMonth = realized.filter(t => {
    const effectiveDate = t.paid_at ? new Date(t.paid_at) : new Date(`${t.date}T00:00:00`);
    return effectiveDate.getFullYear() === now.getFullYear() && effectiveDate.getMonth() === now.getMonth();
  });
  const forecasts = transactions.filter(t => !isRealized(t, now));
  const nextMonthForecasts = forecasts.filter(t => t.date.startsWith(nextMonth));
  const sum = (list: T[], type: "income" | "expense") => list.filter(t => t.type === type).reduce((s, t) => s + Number(t.amount), 0);
  return {
    realized,
    realizedMonth,
    balance: initialBalance + sum(realized, "income") - sum(realized, "expense"),
    income: sum(realizedMonth, "income"),
    expense: sum(realizedMonth, "expense"),
    pendingExpense: sum(forecasts.filter(t => t.date.startsWith(currentMonth)), "expense"),
    nextIncome: sum(nextMonthForecasts, "income"),
    nextExpense: sum(nextMonthForecasts, "expense"),
    nextMonthDate,
  };
}

type BudgetLimit = { category_id: string; amount: number };
type CategorizedTransaction = { type: "income" | "expense"; amount: number; category_id?: string | null };

/**
 * Quanto do orçamento do mês já foi gasto, considerando só as categorias com limite.
 * Recebe `realizedMonth` para seguir a mesma regra de realização do restante do dashboard.
 */
export function budgetUsage(budgets: BudgetLimit[], realizedMonth: CategorizedTransaction[]) {
  const limits = budgets.filter(b => Number(b.amount) > 0);
  const limit = limits.reduce((s, b) => s + Number(b.amount), 0);
  if (limit <= 0) return null;
  const budgeted = new Set(limits.map(b => b.category_id));
  const spent = realizedMonth
    .filter(t => t.type === "expense" && t.category_id && budgeted.has(t.category_id))
    .reduce((s, t) => s + Number(t.amount), 0);
  const percent = (spent / limit) * 100;
  return { spent, limit, remaining: limit - spent, percent, overBudget: spent > limit };
}
