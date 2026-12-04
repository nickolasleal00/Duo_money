import { useSyncExternalStore, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Scope global do app: define qual lente o usuário está olhando.
 * - individual / pessoa_a / pessoa_b: finanças pessoais
 * - couple / casal: finanças do casal
 * - business:<id>: finanças da empresa selecionada
 */
export type OwnerScope =
  | { kind: "individual" }
  | { kind: "couple" }
  | { kind: "business"; businessId: string };

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
};

export interface Business {
  id: string;
  household_id: string;
  name: string;
  trade_name: string | null;
  cnpj: string | null;
  segment: string | null;
  color: string | null;
  is_active: boolean;
}

export function useBusinesses() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["businesses", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("businesses" as any)
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as Business[];
    },
  });
}

export function useActiveScope() {
  const { user, profile } = useAuth();
  const { data: businesses = [], isLoading } = useBusinesses();
  const key = `dagrana:activeScope:${user?.id ?? "signed-out"}`;
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(key), () => null);
  let scope: OwnerScope = profile?.account_type === "casal" ? { kind: "couple" } : { kind: "individual" };
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed?.kind === "business" && businesses.some(b => b.id === parsed.businessId)) scope = { kind: "business", businessId: parsed.businessId };
    else if (parsed?.kind === "individual") scope = { kind: "individual" };
    else if (parsed?.kind === "couple" && profile?.account_type === "casal") scope = { kind: "couple" };
  } catch {}
  const setScope = useCallback((next: OwnerScope) => {
    localStorage.setItem(key, JSON.stringify(next));
    listeners.forEach(listener => listener());
  }, [key]);
  return { scope, setScope, isBusiness: scope.kind === "business", businessId: scope.kind === "business" ? scope.businessId : null, ready: Boolean(user && profile?.id === user.id && profile.household_id) && !(raw?.includes('"business"') && isLoading) };
}
