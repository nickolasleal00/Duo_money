import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAccounts, useTransactions } from "@/hooks/useFinanceData";
import { formatCurrency } from "@/lib/format";
import { Plus, Wallet, Landmark, Coins, MoreVertical, Edit2, Trash2, Loader2 } from "lucide-react";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { OwnerSelect, OwnerBadge, OwnerFilters, useOwnerLabels } from "@/components/AccountOwnership";
import { useActiveScope } from "@/hooks/useActiveScope";
import { AccountOwner, balancesByOwner } from "@/lib/finance-isolation";
import { cn } from "@/lib/utils";

const Accounts = () => {
  const { data: accounts = [], isLoading } = useAccounts();
  const { data: transactions = [] } = useTransactions();
  const { user, profile } = useAuth();
  const { businessId, isBusiness } = useActiveScope();
  const labels = useOwnerLabels();
  const [ownerFilter, setOwnerFilter] = useState("all");
  const qc = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  
  const [formData, setFormData] = useState({
    owner_type: "pessoa_a" as AccountOwner,
    name: "",
    kind: "bank" as "bank" | "wallet" | "shared",
    initial_balance: "",
    color: "#9b87f5"
  });

  const totalBalance = useMemo(() => {
    return accounts.reduce((acc, curr) => acc + (curr.current_balance || 0), 0);
  }, [accounts]);

  const getAccountIcon = (kind: string) => {
    switch (kind) {
      case "bank": return Landmark;
      case "wallet": return Wallet;
      case "shared": return Coins;
      default: return Wallet;
    }
  };

  const getAccountKindLabel = (kind: string) => {
    switch (kind) {
      case "bank": return "Conta Bancária";
      case "wallet": return "Dinheiro / Carteira";
      case "shared": return "Conta Conjunta";
      default: return kind;
    }
  };

  const handleSaveAccount = async () => {
    if (busy) return;
    if (!formData.name || !formData.initial_balance) {
      toast.error("Por favor, preencha o nome e o saldo inicial.");
      return;
    }

    if (!user) {
      toast.error("Usuário não autenticado.");
      return;
    }

    if (!profile?.household_id) {
      toast.error("Seu perfil ainda não possui um grupo familiar vinculado. Tente recarregar a página.");
      return;
    }

    setBusy(true);
    
    // Timeout de segurança de 15 segundos
    const timeout = setTimeout(() => {
      {
        setBusy(false);
        toast.error("A operação está demorando mais que o esperado. Verifique sua conexão.");
      }
    }, 15000);

    try {
      console.log("Iniciando salvamento de conta...", { editingAccount, formData });
      const balance = parseFloat(formData.initial_balance.replace(",", "."));
      
      if (editingAccount) {
        const { error } = await supabase.from("bank_accounts").update({
          name: formData.name,
          kind: formData.kind,
          initial_balance: balance,
          owner_type: isBusiness ? "business" : formData.owner_type,
          holder_user_id: formData.owner_type === "pessoa_a" && !isBusiness ? user.id : null,
          color: formData.color
        }).eq("id", editingAccount);
        
        if (error) throw error;
        toast.success("Conta atualizada com sucesso!");
      } else {
        const { error } = await supabase.from("bank_accounts").insert({
          user_id: user.id,
          household_id: profile.household_id,
          business_id: businessId,
          name: formData.name,
          kind: formData.kind,
          initial_balance: balance,
          current_balance: balance,
          owner_type: isBusiness ? "business" : formData.owner_type,
          holder_user_id: formData.owner_type === "pessoa_a" && !isBusiness ? user.id : null,
          color: formData.color
        });
        
        if (error) {
          console.error("Erro ao inserir conta:", error);
          throw error;
        }
        toast.success("Conta adicionada com sucesso!");
      }

      qc.invalidateQueries({ queryKey: ["accounts"] });
      setIsDialogOpen(false);
      setEditingAccount(null);
      setFormData({ owner_type: "pessoa_a", name: "", kind: "bank", initial_balance: "", color: "#9b87f5" });
    } catch (error: any) {
      console.error("Erro completo na operação:", error);
      toast.error(error.message || "Erro ao salvar conta. Verifique os dados.");
    } finally {
      clearTimeout(timeout);
      setBusy(false);
    }
  };

  const handleEditClick = (account: any) => {
    setEditingAccount(account.id);
    setFormData({
      owner_type: account.owner_type,
      name: account.name,
      kind: account.kind,
      initial_balance: account.initial_balance.toString().replace(".", ","),
      color: account.color || "#9b87f5"
    });
    setIsDialogOpen(true);
  };

  const handleDeleteAccount = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir esta conta? Todas as transações vinculadas serão afetadas.")) return;

    try {
      const { error } = await supabase.from("bank_accounts").delete().eq("id", id);
      if (error) throw error;
      toast.success("Conta excluída com sucesso!");
      qc.invalidateQueries({ queryKey: ["accounts"] });
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Contas</h1>
          <p className="text-sm text-muted-foreground">Gerencie seus saldos e instituições</p>
        </div>
        <Button onClick={() => {
          setEditingAccount(null);
          setFormData({ owner_type: "pessoa_a", name: "", kind: "bank", initial_balance: "", color: "#9b87f5" });
          setIsDialogOpen(true);
        }} className="rounded-full gap-2">
          <Plus className="w-4 h-4" /> Adicionar conta
        </Button>
      </div>

      <OwnerFilters value={ownerFilter} onChange={setOwnerFilter} />
      {!isBusiness && profile?.account_type === "casal" && <div className="grid gap-3 sm:grid-cols-3">{(["pessoa_a", "pessoa_b", "conjunta"] as const).map(owner => <div key={owner} className="border-b pb-3"><p className="text-xs text-muted-foreground">{labels[owner]}</p><p className="text-xl font-bold">{formatCurrency(balancesByOwner(accounts)[owner])}</p></div>)}</div>}
      <div className="p-6 bg-primary text-primary-foreground">
        <p className="text-sm opacity-80 mb-1">Saldo Total</p>
        <h2 className="text-3xl font-bold">{formatCurrency(totalBalance)}</h2>
      </div>

      <div className="grid gap-4">
        {accounts.length === 0 ? (
          <Card className="p-8 text-center border-dashed border-2 bg-transparent">
            <Wallet className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-20" />
            <p className="text-muted-foreground">Nenhuma conta cadastrada ainda.</p>
          </Card>
        ) : (
          accounts.filter(account => ownerFilter === "all" || account.owner_type === ownerFilter).map((account) => {
            const Icon = getAccountIcon(account.kind);
            return (
              <Card key={account.id} className="p-4 border-0 shadow-soft hover:shadow-md transition-shadow flex flex-wrap gap-3 items-center justify-between">
                <div className="flex items-center gap-4">
                  <div 
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white"
                    style={{ backgroundColor: account.color || "#9b87f5" }}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold break-words">{account.name}</h3>
                    <OwnerBadge owner={account.owner_type} />
                    <p className="text-xs text-muted-foreground">{getAccountKindLabel(account.kind)}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className={cn(
                      "font-bold",
                      account.current_balance >= 0 ? "text-income" : "text-expense"
                    )}>
                      {formatCurrency(account.current_balance)}
                    </p>
                  </div>
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem 
                        className="gap-2 cursor-pointer"
                        onClick={() => handleEditClick(account)}
                      >
                        <Edit2 className="w-4 h-4" /> Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        className="gap-2 text-destructive cursor-pointer"
                        onClick={() => handleDeleteAccount(account.id)}
                      >
                        <Trash2 className="w-4 h-4" /> Excluir
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </Card>
            );
          })
        )}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingAccount ? "Editar conta" : "Nova conta"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <OwnerSelect value={formData.owner_type} onChange={owner_type => setFormData({ ...formData, owner_type })} />
            <div className="space-y-2">
              <Label htmlFor="name">Nome da Conta</Label>
              <Input 
                id="name" 
                placeholder="Ex: Nubank, Itaú, Carteira" 
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="kind">Tipo</Label>
              <Select 
                value={formData.kind} 
                onValueChange={(val: any) => setFormData({ ...formData, kind: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank">Conta Bancária</SelectItem>
                  <SelectItem value="wallet">Dinheiro / Carteira</SelectItem>
                  <SelectItem value="shared">Conta Conjunta</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="balance">Saldo Inicial</Label>
              <Input 
                id="balance" 
                placeholder="0,00" 
                inputMode="decimal"
                value={formData.initial_balance}
                onChange={(e) => setFormData({ ...formData, initial_balance: e.target.value.replace(/[^\d.,-]/g, "") })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="color">Cor Identificadora</Label>
              <div className="flex gap-2">
                {["#9b87f5", "#7EBF8E", "#F97316", "#0EA5E9", "#D946EF", "#F43F5E"].map((c) => (
                  <button
                    key={c}
                    className={cn(
                      "w-8 h-8 rounded-full border-2 transition-all",
                      formData.color === c ? "border-primary scale-110" : "border-transparent"
                    )}
                    style={{ backgroundColor: c }}
                    onClick={() => setFormData({ ...formData, color: c })}
                  />
                ))}
              </div>
            </div>

            <Button onClick={handleSaveAccount} disabled={busy} className="w-full h-12 font-semibold">
              {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingAccount ? "Salvar Alterações" : "Salvar Conta"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Accounts;