export type ForecastStatus = "efetivado" | "previsao" | "atrasado";

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Future-dated non-card entries start as forecasts until the user confirms them. */
export const initialStatus = (date: string, isCard: boolean, today = todayISO()): "pago" | "pendente" =>
  !isCard && date > today ? "pendente" : "pago";

export const forecastStatus = (t: { status?: string | null; date: string }, today = todayISO()): ForecastStatus => {
  if (!t.status || t.status === "pago") return "efetivado";
  return t.date < today ? "atrasado" : "previsao";
};

export const summarize = (list: { type: string; amount: number; status?: string | null; date: string }[]) =>
  list.reduce(
    (a, t) => {
      const done = forecastStatus(t) === "efetivado";
      const k = t.type === "income" ? (done ? "income" : "incomeForecast") : done ? "expense" : "expenseForecast";
      a[k] += Number(t.amount);
      return a;
    },
    { income: 0, expense: 0, incomeForecast: 0, expenseForecast: 0 }
  );
