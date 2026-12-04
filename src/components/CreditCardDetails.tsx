import { useState, useMemo } from "react";
import { useTransactions, useCreditCards, useCategories, Transaction, CreditCard } from "@/hooks/useFinanceData";
import { formatCurrency } from "@/lib/format";
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar, 
  User, 
  Tag, 
  CreditCard as CardIcon,
  Zap,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  Sparkles
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getInvoiceMonth } from "@/lib/invoice";

interface CreditCardDetailsProps {
  cardId: string;
  onBack?: () => void;
}

export const CreditCardDetails = ({ cardId, onBack }: CreditCardDetailsProps) => {
  const queryClient = useQueryClient();
  const { data: cards = [] } = useCreditCards();
  const { data: transactions = [] } = useTransactions();
  const { data: categories = [] } = useCategories();
  
  const card = cards.find(c => c.id === cardId);
  
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [ownerFilter, setOwnerFilter] = useState<string>("all");

  const months = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];


  const invoiceTransactions = useMemo(() => {
    if (!card) return [];
    
    return transactions.filter(t => {
      if (t.credit_card_id !== cardId) return false;
      
      const inv = getInvoiceMonth(t.date, card.closing_day);
      const monthMatch = inv.month === selectedMonth && inv.year === selectedYear;
      const ownerMatch = ownerFilter === "all" || t.owner_type === ownerFilter;
      
      return monthMatch && ownerMatch;
    });
  }, [transactions, card, selectedMonth, selectedYear, ownerFilter, cardId]);

  const futureInstallments = useMemo(() => {
    if (!card) return [];
    return transactions.filter(t => {
      if (t.credit_card_id !== cardId) return false;
      if (!t.installment_group) return false;
      
      const inv = getInvoiceMonth(t.date, card.closing_day);
      // Future is anything after the selected month/year
      return (inv.year > selectedYear) || (inv.year === selectedYear && inv.month > selectedMonth);
    });
  }, [transactions, card, selectedMonth, selectedYear, cardId]);

  const handleAnticipate = async (groupId: string) => {
    // Find the next available future installment for this group
    const groupTxs = transactions
      .filter(t => t.installment_group === groupId)
      .sort((a, b) => a.installment_number - b.installment_number);
    
    const nextFuture = groupTxs.find(t => {
      const inv = getInvoiceMonth(t.date, card!.closing_day);
      return (inv.year > selectedYear) || (inv.year === selectedYear && inv.month > selectedMonth);
    });

    if (!nextFuture) {
      toast.error("Não há parcelas futuras para antecipar neste grupo.");
      return;
    }

    // Move to "today" or a date that fits in the current viewed invoice
    // To be safe and fall into the selected invoice, we set it to a date within the range
    // If we are looking at a future month, we should probably set it to today if today falls in that invoice, 
    // or just the closing_day - 1 of that month.
    const targetDate = new Date(selectedYear, selectedMonth, Math.min(card!.closing_day - 1, 28));
    const dateStr = targetDate.toISOString().split('T')[0];

    const { error } = await supabase
      .from("transactions")
      .update({ date: dateStr })
      .eq("id", nextFuture.id);

    if (error) {
      toast.error("Erro ao antecipar parcela: " + error.message);
    } else {
      toast.success(`Parcela ${nextFuture.installment_number}/${nextFuture.installments} antecipada!`);
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    }
  };

  const handleSettle = async (groupId: string) => {
    const futureTxs = transactions.filter(t => {
      if (t.installment_group !== groupId) return false;
      const inv = getInvoiceMonth(t.date, card!.closing_day);
      return (inv.year > selectedYear) || (inv.year === selectedYear && inv.month > selectedMonth);
    });

    if (futureTxs.length === 0) {
      toast.error("Não há parcelas futuras para quitar.");
      return;
    }

    const targetDate = new Date(selectedYear, selectedMonth, Math.min(card!.closing_day - 1, 28));
    const dateStr = targetDate.toISOString().split('T')[0];

    const { error } = await supabase
      .from("transactions")
      .update({ date: dateStr })
      .in("id", futureTxs.map(t => t.id));

    if (error) {
      toast.error("Erro ao quitar parcelamento: " + error.message);
    } else {
      toast.success(`${futureTxs.length} parcelas quitadas para este mês!`);
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    }
  };

  if (!card) return <div>Cartão não encontrado</div>;

  const totalInvoice = invoiceTransactions.reduce((sum, t) => sum + (t.type === "expense" ? t.amount : -t.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {onBack && (
            <Button variant="ghost" size="icon" onClick={onBack}>
              <ChevronLeft className="w-5 h-5" />
            </Button>
          )}
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <CardIcon className="w-6 h-6 text-primary" />
              {card.name}
            </h2>
            <p className="text-sm text-muted-foreground">Fatura de {months[selectedMonth]} {selectedYear}</p>
          </div>

        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select 
            value={`${selectedYear}-${selectedMonth}`} 
            onValueChange={(val) => {
              const [y, m] = val.split("-").map(Number);
              setSelectedYear(y);
              setSelectedMonth(m);
            }}
          >
            <SelectTrigger className="w-[180px] h-9">
              <Calendar className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Mês" />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }).map((_, i) => {
                const d = new Date();
                const date = new Date(d.getFullYear(), d.getMonth() - 6 + i, 1);
                const m = date.getMonth();
                const y = date.getFullYear();
                return (
                  <SelectItem key={`${y}-${m}`} value={`${y}-${m}`}>
                    {months[m]} {y}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>

          <Select value={ownerFilter} onValueChange={setOwnerFilter}>
            <SelectTrigger className="w-[140px] h-9">
              <User className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Responsável" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="pessoa_a">Pessoa A</SelectItem>
              <SelectItem value="pessoa_b">Pessoa B</SelectItem>
              <SelectItem value="casal">Casal</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4 bg-card border-0 shadow-soft">
          <p className="text-xs font-bold text-muted-foreground uppercase mb-1">Total da Fatura</p>
          <h3 className="text-2xl font-bold text-expense">{formatCurrency(totalInvoice)}</h3>
        </Card>
        <Card className="p-4 bg-card border-0 shadow-soft">
          <p className="text-xs font-bold text-muted-foreground uppercase mb-1">Vencimento</p>
          <h3 className="text-2xl font-bold">Dia {card.due_day}</h3>
        </Card>
        <Card className="p-4 bg-card border-0 shadow-soft">
          <p className="text-xs font-bold text-muted-foreground uppercase mb-1">Fechamento</p>
          <h3 className="text-2xl font-bold">Dia {card.closing_day}</h3>
        </Card>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-bold flex items-center gap-2">
          <ArrowUpRight className="w-5 h-5" />
          Itens da Fatura
        </h3>
        
        {invoiceTransactions.length === 0 ? (
          <Card className="p-8 text-center border-dashed border-2">
            <p className="text-muted-foreground">Nenhuma transação encontrada para este período e filtro.</p>
          </Card>
        ) : (
          <div className="grid gap-3">
            {invoiceTransactions.map((t) => {
              const category = categories.find(c => c.id === t.category_id);
              const isInstallment = t.installments > 1;
              const isRecurring = !!t.recurring_id;
              
              // Find if there are future installments for this group
              const hasFuture = t.installment_group && futureInstallments.some(f => f.installment_group === t.installment_group);

              return (
                <Card key={t.id} className="p-4 border-0 shadow-soft hover:shadow-md transition-all">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0",
                        t.type === "income" ? "bg-income" : "bg-expense"
                      )}>
                        {isRecurring ? <Zap className="w-5 h-5" /> : <CardIcon className="w-5 h-5" />}
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm">{t.description || "Sem descrição"}</h4>
                          {isInstallment && (
                            <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded font-bold">
                              {t.installment_number}/{t.installments}
                            </span>
                          )}
                          {isRecurring && (
                            <span className="text-[10px] bg-secondary text-secondary-foreground px-1.5 py-0.5 rounded font-bold">
                              Recorrente
                            </span>
                          )}

                        </div>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {new Date(t.date + 'T00:00:00').toLocaleDateString('pt-BR')}
                          </span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Tag className="w-3 h-3" />
                            {category?.name || 'Sem categoria'}
                          </span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1 capitalize">
                            <User className="w-3 h-3" />
                            {t.owner_type.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className={cn("font-bold text-lg", t.type === "income" ? "text-income" : "text-expense")}>
                        {formatCurrency(t.amount)}
                      </span>
                      
                      {isInstallment && hasFuture && (
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 text-[10px] uppercase font-bold px-2 py-0"
                            onClick={() => handleAnticipate(t.installment_group!)}
                          >
                            Antecipar
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 text-[10px] uppercase font-bold px-2 py-0 border-expense/20 text-expense hover:bg-expense/10"
                            onClick={() => handleSettle(t.installment_group!)}
                          >
                            Quitar
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Insights Section */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold flex items-center gap-2">
          <Zap className="w-5 h-5 text-primary" />
          Insights da Fatura
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(() => {
            const catMap = new Map<string, number>();
            invoiceTransactions.forEach(t => {
              if (t.type === 'expense') {
                const catName = categories.find(c => c.id === t.category_id)?.name || 'Outros';
                catMap.set(catName, (catMap.get(catName) || 0) + t.amount);
              }
            });
            const topCat = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1])[0];
            
            const prevMonth = selectedMonth === 0 ? 11 : selectedMonth - 1;
            const prevYear = selectedMonth === 0 ? selectedYear - 1 : selectedYear;
            const prevTransactions = transactions.filter(t => {
              if (t.credit_card_id !== cardId) return false;
              const inv = getInvoiceMonth(t.date, card.closing_day);
              return inv.month === prevMonth && inv.year === prevYear;
            });
            const prevTotal = prevTransactions.reduce((sum, t) => sum + (t.type === "expense" ? t.amount : -t.amount), 0);
            const diffPct = prevTotal > 0 ? ((totalInvoice - prevTotal) / prevTotal) * 100 : 0;

            return (
              <>
                <Card className="p-4 bg-primary/5 border-primary/20 border-l-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-bold text-muted-foreground uppercase">Maior Gasto</p>
                    <Sparkles className="w-4 h-4 text-primary" />
                  </div>
                  {topCat ? (
                    <div>
                      <h4 className="font-bold text-lg">{topCat[0]}</h4>
                      <p className="text-xs text-muted-foreground">{formatCurrency(topCat[1])} neste mês</p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Sem dados suficientes</p>
                  )}
                </Card>

                <Card className={cn(
                  "p-4 border-l-4",
                  diffPct > 0 ? "bg-expense/5 border-expense/20" : "bg-income/5 border-income/20"
                )}>
                  <p className="text-xs font-bold text-muted-foreground uppercase mb-1">Comparativo</p>
                  <div>
                    <h4 className={cn("font-bold text-lg", diffPct > 0 ? "text-expense" : "text-income")}>
                      {diffPct > 0 ? "+" : ""}{diffPct.toFixed(1)}% que o mês anterior
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      {diffPct > 0 ? "Você gastou mais que no mês passado" : "Você economizou em relação ao mês passado"}
                    </p>
                  </div>
                </Card>
              </>
            );
          })()}
        </div>
      </div>

      <div className="mt-8 space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Saúde do Cartão</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="p-4 bg-card border shadow-soft flex items-center gap-4">
            <div className={cn(
              "p-3 rounded-full",
              (totalInvoice / (card.limit_amount || 1)) > 0.8 ? "bg-expense/10 text-expense" : "bg-income/10 text-income"
            )}>
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Uso do Limite</p>
              <h4 className="font-bold">{( (totalInvoice / (card.limit_amount || 1)) * 100 ).toFixed(1)}%</h4>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {(totalInvoice / (card.limit_amount || 1)) > 0.8 ? "Cuidado! Limite quase esgotado." : "Uso dentro da margem segura."}
              </p>
            </div>
          </Card>

          <Card className="p-4 bg-card border shadow-soft flex items-center gap-4">
            <div className="p-3 rounded-full bg-primary/10 text-primary">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Próximo Vencimento</p>
              <h4 className="font-bold">{card.due_day}/{selectedMonth + 1}/{selectedYear}</h4>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Vence em {Math.ceil((new Date(selectedYear, selectedMonth, card.due_day).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))} dias
              </p>
            </div>
          </Card>
        </div>

        {/* Alerts */}
        <div className="space-y-3">
          {transactions.filter(t => t.credit_card_id === cardId && !t.date).length > 0 && (
            <div className="flex items-start gap-3 p-4 bg-expense/10 text-expense rounded-xl border border-expense/20">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm">Transações sem data detectadas</p>
                <p className="text-xs opacity-80">Algumas transações deste cartão não possuem data e não aparecerão na fatura corretamente.</p>
              </div>
            </div>
          )}

          {invoiceTransactions.some(t => {
            const d = new Date(t.date + 'T00:00:00');
            return d.getDate() === card.closing_day;
          }) && (
            <div className="flex items-start gap-3 p-4 bg-warning/10 text-warning rounded-xl border border-warning/20">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm">Transações no dia de fechamento</p>
                <p className="text-xs opacity-80">Existem compras realizadas exatamente no dia do fechamento (Dia {card.closing_day}). Elas podem cair nesta fatura ou na próxima dependendo do horário do processamento pelo banco.</p>
              </div>
            </div>
          )}

          {invoiceTransactions.length > 0 && !invoiceTransactions.some(t => t.type === 'expense' && t.amount > card.limit_amount * 0.5) && (
            <div className="flex items-start gap-3 p-4 bg-income/10 text-income rounded-xl border border-income/20">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm">Saúde financeira estável</p>
                <p className="text-xs opacity-80">Nenhuma despesa individual compromete mais de 50% do limite nesta fatura.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
