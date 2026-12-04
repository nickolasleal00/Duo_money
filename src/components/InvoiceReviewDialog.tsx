import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCategories, useCreditCards } from "@/hooks/useFinanceData";
import { transactionOwner } from "@/lib/finance-isolation";
import { useActiveScope } from "@/hooks/useActiveScope";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2, Plus, CreditCard as CardIcon, Calendar, Check, AlertCircle } from "lucide-react";
import { calculateInvoiceCompetence } from "@/lib/card-utils";
import { ScrollArea } from "./ui/scroll-area";
import { formatCurrency } from "@/lib/format";

interface InvoiceItem {
  id: string;
  date: string;
  description: string;
  amount: number;
  installments: number;
  installment_number: number;
  category: string;
  category_id?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: InvoiceItem[];
  totalInvoiceAmount?: number;
  dueDate?: string;
  closingDate?: string;
  onComplete: () => void;
  invoiceId?: string;
  initialCardId?: string;
}

export const InvoiceReviewDialog = ({ open, onOpenChange, items: initialItems, totalInvoiceAmount, dueDate, closingDate, onComplete, invoiceId, initialCardId }: Props) => {
  const { businessId, isBusiness } = useActiveScope();
  const { user, scope, profile } = useAuth();
  const qc = useQueryClient();
  const { data: categories = [] } = useCategories();
  const { data: cards = [] } = useCreditCards();

  
  const [items, setItems] = useState<InvoiceItem[]>(initialItems);
  const [cardId, setCardId] = useState<string>(initialCardId || "");
  const [isBusy, setIsBusy] = useState(false);

  // Auto-match categories
  useEffect(() => {
    setItems(previous => previous.map(item => {
      if (item.category_id) return item;
      const matched = categories.find(c => c.name.toLowerCase() === item.category.toLowerCase() && c.type === 'expense');
      return { ...item, category_id: matched?.id };
    }));
  }, [categories]);

  const handleUpdateItem = (id: string, field: keyof InvoiceItem, value: any) => {
    setItems(prev => prev.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const handleRemoveItem = (id: string) => {
    setItems(prev => prev.filter(item => item.id !== id));
  };

  const handleSubmit = async () => {
    if (!cardId) {
      toast.error("Selecione o cartão de crédito");
      return;
    }
    if (!user || !profile?.household_id || isBusy) return;
    const selectedCard = cards.find(c => c.id === cardId);
    if (!selectedCard) return toast.error("Cartão indisponível neste perfil");
    if (items.some(item => !item.category_id || !categories.some(c => c.id === item.category_id && c.type === "expense") || !Number.isFinite(item.amount) || item.amount <= 0 || !item.description.trim())) return toast.error("Confira o valor, a descrição e a categoria de todos os lançamentos.");

    setIsBusy(true);
    try {
      if (invoiceId) {
        const { data: invoice, error } = await supabase.from("invoice_uploads").select("household_id,business_id").eq("id", invoiceId).single();
        if (error || !invoice || invoice.household_id !== profile.household_id || invoice.business_id !== selectedCard.business_id) throw new Error("A fatura e o cartão devem pertencer ao mesmo perfil.");
      }
      // 1. Update card if due date is different

      if (selectedCard && (dueDate || closingDate)) {
        const updateData: any = {};
        if (dueDate) {
          const extractedDueDay = new Date(dueDate + "T00:00:00").getDate();
          if (selectedCard.due_day !== extractedDueDay) updateData.due_day = extractedDueDay;
        }
        if (closingDate) {
          const extractedClosingDay = new Date(closingDate + "T00:00:00").getDate();
          if (selectedCard.closing_day !== extractedClosingDay) updateData.closing_day = extractedClosingDay;
        }

        if (Object.keys(updateData).length > 0) {
          const { error: cardError } = await supabase
            .from("credit_cards")
            .update(updateData)
            .eq("id", cardId);
          if (cardError) throw cardError;
          qc.invalidateQueries({ queryKey: ["credit_cards"] });
        }
      }

      // 2. Create or Update Invoice Upload record
      let uploadId = invoiceId;

      if (invoiceId) {
        // If reprocessing, delete old transactions first
        const { error: deleteError } = await supabase
          .from("transactions")
          .delete()
          .eq("invoice_id", invoiceId);
        if (deleteError) throw deleteError;

        const { error: uploadError } = await supabase
          .from("invoice_uploads")
          .update({
            credit_card_id: cardId,
            total_amount: totalInvoiceAmount || items.reduce((sum, item) => sum + item.amount, 0),
            items_count: items.length,
            status: 'completed',
            raw_data: items as any,
            due_date: dueDate,
            closing_date: closingDate
          })
          .eq("id", invoiceId);

        if (uploadError) throw uploadError;
      } else {
        const { data: upload, error: uploadError } = await supabase
          .from("invoice_uploads")
          .insert({
            user_id: user.id,
            household_id: profile.household_id,
              business_id: businessId,
            credit_card_id: cardId,
            total_amount: totalInvoiceAmount || items.reduce((sum, item) => sum + item.amount, 0),
            items_count: items.length,
            status: 'completed',
            raw_data: items as any,
            due_date: dueDate,
            closing_date: closingDate
          })
          .select()
          .single();

        if (uploadError) throw uploadError;
        uploadId = upload.id;
      }

      const closingDay = selectedCard?.closing_day || 1;

      // 3. Prepare transactions
      const allTransactions: any[] = [];
      
      for (const item of items) {
        // Determinando a primeira competência (mês da fatura)
        // Se temos a dueDate da fatura, usamos o mês dela como base para o item atual
        let baseDate: Date;
        if (dueDate) {
          baseDate = new Date(dueDate + "T00:00:00");
          // A competência é o mês do vencimento
        } else {
          baseDate = calculateInvoiceCompetence(item.date, closingDay);
        }

        if (item.installments > 1) {
          const group = crypto.randomUUID();
          const per = item.amount;
          
          // Se for uma importação de fatura e o item_number > 1, 
          // significa que estamos importando uma parcela específica e queremos as futuras também.
          const startAt = item.installment_number || 1;
          
          for (let i = startAt; i <= item.installments; i++) {
            const d = new Date(baseDate);
            // Ajusta o mês baseado em qual parcela estamos importando agora
            // Se estamos importando a parcela 'startAt' na 'baseDate', 
            // a próxima parcela (startAt + 1) será em baseDate + 1 mês.
            d.setMonth(d.getMonth() + (i - startAt));

            allTransactions.push({
              user_id: user.id,
              household_id: profile.household_id,
              business_id: businessId,
              type: "expense",
              amount: per,
              description: `${item.description} (${i}/${item.installments})`,
              date: d.toISOString().slice(0, 10),
              category_id: item.category_id,
              credit_card_id: cardId,
              payment_method: "credit_card",
              owner_type: transactionOwner(selectedCard.owner_type),
              installments: item.installments,
              installment_number: i,
              installment_group: group,
              status: "pago",
              invoice_id: uploadId
            });
          }
        } else {
          allTransactions.push({
            user_id: user.id,
            household_id: profile.household_id,
              business_id: businessId,
            type: "expense",
            amount: item.amount,
            description: item.description,
            date: baseDate.toISOString().slice(0, 10),
            category_id: item.category_id,
            credit_card_id: cardId,
            payment_method: "credit_card",
            owner_type: transactionOwner(selectedCard.owner_type),
            installments: 1,
            installment_number: 1,
            status: "pago",
            invoice_id: uploadId
          });
        }
      }

      const { error: txError } = await supabase.from("transactions").insert(allTransactions);
      if (txError) throw txError;

      toast.success(`${items.length} despesas importadas com sucesso!`);
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["invoice_uploads"] });
      onComplete();
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error importing invoice:", error);
      toast.error(error.message || "Erro ao importar fatura");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="flex items-center gap-2 text-2xl">
            Revisar Fatura <Check className="w-6 h-6 text-green-500" />
          </DialogTitle>
          <div className="flex items-center gap-4 mt-2">
            <div className="flex-1">
              <Label>Cartão de Crédito</Label>
              <div className="flex gap-2 mt-1">
                <Select value={cardId} onValueChange={setCardId}>
                  <SelectTrigger className="flex-1 h-10">
                    <SelectValue placeholder="Selecione o cartão" />
                  </SelectTrigger>
                  <SelectContent>
                    {cards.map(card => (
                      <SelectItem key={card.id} value={card.id}>{card.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button 
                  variant="outline" 
                  size="icon" 
                  className="h-10 w-10 shrink-0"
                  onClick={() => {
                    const name = prompt("Nome do novo cartão:");
                    if (!name) return;
                    const closing = parseInt(prompt("Dia de fechamento (1-31):") || "1");
                    const due = parseInt(prompt("Dia de vencimento (1-31):") || "10");
                    const limit = parseFloat(prompt("Limite total:") || "1000");
                    
                    supabase.from("credit_cards").insert({
                      user_id: user?.id,
                      business_id: businessId,
                      owner_type: isBusiness ? "business" : "pessoa_a",
                      name,
                      closing_day: closing,
                      due_day: due,
                      limit_amount: limit,
                      household_id: profile?.household_id
                    }).select().single().then(({ data, error }) => {
                      if (error) toast.error("Erro ao criar cartão");
                      else {
                        qc.invalidateQueries({ queryKey: ["credit_cards"] });
                        setCardId(data.id);
                        toast.success("Cartão criado!");
                      }
                    });
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
            {totalInvoiceAmount && (
              <div className="text-right hidden sm:block">
                <Label className="text-muted-foreground">Total da Fatura</Label>
                <div className="text-xl font-bold">{formatCurrency(totalInvoiceAmount)}</div>
              </div>
            )}
          </div>

        </DialogHeader>

        <ScrollArea className="flex-1 px-6">
          <div className="space-y-4 py-4">
            {items.map((item) => (
              <div key={item.id} className="p-4 rounded-xl border bg-card/50 hover:bg-card transition-colors space-y-3 relative group">
                <button 
                  onClick={() => handleRemoveItem(item.id)}
                  className="absolute top-2 right-2 p-1.5 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-[10px] uppercase text-muted-foreground">Descrição</Label>
                    <Input 
                      value={item.description} 
                      onChange={(e) => handleUpdateItem(item.id, 'description', e.target.value)}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase text-muted-foreground">Valor da compra / parcela</Label>
                      <Input 
                        type="number"
                        value={item.amount} 
                        onChange={(e) => handleUpdateItem(item.id, 'amount', parseFloat(e.target.value))}
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase text-muted-foreground">Data</Label>
                      <Input 
                        type="date"
                        value={item.date} 
                        onChange={(e) => handleUpdateItem(item.id, 'date', e.target.value)}
                        className="h-8 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-[10px] uppercase text-muted-foreground">Categoria</Label>
                    <Select value={item.category_id} onValueChange={(val) => handleUpdateItem(item.id, 'category_id', val)}>
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.filter(c => c.type === 'expense').map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end gap-2">
                    <div className="flex-1 space-y-1">
                      <Label className="text-[10px] uppercase text-muted-foreground">Parcelas</Label>
                      <Input 
                        type="number"
                        min="1"
                        value={item.installments} 
                        onChange={(e) => handleUpdateItem(item.id, 'installments', parseInt(e.target.value) || 1)}
                        className="h-8 text-sm"
                      />
                    </div>
                    {item.installments > 1 && (
                      <div className="flex-1 pb-1 text-[11px] text-muted-foreground">
                        {formatCurrency(item.amount)} / mês
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        <DialogFooter className="p-6 border-t bg-muted/20">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isBusy}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={isBusy || items.length === 0} className="gap-2">
            {isBusy ? "Importando..." : `Confirmar ${items.length} itens`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
