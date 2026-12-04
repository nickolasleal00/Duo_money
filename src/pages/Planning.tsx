import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBudgets, useCategories, useTransactions } from "@/hooks/useFinanceData";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Plus, Target, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useActiveScope } from "@/hooks/useActiveScope";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const Planning = () => {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const { businessId } = useActiveScope();
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: budgets = [] } = useBudgets(month, year);
  const { data: cats = [] } = useCategories();
  const { data: tx = [] } = useTransactions();

  const [open, setOpen] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  const expenseCats = cats.filter((c) => c.type === "expense");

  const data = useMemo(() => {
    return budgets.map((b) => {
      const spent = tx
        .filter((t) => {
          const d = new Date(t.date + "T00:00:00");
          return (
            t.type === "expense" &&
            t.category_id === b.category_id &&
            d.getMonth() + 1 === month &&
            d.getFullYear() === year
          );
        })
        .reduce((s, t) => s + t.amount, 0);
      const cat = cats.find((c) => c.id === b.category_id);
      const pct = Math.min(100, (spent / b.amount) * 100);
      const real = (spent / b.amount) * 100;
      return { ...b, spent, cat, pct, real };
    });
  }, [budgets, tx, cats, month, year]);

  const save = async () => {
    if (!categoryId || !amount) {
      toast.error("Preencha categoria e valor");
      return;
    }
    if (!user) return;
    setBusy(true);
    try {
      const value = parseFloat(amount.replace(",", "."));
      const { error } = await supabase.from("budgets").upsert(
        { user_id: user.id, business_id: businessId, category_id: categoryId, amount: value, month, year },
        { onConflict: "user_id,category_id,month,year" }
      );
      if (error) throw error;
      toast.success("Orçamento salvo!");
      qc.invalidateQueries({ queryKey: ["budgets"] });
      setOpen(false);
      setAmount("");
      setCategoryId("");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Planejamento</h1>
          <p className="text-sm text-muted-foreground">O que você planejou gastar</p>
        </div>
        <Button onClick={() => setOpen(true)} size="sm" className="rounded-full">
          <Plus className="w-4 h-4 mr-1" /> Adicionar
        </Button>
      </div>

      {data.length === 0 ? (
        <Card className="p-8 border-0 shadow-soft text-center">
          <Target className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
          <p className="font-semibold">Defina seus limites agora.</p>
          <p className="text-sm text-muted-foreground mt-1">
            Estabeleça limites para acompanhar seus gastos.
          </p>
        </Card>
      ) : (
        data.map((b) => {
          const status =
            b.real >= 100 ? "expense" : b.real >= 80 ? "warning" : "income";
          return (
            <Card key={b.id} className="p-4 border-0 shadow-soft">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ background: b.cat?.color }} />
                  <span className="font-semibold">{b.cat?.name || "?"}</span>
                </div>
                <span className={cn(
                  "text-xs font-bold px-2 py-1 rounded-full",
                  status === "income" && "bg-income-soft text-income",
                  status === "warning" && "bg-warning-soft text-warning",
                  status === "expense" && "bg-expense-soft text-expense"
                )}>
                  {b.real.toFixed(0)}%
                </span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={cn(
                    "h-full transition-all",
                    status === "income" && "bg-income",
                    status === "warning" && "bg-warning",
                    status === "expense" && "bg-expense"
                  )}
                  style={{ width: `${b.pct}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-muted-foreground mt-2">
                <span>{formatCurrency(b.spent)}</span>
                <span>de {formatCurrency(b.amount)}</span>
              </div>
            </Card>
          );
        })
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Novo orçamento</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Categoria</Label>
              <div className="flex flex-wrap gap-2">
                {expenseCats.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCategoryId(c.id)}
                    className={cn(
                      "px-3 py-2 rounded-full text-sm font-medium border transition-smooth",
                      categoryId === c.id
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted border-transparent"
                    )}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Limite mensal</Label>
              <Input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
                placeholder="0,00"
                className="h-12 text-xl text-center font-bold"
              />
            </div>
            <Button onClick={save} disabled={busy} className="w-full h-12 font-semibold">
              {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salvar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Planning;
