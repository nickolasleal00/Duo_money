export type AccountOwner = "pessoa_a" | "pessoa_b" | "conjunta" | "business";

export function transactionOwner(owner: AccountOwner) {
  return owner === "conjunta" ? "casal" : owner;
}

export function balancesByOwner(accounts: { owner_type: AccountOwner; current_balance: number }[]) {
  const totals = { pessoa_a: 0, pessoa_b: 0, conjunta: 0, business: 0, total: 0 };
  for (const account of accounts) {
    totals[account.owner_type] += account.current_balance;
    totals.total += account.current_balance;
  }
  return totals;
}

export function inFinanceScope(record: { household_id: string | null; business_id: string | null }, householdId: string, businessId: string | null) {
  return record.household_id === householdId && record.business_id === businessId;
}