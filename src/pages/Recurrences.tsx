import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useRecurringTransactions, useTransactions, useCategories, useAccounts, useCreditCards } from "@/hooks/useFinanceData";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { formatCurrency } from "@/lib/format";
import { Repeat, ChevronLeft, Loader2, Trash2, Edit2, History } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const Recurrences = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: recurrences = [], isLoading } = useRecurringTransactions();
  const { data: transactions = [] } = useTransactions();
  const { data: categories = [] } = useCategories();
  const { data: accounts = [] } = useAccounts();
  const { data: cards = [] } = useCreditCards();

  const [editingRecurrence, setEditingRecurrence] = useState<any>(null);
  const [showConfirmUpdateAll, setShowConfirmUpdateAll] = useState(false);
  const [showOccurrences, setShowOccurrences] = useState<any>(null);
  const [editingOccurrence, setEditingOccurrence] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const toggleActive = async (id: string, current: boolean) => {
    const { error } = await supabase
      .from("recurring_transactions")
      .update({ active: !current })
      .eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success(current ? "Recorrência pausada" : "Recorrência ativada");
      qc.invalidateQueries({ queryKey: ["recurring_transactions"] });
    }
  };

  const deleteRecurrence = async (id: string) => {
    if (!confirm("Deseja realmente excluir esta recorrência? Isso não excluirá as transações já lançadas.")) return;
    const { error } = await supabase.from("recurring_transactions").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Recorrência excluída");
      qc.invalidateQueries({ queryKey: ["recurring_transactions"] });
    }
  };

  const handleUpdateRecurrence = async () => {
    if (!editingRecurrence) return;
    setBusy(true);
    try {
      const { id, ...updateData } = editingRecurrence;
      
      // Parse amount
      const amountValue = typeof updateData.amount === 'string' 
        ? parseFloat(updateData.amount.replace(",", ".")) 
        : updateData.amount;
        
      if (isNaN(amountValue)) throw new Error("Valor inválido");
      updateData.amount = amountValue;

      // Remove fields that shouldn't be updated directly
      delete (updateData as any).user_id;
      delete (updateData as any).created_at;
      delete (updateData as any).updated_at;

      const { error } = await supabase
        .from("recurring_transactions")
        .update(updateData)
        .eq("id", id);

      if (error) throw error;

      // Se o usuário confirmou atualizar todas as futuras
      if (showConfirmUpdateAll) {
        const today = new Date().toISOString().slice(0, 10);
        const { error: txError } = await supabase
          .from("transactions")
          .update({
            amount: amountValue,
            description: updateData.description,
            category_id: updateData.category_id,
            payment_method: updateData.payment_method,
            bank_account_id: updateData.bank_account_id,
            credit_card_id: updateData.credit_card_id,
          })
          .eq("recurring_id", id)
          .gte("date", today);
        
        if (txError) throw txError;
      }

      toast.success("Recorrência atualizada");
      qc.invalidateQueries({ queryKey: ["recurring_transactions"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      setEditingRecurrence(null);
      setShowConfirmUpdateAll(false);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateOccurrence = async () => {
    if (!editingOccurrence) return;
    setBusy(true);
    try {
      const { id, ...updateData } = editingOccurrence;
      
      const amountValue = typeof updateData.amount === 'string' 
        ? parseFloat(updateData.amount.replace(",", ".")) 
        : updateData.amount;
        
      if (isNaN(amountValue)) throw new Error("Valor inválido");

      const { error } = await supabase
        .from("transactions")
        .update({
          amount: amountValue,
          description: updateData.description,
          date: updateData.date,
        })
        .eq("id", id);

      if (error) throw error;

      toast.success("Ocorrência atualizada");
      qc.invalidateQueries({ queryKey: ["transactions"] });
      setEditingOccurrence(null);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ChevronLeft className="w-6 h-6" />
        </Button>
        <h1 className="text-2xl font-bold">Minhas Recorrências</h1>
      </div>

      <div className="space-y-4">
        {recurrences.length === 0 ? (
          <Card className="p-8 text-center border-dashed border-2">
            <Repeat className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground">Você ainda não possui lançamentos recorrentes.</p>
          </Card>
        ) : (
          recurrences.map((rec) => {
            const category = categories.find(c => c.id === rec.category_id);
            const recTransactions = transactions.filter(t => t.recurring_id === rec.id);
            
            return (
              <Card key={rec.id} className={cn("p-5 border-0 shadow-soft transition-all", !rec.active && "opacity-60")}>
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center",
                      rec.type === "income" ? "bg-income text-income-foreground" : "bg-expense text-expense-foreground"
                    )}>
                      <Repeat className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold">{rec.description || "Sem descrição"}</h3>
                      <p className="text-xs text-muted-foreground">
                        {rec.frequency === 'weekly' ? 'Semanal' : rec.frequency === 'monthly' ? 'Mensal' : 'Anual'} • {category?.name || 'Sem categoria'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className={cn("text-lg font-bold", rec.type === "income" ? "text-income" : "text-expense")}>
                      {formatCurrency(rec.amount)}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-medium uppercase text-muted-foreground">{rec.active ? "Ativa" : "Pausada"}</span>
                      <Switch 
                        checked={rec.active} 
                        onCheckedChange={() => toggleActive(rec.id, rec.active)} 
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-border/50">
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setEditingRecurrence({ ...rec })}>
                      <Edit2 className="w-3 h-3 mr-1" /> Editar Tudo
                    </Button>
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setShowOccurrences(rec)}>
                      <History className="w-3 h-3 mr-1" /> Ocorrências
                    </Button>
                  </div>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-expense" onClick={() => deleteRecurrence(rec.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Modal Editar Recorrência */}
      <Dialog open={!!editingRecurrence} onOpenChange={(o) => !o && setEditingRecurrence(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Recorrência</DialogTitle>
            <DialogDescription>Altere os detalhes do modelo desta recorrência.</DialogDescription>
          </DialogHeader>
          {editingRecurrence && (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Input 
                  value={editingRecurrence.description || ""} 
                  onChange={(e) => setEditingRecurrence({...editingRecurrence, description: e.target.value})} 
                />
              </div>
              <div className="space-y-2">
                <Label>Valor</Label>
                <Input 
                  type="text"
                  inputMode="decimal"
                  value={editingRecurrence.amount} 
                  onChange={(e) => setEditingRecurrence({...editingRecurrence, amount: e.target.value.replace(/[^\d.,]/g, "")})} 
                />
              </div>
              <div className="space-y-2">
                <Label>Categoria</Label>
                <select 
                  value={editingRecurrence.category_id}
                  onChange={(e) => setEditingRecurrence({...editingRecurrence, category_id: e.target.value})}
                  className="w-full h-10 rounded-lg border border-input bg-background px-3"
                >
                  {categories.filter(c => c.type === editingRecurrence.type).map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => setEditingRecurrence(null)}>Cancelar</Button>
            <Button onClick={() => setShowConfirmUpdateAll(true)}>Salvar Alterações</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação Atualizar Tudo */}
      <AlertDialog open={showConfirmUpdateAll} onOpenChange={setShowConfirmUpdateAll}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deseja aplicar as mudanças a todas as futuras ocorrências?</AlertDialogTitle>
            <AlertDialogDescription>
              Se você confirmar, todas as transações agendadas (não pagas/futuras) vinculadas a esta recorrência serão atualizadas com os novos valores.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="ghost" onClick={() => { setShowConfirmUpdateAll(false); handleUpdateRecurrence(); }}>Apenas no modelo</Button>
            <AlertDialogAction onClick={handleUpdateRecurrence}>Confirmar para tudo</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal Lista de Ocorrências */}
      <Dialog open={!!showOccurrences} onOpenChange={(o) => !o && setShowOccurrences(null)}>
        <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ocorrências de "{showOccurrences?.description}"</DialogTitle>
            <DialogDescription>Edite transações individuais geradas por esta recorrência.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            {transactions
              .filter(t => t.recurring_id === showOccurrences?.id)
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
              .map(t => (
                <div key={t.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-card shadow-sm">
                  <div>
                    <p className="text-sm font-semibold">{new Date(t.date + 'T00:00:00').toLocaleDateString('pt-BR')}</p>
                    <p className="text-xs text-muted-foreground">{formatCurrency(t.amount)}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setEditingOccurrence({...t})}>
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Editar Ocorrência Única */}
      <Dialog open={!!editingOccurrence} onOpenChange={(o) => !o && setEditingOccurrence(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Ocorrência Única</DialogTitle>
          </DialogHeader>
          {editingOccurrence && (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>Data</Label>
                <Input 
                  type="date"
                  value={editingOccurrence.date} 
                  onChange={(e) => setEditingOccurrence({...editingOccurrence, date: e.target.value})} 
                />
              </div>
              <div className="space-y-2">
                <Label>Valor</Label>
                <Input 
                  type="text"
                  inputMode="decimal"
                  value={editingOccurrence.amount} 
                  onChange={(e) => setEditingOccurrence({...editingOccurrence, amount: e.target.value.replace(/[^\d.,]/g, "")})} 
                />
              </div>
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Input 
                  value={editingOccurrence.description || ""} 
                  onChange={(e) => setEditingOccurrence({...editingOccurrence, description: e.target.value})} 
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingOccurrence(null)}>Cancelar</Button>
            <Button onClick={handleUpdateOccurrence} disabled={busy}>
              {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salvar Ocorrência
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Recurrences;