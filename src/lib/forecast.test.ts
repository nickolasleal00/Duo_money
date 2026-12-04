import { describe, it, expect } from "vitest";
import { initialStatus, forecastStatus, summarize } from "./forecast";
describe("previsões", () => {
  it("lançamento futuro nasce como previsão", () => expect(initialStatus("2026-12-10", false, "2026-11-22")).toBe("pendente"));
  it("lançamento de hoje nasce efetivado", () => expect(initialStatus("2026-11-22", false, "2026-11-22")).toBe("pago"));
  it("pendente vencido é atrasado", () => expect(forecastStatus({ status: "pendente", date: "2026-11-01" }, "2026-11-22")).toBe("atrasado"));
  it("previsão não entra no realizado", () => {
    const s = summarize([{ type: "income", amount: 100, status: "pago", date: "2000-01-01" }, { type: "income", amount: 50, status: "pendente", date: "2999-01-01" }]);
    expect(s.income).toBe(100); expect(s.incomeForecast).toBe(50);
  });
});
