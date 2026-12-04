import { Card } from "@/components/ui/card";
import { useCreditCards, useTransactions } from "@/hooks/useFinanceData";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CreditCard as CardIcon, Calendar } from "lucide-react";
import { useMemo } from "react";
import { getInvoiceMonth, getInvoiceKey } from "@/lib/invoice";

export const CreditCardStatus = () => {
  const { data: cards = [] } = useCreditCards();
  const { data: transactions = [] } = useTransactions();

  const cardData = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    return cards.map((card) => {
      const cardTx = transactions.filter((t) => t.credit_card_id === card.id);
      
      const invoices: Record<string, number> = {};
      
      cardTx.forEach((t) => {
        const inv = getInvoiceMonth(t.date, card.closing_day);
        const key = getInvoiceKey(inv.month, inv.year);
        invoices[key] = (invoices[key] || 0) + (t.type === "expense" ? t.amount : -t.amount);
      });

      const currentKey = getInvoiceKey(currentMonth, currentYear);
      const nextMonthDate = new Date(currentYear, currentMonth + 1, 1);
      const nextKey = getInvoiceKey(nextMonthDate.getMonth(), nextMonthDate.getFullYear());
      
      // Future installments (all transactions after current month)
      const futureTotal = cardTx
        .filter(t => {
            const inv = getInvoiceMonth(t.date, card.closing_day);
            return (inv.year > currentYear) || (inv.year === currentYear && inv.month > currentMonth);
        })
        .reduce((sum, t) => sum + (t.type === "expense" ? t.amount : -t.amount), 0);

      return {
        ...card,
        currentInvoice: invoices[currentKey] || 0,
        nextInvoice: invoices[nextKey] || 0,
        futureTotal,
      };
    });
  }, [cards, transactions]);


  if (cards.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-base font-bold">Cartões de Crédito</h2>
      </div>

      <div className="grid gap-4">
        {cardData.map((card) => (
          <Card key={card.id} className="p-4 border-0 shadow-soft overflow-hidden relative group">
            <div 
              className="absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 rounded-full opacity-10" 
              style={{ backgroundColor: card.color || "#10b981" }}
            />
            
            <div className="flex items-center gap-3 mb-4">
              <div 
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
                style={{ backgroundColor: card.color || "#10b981" }}
              >
                <CardIcon className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <p className="font-bold text-sm">{card.name}</p>
                <p className="text-xs text-muted-foreground">Fecha dia {card.closing_day} • Vence dia {card.due_day}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Limite disponível</p>
                <p className="text-xs font-bold">{formatCurrency(card.limit_amount - card.currentInvoice)}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="bg-muted/50 p-2 rounded-lg">
                <p className="text-[10px] uppercase text-muted-foreground font-bold mb-1">Atual</p>
                <p className="text-sm font-bold text-expense">{formatCurrency(card.currentInvoice)}</p>
              </div>
              <div className="bg-muted/30 p-2 rounded-lg">
                <p className="text-[10px] uppercase text-muted-foreground font-bold mb-1">Próxima</p>
                <p className="text-sm font-bold">{formatCurrency(card.nextInvoice)}</p>
              </div>
              <div className="bg-muted/30 p-2 rounded-lg">
                <p className="text-[10px] uppercase text-muted-foreground font-bold mb-1">Futuro</p>
                <p className="text-sm font-bold text-muted-foreground">{formatCurrency(card.futureTotal)}</p>
              </div>
            </div>
            
            {card.futureTotal > 0 && (
              <div className="mt-3 flex items-center gap-2 text-[10px] text-muted-foreground bg-accent/30 p-1.5 rounded-md">
                <Calendar className="w-3 h-3" />
                <span>Existem parcelas agendadas para meses seguintes</span>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
};
