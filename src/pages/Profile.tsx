import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useAccounts, useCreditCards } from "@/hooks/useFinanceData";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/format";
import { CreditCard, Wallet, LogOut, Plus, GraduationCap, Loader2, Trash2, Key, Repeat, Sun, Moon, Monitor } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { OwnerSelect, OwnerBadge } from "@/components/AccountOwnership";
import { AccountOwner } from "@/lib/finance-isolation";
import { useActiveScope } from "@/hooks/useActiveScope";
import { toast } from "sonner";

import { useNavigate, useSearchParams } from "react-router-dom";

const Profile = () => {
  const navigate = useNavigate();
  const { user, profile, signOut, refreshProfile } = useAuth();
  const { businessId, isBusiness } = useActiveScope();
  const [accOwner, setAccOwner] = useState<AccountOwner>("pessoa_a");
  const [cardOwner, setCardOwner] = useState<AccountOwner>("pessoa_a");
  const qc = useQueryClient();
  const { data: accounts = [] } = useAccounts();
  const { data: cards = [] } = useCreditCards();

  const { data: educator } = useQuery({
    queryKey: ["educator", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase.from("educators").select("*").eq("user_id", user.id).maybeSingle();
      return data;
    },
  });

  const [pa, setPa] = useState("");
  const [pb, setPb] = useState("");
  const [fullName, setFullName] = useState("");
  const [accType, setAccType] = useState<"individual" | "casal" | "empresa">("individual");

  useEffect(() => {
    if (profile) {
      setPa(profile.person_a_name || "Pessoa A");
      setPb(profile.person_b_name || "Pessoa B");
      setFullName(profile.full_name || "");
      setAccType(profile.account_type || "individual");
    }
  }, [profile]);

  useEffect(() => {
    // Abrir diálogo de senha se vier de um link de recuperação
    if (window.location.hash && window.location.hash.includes("type=recovery")) {
      setPassOpen(true);
      // Limpar o hash para não reabrir se atualizar a página
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const saveProfileSettings = async () => {
    if (!user) return;
    if (accType === "casal" && (!pa.trim() || !pb.trim())) {
      toast.error("Por favor, preencha os nomes de ambos no modo casal");
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ 
        person_a_name: pa, 
        person_b_name: pb,
        full_name: fullName,
        account_type: accType
      })
      .eq("id", user.id);
    if (error) toast.error(error.message);
    else {
      toast.success("Configurações salvas!");
      await refreshProfile();
      qc.invalidateQueries({ queryKey: ["profile", user.id] });
    }
  };

  // Conta dialog
  const [accOpen, setAccOpen] = useState(false);
  const [accName, setAccName] = useState("");
  const [accKind, setAccKind] = useState<"bank" | "wallet" | "cash">("bank");
  const [accBal, setAccBal] = useState("");
  const [accBusy, setAccBusy] = useState(false);

  const addAccount = async () => {
    if (accBusy) return;
    if (!user) return toast.error("Sua sessão expirou. Entre novamente.");
    if (!profile?.household_id) return toast.error("Não foi possível carregar seu grupo familiar. Recarregue a página.");
    if (!accName.trim()) return toast.error("Informe o nome da conta.");

    const initialBalance = Number(accBal.replace(",", ".") || 0);
    if (!Number.isFinite(initialBalance)) return toast.error("Informe um saldo inicial válido.");

    setAccBusy(true);
    try {
      const { error } = await supabase.from("bank_accounts").insert({
        user_id: user.id,
        household_id: profile.household_id,
        business_id: businessId,
        owner_type: isBusiness ? "business" : accOwner,
        holder_user_id: !isBusiness && accOwner === "pessoa_a" ? user.id : null,
        name: accName.trim(),
        kind: accKind,
        initial_balance: initialBalance,
        current_balance: initialBalance,
      });
      if (error) throw error;
      toast.success("Conta criada");
      await qc.invalidateQueries({ queryKey: ["accounts"] });
      setAccOpen(false);
      setAccName("");
      setAccBal("");
    } catch (error: any) {
      toast.error(error.message || "Não foi possível criar a conta.");
    } finally {
      setAccBusy(false);
    }
  };

  // Cartão dialog
  const [cardOpen, setCardOpen] = useState(false);
  const [cardName, setCardName] = useState("");
  const [cardLimit, setCardLimit] = useState("");
  const [closing, setClosing] = useState("1");
  const [due, setDue] = useState("10");
  const [cardBusy, setCardBusy] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get("new") !== "card") return;
    setCardOpen(true);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const addCard = async () => {
    if (cardBusy) return;
    if (!user) return toast.error("Sua sessão expirou. Entre novamente.");
    if (!profile?.household_id) return toast.error("Não foi possível carregar seu grupo familiar. Recarregue a página.");
    if (!cardName.trim()) return toast.error("Informe o nome do cartão.");

    const limitAmount = Number(cardLimit.replace(",", ".") || 0);
    const closingDay = Number(closing);
    const dueDay = Number(due);
    if (!Number.isFinite(limitAmount) || limitAmount < 0) return toast.error("Informe um limite válido.");
    if (!Number.isInteger(closingDay) || closingDay < 1 || closingDay > 31) return toast.error("O fechamento deve ser entre os dias 1 e 31.");
    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) return toast.error("O vencimento deve ser entre os dias 1 e 31.");

    setCardBusy(true);
    try {
      const { error } = await supabase.from("credit_cards").insert({
        user_id: user.id,
        household_id: profile.household_id,
        business_id: businessId,
        owner_type: isBusiness ? "business" : cardOwner,
        holder_user_id: !isBusiness && cardOwner === "pessoa_a" ? user.id : null,
        name: cardName.trim(),
        limit_amount: limitAmount,
        closing_day: closingDay,
        due_day: dueDay,
      });
      if (error) throw error;
      toast.success("Cartão criado");
      await qc.invalidateQueries({ queryKey: ["credit_cards"] });
      setCardOpen(false);
      setCardName("");
      setCardLimit("");
    } catch (error: any) {
      toast.error(error.message || "Não foi possível criar o cartão.");
    } finally {
      setCardBusy(false);
    }
  };

  // Educador dialog
  const [eduOpen, setEduOpen] = useState(false);
  const [eduName, setEduName] = useState("");
  const [eduEmail, setEduEmail] = useState("");

  const saveEducator = async () => {
    if (!user || !eduName) return;
    if (educator) {
      await supabase.from("educators").update({ name: eduName, email: eduEmail }).eq("id", educator.id);
    } else {
      await supabase.from("educators").insert({ user_id: user.id, name: eduName, email: eduEmail });
    }
    toast.success("Educador salvo");
    qc.invalidateQueries({ queryKey: ["educator"] });
    setEduOpen(false);
  };

  const [passOpen, setPassOpen] = useState(false);
  const [newPass, setNewPass] = useState("");
  const [passBusy, setPassBusy] = useState(false);

  const changePassword = async () => {
    if (newPass.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres");
      return;
    }
    setPassBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPass });
    setPassBusy(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Senha alterada com sucesso!");
      setPassOpen(false);
      setNewPass("");
    }
  };

  const removeAccount = async (id: string) => {
    await supabase.from("bank_accounts").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["accounts"] });
  };
  const removeCard = async (id: string) => {
    await supabase.from("credit_cards").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["credit_cards"] });
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Perfil</h1>

      <Card className="p-5 border-0 shadow-soft space-y-4">
        <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Dados Pessoais</p>
        <div className="grid gap-4">
          <div className="space-y-2">
            <Label>Nome Completo</Label>
            <Input 
              value={fullName} 
              onChange={(e) => setFullName(e.target.value)} 
              placeholder="Seu nome"
            />
          </div>
          <div className="space-y-2">
            <Label>E-mail</Label>
            <Input value={user?.email} disabled className="bg-muted" />
          </div>
        </div>
      </Card>


      <Card className="p-5 border-0 shadow-soft space-y-4">
        <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Tipo de Conta</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Button 
            variant={accType === "individual" ? "default" : "outline"} 
            onClick={() => setAccType("individual")}
          >
            Individual
          </Button>
          <Button 
            variant={accType === "casal" ? "default" : "outline"} 
            onClick={() => setAccType("casal")}
          >
            Casal
          </Button>
          <Button
            variant={accType === "empresa" ? "default" : "outline"}
            onClick={() => setAccType("empresa")}
          >
            Empresa
          </Button>
        </div>

        {accType === "casal" && (
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <Label>Nome da Pessoa A</Label>
              <Input value={pa} onChange={(e) => setPa(e.target.value)} maxLength={30} />
            </div>
            <div>
              <Label>Nome da Pessoa B</Label>
              <Input value={pb} onChange={(e) => setPb(e.target.value)} maxLength={30} />
            </div>
          </div>
        )}
        <Button onClick={saveProfileSettings} variant="secondary" className="w-full">Salvar Configurações</Button>
      </Card>

      {/* Contas */}
      <Card className="p-5 border-0 shadow-soft space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Contas e carteiras</p>
          <Button size="sm" variant="ghost" onClick={() => setAccOpen(true)}>
            <Plus className="w-4 h-4 mr-1" /> Adicionar
          </Button>
        </div>
        {accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma conta cadastrada.</p>
        ) : (
          accounts.map((a) => (
            <div key={a.id} className="flex items-center gap-3 py-2">
              <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-accent-foreground">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-sm">{a.name}</p><OwnerBadge owner={a.owner_type} />
                <p className="text-xs text-muted-foreground capitalize">{a.kind}</p>
              </div>
              <span className="text-sm font-semibold">{formatCurrency(a.current_balance ?? a.initial_balance)}</span>
              <button onClick={() => removeAccount(a.id)} className="p-1 text-muted-foreground hover:text-expense">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </Card>

      {/* Cartões */}
      <Card className="p-5 border-0 shadow-soft space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Cartões de crédito</p>
          <Button size="sm" variant="ghost" onClick={() => setCardOpen(true)}>
            <Plus className="w-4 h-4 mr-1" /> Adicionar
          </Button>
        </div>
        {cards.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum cartão cadastrado.</p>
        ) : (
          cards.map((c) => (
            <div key={c.id} className="flex items-center gap-3 py-2">
              <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-accent-foreground">
                <CreditCard className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-sm">{c.name}</p><OwnerBadge owner={c.owner_type} />
                <p className="text-xs text-muted-foreground">Fecha dia {c.closing_day} • Vence dia {c.due_day}</p>
              </div>
              <span className="text-sm font-semibold">{formatCurrency(c.limit_amount)}</span>
              <button onClick={() => removeCard(c.id)} className="p-1 text-muted-foreground hover:text-expense">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </Card>

      <Card className="p-5 border-0 shadow-soft">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center">
              <Key className="w-5 h-5 text-accent-foreground" />
            </div>
            <div>
              <p className="font-medium">Segurança</p>
              <p className="text-xs text-muted-foreground">Proteja sua conta</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => setPassOpen(true)}>
            Alterar senha
          </Button>
        </div>
      </Card>

      <Card className="p-5 border-0 shadow-soft">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center">
              <Repeat className="w-5 h-5 text-accent-foreground" />
            </div>
            <div>
              <p className="font-medium">Recorrências</p>
              <p className="text-xs text-muted-foreground">Gerencie seus lançamentos repetidos</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => navigate("/recorrencias")}>
            Gerenciar
          </Button>
        </div>
      </Card>

      {/* Educador */}
      <Card className="p-5 border-0 shadow-soft">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Educador financeiro</p>
          <Button size="sm" variant="ghost" onClick={() => { setEduName(educator?.name || ""); setEduEmail(educator?.email || ""); setEduOpen(true); }}>
            {educator ? "Editar" : "Vincular"}
          </Button>
        </div>
        {educator ? (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-accent-foreground" />
            </div>
            <div>
              <p className="font-medium">{educator.name}</p>
              <p className="text-xs text-muted-foreground">{educator.email}</p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Vincule-se a um educador para receber orientações.</p>
        )}
      </Card>

      <Button variant="outline" onClick={signOut} className="w-full">
        <LogOut className="w-4 h-4 mr-2" /> Sair
      </Button>

      {/* Dialogs */}
      <Dialog open={accOpen} onOpenChange={setAccOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Nova conta</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <OwnerSelect value={accOwner} onChange={setAccOwner} />
            <div><Label>Nome</Label><Input value={accName} onChange={(e) => setAccName(e.target.value)} /></div>
            <div>
              <Label>Tipo</Label>
              <select value={accKind} onChange={(e) => setAccKind(e.target.value as any)} className="w-full h-10 rounded-lg border border-input bg-background px-3">
                <option value="bank">Banco</option>
                <option value="wallet">Carteira</option>
                <option value="cash">Dinheiro</option>
              </select>
            </div>
            <div><Label>Saldo inicial</Label><Input value={accBal} onChange={(e) => setAccBal(e.target.value.replace(/[^\d.,]/g, ""))} /></div>
            <Button onClick={addAccount} className="w-full" disabled={accBusy}>
              {accBusy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salvar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={cardOpen} onOpenChange={setCardOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Novo cartão</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <OwnerSelect value={cardOwner} onChange={setCardOwner} />
            <div><Label>Nome</Label><Input value={cardName} onChange={(e) => setCardName(e.target.value)} /></div>
            <div><Label>Limite</Label><Input value={cardLimit} onChange={(e) => setCardLimit(e.target.value.replace(/[^\d.,]/g, ""))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Fecha dia</Label><Input type="number" min={1} max={31} value={closing} onChange={(e) => setClosing(e.target.value)} /></div>
              <div><Label>Vence dia</Label><Input type="number" min={1} max={31} value={due} onChange={(e) => setDue(e.target.value)} /></div>
            </div>
            <Button onClick={addCard} className="w-full" disabled={cardBusy}>
              {cardBusy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salvar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={eduOpen} onOpenChange={setEduOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Educador financeiro</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Nome</Label><Input value={eduName} onChange={(e) => setEduName(e.target.value)} /></div>
            <div><Label>Email</Label><Input type="email" value={eduEmail} onChange={(e) => setEduEmail(e.target.value)} /></div>
            <Button onClick={saveEducator} className="w-full">Salvar</Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={passOpen} onOpenChange={setPassOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Alterar senha</DialogTitle></DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label>Nova senha</Label>
              <Input 
                type="password" 
                value={newPass} 
                onChange={(e) => setNewPass(e.target.value)} 
                placeholder="Mínimo 6 caracteres"
              />
            </div>
            <Button onClick={changePassword} className="w-full" disabled={passBusy}>
              {passBusy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salvar nova senha
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Profile;
