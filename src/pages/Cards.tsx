import { useCreditCards, useTransactions } from "@/hooks/useFinanceData";
import { formatCurrency } from "@/lib/format";
import { CreditCard, Plus, ArrowUpRight, TrendingDown, Sparkles, FileText } from "lucide-react";
import { useNavigate, Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { CreditCardDetails } from "@/components/CreditCardDetails";
import { OwnerFilters, OwnerBadge } from "@/components/AccountOwnership";
import { InvoiceScanner } from "@/components/InvoiceScanner";


const Cards = () => {
  const navigate = useNavigate();
  const [ownerFilter, setOwnerFilter] = useState("all");
  const { data: cards = [] } = useCreditCards();
  const { data: tx = [] } = useTransactions();
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  if (selectedCardId) {
    return <CreditCardDetails cardId={selectedCardId} onBack={() => setSelectedCardId(null)} />;
  }

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Meus Cartões</h1>
          <p className="text-muted-foreground mt-1">Gerencie seus limites e faturas.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" asChild>
            <Link to="/cartoes/historico">
              <FileText className="w-4 h-4" />
              Histórico
            </Link>
          </Button>
          <Button className="gap-2" onClick={() => navigate("/perfil?new=card")}>
            <Plus className="w-4 h-4" />
            Novo Cartão
          </Button>
        </div>
      </div>

      <OwnerFilters value={ownerFilter} onChange={setOwnerFilter} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <Card className="p-6 border-2 border-dashed border-primary/20 bg-primary/5 rounded-3xl h-full flex flex-col justify-center gap-4">
            <div className="space-y-2">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-primary" />
                Importação Inteligente
              </h3>
              <p className="text-sm text-muted-foreground">
                Envie um print ou PDF da sua fatura e a IA identifica todos os gastos para você.
              </p>
            </div>
            <InvoiceScanner />
          </Card>
        </div>

        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">

        {cards.filter(card => ownerFilter === "all" || card.owner_type === ownerFilter).map((card) => {
          const cardExpenses = tx
            .filter(t => t.credit_card_id === card.id && t.type === "expense")
            .reduce((s, t) => s + t.amount, 0);
          
          const limitPct = (cardExpenses / card.limit_amount) * 100;

          return (
            <Card key={card.id} className="p-6 border-0 bg-card shadow-soft hover:shadow-lg transition-all group overflow-hidden relative">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110" />
              
              <div className="flex items-center justify-between mb-8 relative">
                <div className="p-3 rounded-xl bg-primary/10 text-primary">
                  <CreditCard className="w-6 h-6" />
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Vencimento</p>
                  <p className="text-sm font-bold">Dia {card.due_day}</p>
                </div>
              </div>

              <div className="mb-6 relative">
                <p className="text-xs font-medium text-muted-foreground mb-1">{card.name}</p>
                <OwnerBadge owner={card.owner_type} />
                <h3 className="text-2xl font-bold">{formatCurrency(cardExpenses)}</h3>
              </div>

              <div className="space-y-4 relative">
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-muted-foreground">Limite utilizado</span>
                    <span className="font-bold">{limitPct.toFixed(0)}%</span>
                  </div>
                  <div className="w-full bg-muted h-1.5 rounded-full overflow-hidden">
                    <div 
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        limitPct > 90 ? "bg-expense" : limitPct > 70 ? "bg-warning" : "bg-primary"
                      )} 
                      style={{ width: `${Math.min(limitPct, 100)}%` }} 
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-border">
                  <div className="flex items-center gap-2">
                    <TrendingDown className="w-4 h-4 text-expense" />
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase">Disponível</p>
                      <p className="text-xs font-bold">{formatCurrency(card.limit_amount - cardExpenses)}</p>
                    </div>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-8 text-[10px] uppercase font-bold tracking-wider"
                    onClick={() => setSelectedCardId(card.id)}
                  >
                    Detalhes <ArrowUpRight className="ml-1 w-3 h-3" />
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
        </div>
      </div>
    </div>
  );
};

export default Cards;

