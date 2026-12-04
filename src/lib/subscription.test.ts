import { describe, it, expect } from "vitest";
import { getAccessInfo } from "./subscription";

const now = new Date("2026-10-23T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();

describe("getAccessInfo", () => {
  it("libera durante os 15 dias de teste", () => {
    expect(getAccessInfo({ created_at: daysAgo(10) }, now).allowed).toBe(true);
  });
  it("bloqueia após 15 dias sem pagamento", () => {
    expect(getAccessInfo({ created_at: daysAgo(16) }, now).allowed).toBe(false);
  });
  it("libera assinante mensal em dia", () => {
    const a = getAccessInfo({ created_at: daysAgo(40), plan_type: "monthly", current_period_end: daysAgo(-5) }, now);
    expect(a.allowed).toBe(true);
    expect(a.paid).toBe(true);
  });
  it("bloqueio manual prevalece", () => {
    expect(getAccessInfo({ created_at: daysAgo(1), access_override: "blocked" }, now).allowed).toBe(false);
  });
});
