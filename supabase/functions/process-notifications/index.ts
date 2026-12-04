import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const isService = token === (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "__none__");
    let userId: string | undefined;
    if (isService) {
      const body = await req.json().catch(() => ({}));
      userId = typeof body?.userId === "string" ? body.userId : undefined;
    } else {
      const { data: claims, error: claimsError } = await supabase.auth.getClaims(token);
      if (claimsError || !claims?.claims?.sub) {
        return new Response(JSON.stringify({ error: "Não autorizado" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      userId = claims.claims.sub as string;
    }
    
    let usersQuery = supabase.from("profiles").select("id");
    if (userId) {
      usersQuery = usersQuery.eq("id", userId);
    }
    
    const { data: users, error: usersError } = await usersQuery;
    if (usersError) throw usersError;

    const today = new Date();
    const currentMonth = today.getMonth() + 1;
    const currentYear = today.getFullYear();

    for (const user of users) {
      const { data: settings } = await supabase
        .from("user_notification_settings")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!settings) continue;

      // 1. Check Bills & Income (Recurring Transactions)
      const { data: recurrings } = await supabase
        .from("recurring_transactions")
        .select("*")
        .eq("user_id", user.id)
        .eq("active", true);

      if (recurrings) {
        for (const item of recurrings) {
          if (item.frequency === 'monthly') {
            const startDay = new Date(item.start_date).getDate();
            const dueDate = new Date(today.getFullYear(), today.getMonth(), startDay);
            
            if (item.type === 'expense' && settings.bills_enabled) {
              const threeDaysBefore = new Date(dueDate);
              threeDaysBefore.setDate(dueDate.getDate() - settings.bills_advance_days);

              const isThreeDaysBefore = today.toDateString() === threeDaysBefore.toDateString();
              const isToday = today.toDateString() === dueDate.toDateString();
              const isOverdue = today > dueDate && today.getDate() <= dueDate.getDate() + 3;

              if (isThreeDaysBefore || isToday || isOverdue) {
                const typeSuffix = isThreeDaysBefore ? 'ante' : isToday ? 'today' : 'overdue';
                const cycleId = `bill-${item.id}-${currentMonth}-${currentYear}-${typeSuffix}`;
                
                const { data: existing } = await supabase
                  .from("user_notifications")
                  .select("id")
                  .eq("user_id", user.id)
                  .eq("metadata->>cycle_id", cycleId)
                  .maybeSingle();

                if (!existing) {
                  await supabase.from("user_notifications").insert({
                    user_id: user.id,
                    title: isThreeDaysBefore ? 'Vencimento em breve' : isToday ? 'Vence hoje!' : 'Conta atrasada',
                    message: isThreeDaysBefore 
                      ? `Sua conta "${item.description}" vence em ${settings.bills_advance_days} dias.` 
                      : isToday 
                      ? `Hoje vence a conta "${item.description}".` 
                      : `A conta "${item.description}" venceu e ainda não foi paga.`,
                    category: 'bills',
                    priority: isOverdue || isToday ? 'high' : 'medium',
                    metadata: { recurring_id: item.id, cycle_id: cycleId }
                  });
                }
              }
            } else if (item.type === 'income' && settings.income_enabled) {
              // Income reminder
              if (today.toDateString() === dueDate.toDateString()) {
                const cycleId = `income-${item.id}-${currentMonth}-${currentYear}`;
                const { data: existing } = await supabase
                  .from("user_notifications")
                  .select("id")
                  .eq("user_id", user.id)
                  .eq("metadata->>cycle_id", cycleId)
                  .maybeSingle();

                if (!existing) {
                  await supabase.from("user_notifications").insert({
                    user_id: user.id,
                    title: 'Receita esperada',
                    message: `Seu recebimento de "${item.description}" deve entrar hoje.`,
                    category: 'income',
                    priority: 'medium',
                    metadata: { recurring_id: item.id, cycle_id: cycleId }
                  });
                }
              }
            }
          }
        }
      }

      // 2. Credit Cards
      if (settings.credit_card_enabled) {
        const { data: cards } = await supabase
          .from("credit_cards")
          .select("*")
          .eq("user_id", user.id);

        if (cards) {
          for (const card of cards) {
            const closingDate = new Date(today.getFullYear(), today.getMonth(), card.closing_day);
            const dueDate = new Date(today.getFullYear(), today.getMonth(), card.due_day);
            const tomorrow = new Date(today);
            tomorrow.setDate(today.getDate() + 1);
            
            // Closing soon
            if (tomorrow.toDateString() === closingDate.toDateString()) {
              const cycleId = `cc-close-${card.id}-${currentMonth}-${currentYear}`;
              const { data: existing } = await supabase.from("user_notifications").select("id").eq("user_id", user.id).eq("metadata->>cycle_id", cycleId).maybeSingle();
              if (!existing) {
                await supabase.from("user_notifications").insert({
                  user_id: user.id,
                  title: 'Fatura fechando',
                  message: `Sua fatura do cartão "${card.name}" fecha amanhã.`,
                  category: 'credit_card',
                  priority: 'medium',
                  metadata: { card_id: card.id, cycle_id: cycleId }
                });
              }
            }

            // High usage check (80% of limit)
            // Need to sum transactions for current cycle
            const { data: spent } = await supabase.rpc('get_card_spent_for_cycle', { p_card_id: card.id });
            if (spent && spent > card.limit_amount * 0.8) {
              const cycleId = `cc-limit-${card.id}-${currentMonth}-${currentYear}`;
              const { data: existing } = await supabase.from("user_notifications").select("id").eq("user_id", user.id).eq("metadata->>cycle_id", cycleId).maybeSingle();
              if (!existing) {
                await supabase.from("user_notifications").insert({
                  user_id: user.id,
                  title: 'Limite do cartão',
                  message: `Você já usou mais de 80% do limite do cartão "${card.name}".`,
                  category: 'credit_card',
                  priority: 'medium',
                  metadata: { card_id: card.id, cycle_id: cycleId }
                });
              }
            }
          }
        }
      }

      // 3. Behavioral Insights
      if (settings.behavior_enabled) {
        // Compare current month spending with average of last 3
        const { data: currentMonthSpent } = await supabase.rpc('get_user_monthly_spent', { p_user_id: user.id, p_month: currentMonth, p_year: currentYear });
        const { data: avgSpent } = await supabase.rpc('get_user_avg_spent', { p_user_id: user.id, p_months: 3 });
        
        if (currentMonthSpent && avgSpent && currentMonthSpent > avgSpent * 1.3) {
          const cycleId = `behavior-surge-${user.id}-${currentMonth}-${currentYear}`;
          const { data: existing } = await supabase.from("user_notifications").select("id").eq("user_id", user.id).eq("metadata->>cycle_id", cycleId).maybeSingle();
          if (!existing) {
            await supabase.from("user_notifications").insert({
              user_id: user.id,
              title: 'Aumento de gastos',
              message: `Seus gastos este mês estão 30% acima da sua média habitual.`,
              category: 'behavior',
              priority: 'medium',
              metadata: { cycle_id: cycleId }
            });
          }
        }
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error(error);
    return new Response(JSON.stringify({ error: error.message || "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
