import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useActiveScope } from "@/hooks/useActiveScope";
import { AccountOwner } from "@/lib/finance-isolation";
import { useAuth } from "@/contexts/AuthContext";

export type Transaction = {
  id: string;
  type: "income" | "expense";
  amount: number;
  description: string | null;
  date: string;
  category_id: string | null;
  bank_account_id: string | null;
  credit_card_id: string | null;
  payment_method: "cash" | "pix" | "credit_card" | "debit_card" | "transfer";
  owner_type: "pessoa_a" | "pessoa_b" | "casal" | "business";
  installments: number;
  installment_number: number;
  installment_group: string | null;
  recurring_id: string | null;
  status: "pendente" | "pago" | "atrasado";
  paid_at: string | null;
  trip_id: string | null;
  tags?: string[];
};

export type RecurringTransaction = {
  id: string;
  user_id: string;
  type: "income" | "expense";
  amount: number;
  description: string | null;
  category_id: string | null;
  bank_account_id: string | null;
  credit_card_id: string | null;
  payment_method: "cash" | "pix" | "credit_card" | "debit_card" | "transfer";
  frequency: "weekly" | "monthly" | "yearly";
  start_date: string;
  end_date: string | null;
  owner_type: "pessoa_a" | "pessoa_b" | "casal" | "business";
  active: boolean;
  auto_confirm: boolean;
};

export type Category = {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: "income" | "expense";
};

export type Account = {
  owner_type: AccountOwner;
  holder_user_id: string | null;
  business_id: string | null;
  id: string;
  name: string;
  kind: "bank" | "wallet" | "shared";
  initial_balance: number;
  current_balance: number;
  color: string | null;
};

export type CreditCard = {
  owner_type: AccountOwner;
  holder_user_id: string | null;
  business_id: string | null;
  id: string;
  name: string;
  limit_amount: number;
  closing_day: number;
  due_day: number;
  color: string | null;
};

export type Budget = {
  id: string;
  category_id: string;
  amount: number;
  month: number;
  year: number;
};

export const useTransactions = () => {
  const { user, profile, scope } = useAuth();
  const { businessId, ready } = useActiveScope();
  return useQuery({
    queryKey: ["transactions", user?.id, profile?.household_id, businessId, scope],
    enabled: ready,
    queryFn: async () => {
      let query = supabase
        .from("transactions")
        .select(`
          *,
          transaction_tags(tag_id)
        `)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false });

      query = query.eq("household_id", profile?.household_id ?? "");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      if (businessId) {
        query = query.eq("owner_type", "business");
      } else if (scope === "casal") {
        query = query.in("owner_type", ["pessoa_a", "pessoa_b", "casal"]);
      } else {
        query = query.eq("owner_type", scope);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data || []).map((r: any) => ({ 
        ...r, 
        amount: Number(r.amount),
        tags: r.transaction_tags?.map((tt: any) => tt.tag_id) || []
      })) as Transaction[];
    },
  });
};

export const useCategories = () => {
  const { user, profile } = useAuth();
  const { businessId, ready } = useActiveScope();
  return useQuery({
    queryKey: ["categories", user?.id, profile?.household_id, businessId],
    enabled: ready,
    queryFn: async () => {
      let query = supabase.from("categories").select("*").eq("household_id", profile?.household_id ?? "").order("name");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as Category[];
    },
  });
};

export const useAccounts = () => {
  const { user, profile } = useAuth();
  const { businessId, ready } = useActiveScope();
  return useQuery({
    queryKey: ["accounts", user?.id, profile?.household_id, businessId],
    enabled: ready,
    queryFn: async () => {
      let query = supabase.from("bank_accounts").select("*").eq("household_id", profile?.household_id ?? "").order("name");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []).map((a: any) => ({ ...a, initial_balance: Number(a.initial_balance), current_balance: Number(a.current_balance ?? a.initial_balance) })) as Account[];
    },
  });
};

export const useCreditCards = () => {
  const { user, profile } = useAuth();
  const { businessId, ready } = useActiveScope();
  return useQuery({
    queryKey: ["credit_cards", user?.id, profile?.household_id, businessId],
    enabled: ready,
    queryFn: async () => {
      let query = supabase.from("credit_cards").select("*").eq("household_id", profile?.household_id ?? "").order("name");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []).map((c: any) => ({ ...c, limit_amount: Number(c.limit_amount) })) as CreditCard[];
    },
  });
};

export const useBudgets = (month: number, year: number) => {
  const { user, profile } = useAuth();
  const { businessId, ready } = useActiveScope();
  return useQuery({
    queryKey: ["budgets", user?.id, profile?.household_id, businessId, month, year],
    enabled: ready,
    queryFn: async () => {
      let query = supabase
        .from("budgets")
        .select("*")
        .eq("month", month)
        .eq("year", year).eq("household_id", profile?.household_id ?? "");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []).map((b: any) => ({ ...b, amount: Number(b.amount) })) as Budget[];
    },
  });
};

export const useRecurringTransactions = () => {
  const { user, profile, scope } = useAuth();
  const { businessId, ready } = useActiveScope();
  return useQuery({
    queryKey: ["recurring_transactions", user?.id, profile?.household_id, businessId, scope],
    enabled: ready,
    queryFn: async () => {
      let query = supabase
        .from("recurring_transactions")
        .select("*")
        .order("start_date", { ascending: false });

      query = query.eq("household_id", profile?.household_id ?? "");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      if (businessId) {
        query = query.eq("owner_type", "business");
      } else if (scope === "casal") {
        query = query.in("owner_type", ["pessoa_a", "pessoa_b", "casal"]);
      } else {
        query = query.eq("owner_type", scope);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data || []).map((r: any) => ({ ...r, amount: Number(r.amount) })) as RecurringTransaction[];
    },
  });
};
