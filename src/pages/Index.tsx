import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useTransactions, useCategories, useCreditCards, useAccounts, useBudgets } from "@/hooks/useFinanceData";
import { useTrips } from "@/hooks/useTagsAndTrips";
import { formatCurrency, formatMonth } from "@/lib/format";
import { budgetUsage, dashboardFinance } from "@/lib/dashboard-finance";
import { transactionOwner } from "@/lib/finance-isolation";
import { useActiveScope } from "@/hooks/useActiveScope";
import { Wallet, TrendingUp, TrendingDown, CreditCard, AlertTriangle, MessageSquare, Clock, AlertCircle, Plane } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { MetricCard } from "@/components/MetricCard";
import { CategoryDonutChart } from "@/components/CategoryDonutChart";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getInsightMessage } from "@/lib/diego-personality";

const Index = () => {
  const now = new Date();

  const { scope, profile } = useAuth();
  const { businessId } = useActiveScope();

  const { data: tx = [] } = useTransactions();
  const { data: cats = [] } = useCategories();
  const { data: cards = [] } = useCreditCards();
  const { data: accounts = [] } = useAccounts();
  const { data: trips = [] } = useTrips();
  const { data: budgets = [] } = useBudgets(now.getMonth() + 1, now.getFullYear());
  const initialBalance = accounts
    .filter(a => businessId || scope === "casal" || transactionOwner(a.owner_type) === scope)
    .reduce((s, a) => s + a.initial_balance, 0);
  const finance = dashboardFinance(tx, initialBalance, now);
  const { realized, realizedMonth, income, expense, pendingExpense, balance } = finance;

  const budget = useMemo(() => budgetUsage(budgets, realizedMonth), [budgets, realizedMonth]);
  const monthResult = income - expense;

  const unpaidTx = useMemo(() => tx.filter(t => t.type === "expense" && t.status !== "pago"), [tx]);
  const overdueTx = useMemo(() => unpaidTx.filter(t => new Date(t.date + "T00:00:00") < new Date(new Date().setHours(0,0,0,0))), [unpaidTx]);

  
  const cardBalance = useMemo(() => {
    return cards.reduce((sum, card) => {
      const cardExpenses = realized
        .filter(t => t.credit_card_id === card.id && t.type === "expense")
        .reduce((s, t) => s + t.amount, 0);
      return sum + cardExpenses;
    }, 0);
  }, [cards, realized]);

  const expensesByCategory = useMemo(() => {
    const map = new Map<string, number>();
    realizedMonth.filter((t) => t.type === "expense").forEach((t) => {
      const k = t.category_id || "out";
      map.set(k, (map.get(k) || 0) + t.amount);
    });
    return Array.from(map.entries())
      .map(([id, value]) => {
        const c = cats.find((c) => c.id === id);
        return { name: c?.name || "Outros", value, color: c?.color || "#64748b" };
      })
      .sort((a, b) => b.value - a.value);
  }, [realizedMonth, cats]);

  const incomeByCategory = useMemo(() => {
    const map = new Map<string, number>();
    realizedMonth.filter((t) => t.type === "income").forEach((t) => {
      const k = t.category_id || "out";
      map.set(k, (map.get(k) || 0) + t.amount);
    });
    return Array.from(map.entries())
      .map(([id, value]) => {
        const c = cats.find((c) => c.id === id);
        return { name: c?.name || "Outros", value, color: c?.color || "#10b981" };
      })
      .sort((a, b) => b.value - a.value);
  }, [realizedMonth, cats]);

  const alerts = useMemo(() => {
    const budgetAlerts = [];
    
    // Simple logic for insights (based on existing code but cleaner)
    if (expense > income && income > 0) {
      const insight = getInsightMessage("negative_month", {});
      if (insight) budgetAlerts.push(insight);
    }

    if (scope === "casal" && realizedMonth.length > 5) {
      const personATx = realizedMonth.filter(t => t.owner_type === "pessoa_a").reduce((s, t) => s + t.amount, 0);
      const personBTx = realizedMonth.filter(t => t.owner_type === "pessoa_b").reduce((s, t) => s + t.amount, 0);
      const total = personATx + personBTx;
      if (total > 0) {
        const diff = personATx / total;
        if (diff > 0.7 || diff < 0.3) {
          const name = diff > 0.7 ? (profile?.person_a_name || "Pessoa A") : (profile?.person_b_name || "Pessoa B");
          const insight = getInsightMessage("casal_imbalance", { personName: name });
          if (insight) budgetAlerts.push(insight);
        }
      }
    }

    return budgetAlerts;
  }, [realizedMonth, income, expense, scope, profile]);

  const tripStats = useMemo(() => {
    const activeTrips = realizedMonth.filter(t => t.trip_id);
    if (activeTrips.length === 0) return null;
    
    // Find unique trip IDs in current month transactions
    const uniqueTripIds = [...new Set(activeTrips.map(t => t.trip_id))];
    const tripId = uniqueTripIds[0];
    const tripInfo = trips.find(t => t.id === tripId);
    
    const allTripTx = realized.filter(t => t.trip_id === tripId && t.type === "expense");
    const total = allTripTx.reduce((s, t) => s + t.amount, 0);
    
    return {
      total,
      count: allTripTx.length,
      tripId,
      tripName: tripInfo?.name || "Viagem"
    };
  }, [realizedMonth, realized, trips]);

  return (
    <div className="space-y-8 pb-12">
      <section>
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground mt-1">{formatMonth(now)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <MetricCard 
            title="Saldo Atual"
            value={formatCurrency(balance)}
            icon={Wallet}
            colorClass="bg-balance/10 text-balance dark:text-balance"
            trend={{ value: "Real", positive: true }}
          />
          <MetricCard 
            title="A pagar (Mês)"
            value={formatCurrency(pendingExpense)}
            icon={Clock}
            colorClass="bg-warning/10 text-warning"
          />
          <MetricCard 
            title="Atrasado"
            value={formatCurrency(overdueTx.reduce((s, t) => s + t.amount, 0))}
            icon={AlertCircle}
            colorClass="bg-expense/10 text-expense dark:text-expense"
          />
          <MetricCard 
            title="Cartão de Crédito"
            value={formatCurrency(cardBalance)}
            icon={CreditCard}
            colorClass="bg-primary/10 text-primary"
          />
        </div>
      </section>

      <section className="space-y-4 border-y border-border py-6">
        <h2 className="text-xl font-bold">Previsão — {formatMonth(finance.nextMonthDate)}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <p className="text-sm text-muted-foreground">Receitas previstas</p>
            <p className="text-xl font-bold text-income">{formatCurrency(finance.nextIncome)}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Despesas previstas</p>
            <p className="text-xl font-bold text-expense">{formatCurrency(finance.nextExpense)}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Resultado previsto do mês</p>
            <p className="text-xl font-bold">{formatCurrency(finance.nextIncome - finance.nextExpense)}</p>
          </div>
        </div>
      </section>

      {alerts.length > 0 && (
        <section className="animate-slide-up">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {alerts.slice(0, 3).map((a, i) => (
              <Card 
                key={i} 
                className={cn(
                  "p-4 border-0 shadow-soft flex items-start gap-4 transition-all hover:scale-[1.02]",
                  a.level === "critical" ? "bg-expense-soft/30" : "bg-warning-soft/30"
                )}
              >
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                  a.level === "critical" ? "bg-expense/10 text-expense" : "bg-warning/10 text-warning"
                )}>
                  {a.type === "alert" ? <AlertTriangle className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
                </div>
                <div>
                  <h4 className="font-bold text-sm">{a.title}</h4>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.body}</p>
                  {a.action && (
                    <button className="text-primary text-[10px] font-bold uppercase tracking-wider mt-2 hover:underline">
                      {a.action}
                    </button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {tripStats && (
        <section className="animate-slide-up">
          <Card className="p-5 border-0 bg-primary/5 border-l-4 border-primary shadow-soft flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <Plane className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-lg">Viagem: {tripStats.tripName}</h3>
                <p className="text-sm text-muted-foreground">Você já gastou <span className="font-bold text-primary">{formatCurrency(tripStats.total)}</span> em {tripStats.count} itens nesta viagem.</p>
              </div>
            </div>
            <button 
              onClick={() => window.location.href = `/relatorios?trip=${tripStats.tripId}`}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-bold shadow-lg shadow-primary/20 hover:scale-105 transition-transform"
            >
              Ver Detalhes
            </button>
          </Card>
        </section>
      )}

      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold">Meu Desempenho — Realizado</h2>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CategoryDonutChart 
            title="Despesas por Categoria"
            data={expensesByCategory}
            total={expense}
          />
          <CategoryDonutChart 
            title="Receitas por Categoria"
            data={incomeByCategory}
            total={income}
          />
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-4 sm:p-6 border-0 bg-card shadow-soft">
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <h3 className="text-lg font-bold">Últimas Transações</h3>
            <Link to="/transacoes" className="text-xs font-bold text-primary hover:underline uppercase tracking-wider">Ver Tudo</Link>
          </div>
          <div className="space-y-3 sm:space-y-4">
            {realizedMonth.slice(0, 5).map((t) => (
              <div key={t.id} className="flex items-center justify-between p-2 sm:p-3 rounded-xl hover:bg-muted/50 transition-colors group">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className={cn(
                    "w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0",
                    t.type === "income" ? "bg-income/10 text-income" : "bg-expense/10 text-expense"
                  )}>
                    {t.type === "income" ? <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" /> : <TrendingDown className="w-4 h-4 sm:w-5 sm:h-5" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{t.description}</p>
                    <p className="text-xs text-muted-foreground">{new Date(t.date).toLocaleDateString('pt-BR')}</p>
                  </div>
                </div>
                <div className={cn("text-sm font-bold shrink-0 ml-2", t.type === "income" ? "text-income" : "text-foreground")}>
                  {t.type === "income" ? "+" : "-"}{formatCurrency(t.amount)}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 border-0 bg-primary text-primary-foreground shadow-lg shadow-primary/20 flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-bold mb-2">Resumo do Mês</h3>
            <p className="text-sm">
              {monthResult > 0
                ? <>Você economizou <span className="font-bold">{formatCurrency(monthResult)}</span> este mês. Continue assim!</>
                : monthResult < 0
                  ? <>Você gastou <span className="font-bold">{formatCurrency(-monthResult)}</span> a mais do que recebeu este mês.</>
                  : "Ainda não há receitas e despesas pagas suficientes para um resumo do mês."}
            </p>
          </div>
          {budget ? (
            <div className="mt-8">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider mb-2">
                <span>Orçamento usado</span>
                <span>{Math.round(budget.percent)}%</span>
              </div>
              <div
                className="w-full bg-white/20 h-2 rounded-full overflow-hidden"
                role="progressbar"
                aria-label="Orçamento usado"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(100, Math.round(budget.percent))}
              >
                <div
                  className={cn("h-full rounded-full transition-all", budget.overBudget ? "bg-warning" : "bg-white")}
                  style={{ width: `${Math.min(100, budget.percent)}%` }}
                />
              </div>
              <p className="text-xs mt-2 opacity-90">
                {budget.overBudget
                  ? `⚠ ${formatCurrency(-budget.remaining)} acima do limite de ${formatCurrency(budget.limit)}`
                  : `${formatCurrency(budget.spent)} de ${formatCurrency(budget.limit)} · restam ${formatCurrency(budget.remaining)}`}
              </p>
            </div>
          ) : (
            <Link
              to="/planejamento"
              className="mt-8 text-xs font-bold uppercase tracking-wider underline underline-offset-4 hover:opacity-80"
            >
              Defina limites de gasto no Planejamento →
            </Link>
          )}
        </Card>
      </section>
    </div>
  );
};

export default Index;
