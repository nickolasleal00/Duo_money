import { describe, it, expect } from "vitest";
import { balancesByOwner, inFinanceScope, transactionOwner } from "./finance-isolation";

describe("financial isolation", () => {
  it("keeps personal, partner and joint balances separate", () => {
    expect(balancesByOwner([{ owner_type: "pessoa_a", current_balance: 100 }, { owner_type: "pessoa_b", current_balance: 200 }, { owner_type: "conjunta", current_balance: 50 }])).toEqual({ pessoa_a: 100, pessoa_b: 200, conjunta: 50, business: 0, total: 350 });
  });
  it("rejects another user's household", () => {
    expect(inFinanceScope({ household_id: "other", business_id: null }, "mine", null)).toBe(false);
  });
  it("excludes businesses from personal finances", () => {
    expect(inFinanceScope({ household_id: "mine", business_id: "company" }, "mine", null)).toBe(false);
  });
  it("isolates different businesses", () => {
    expect(inFinanceScope({ household_id: "mine", business_id: "other-company" }, "mine", "company")).toBe(false);
    expect(inFinanceScope({ household_id: "mine", business_id: "company" }, "mine", "company")).toBe(true);
  });
  it("uses the selected resource's owner for transactions", () => {
    expect(transactionOwner("pessoa_a")).toBe("pessoa_a");
    expect(transactionOwner("pessoa_b")).toBe("pessoa_b");
    expect(transactionOwner("conjunta")).toBe("casal");
    expect(transactionOwner("business")).toBe("business");
  });
});