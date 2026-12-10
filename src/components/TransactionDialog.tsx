import { initialStatus, todayISO } from "@/lib/forecast";
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAccounts, useCategories, useCreditCards } from "@/hooks/useFinanceData";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Loader2, CalendarDays, CreditCard as CardIcon, Repeat, Sparkles, X, Tag as TagIcon, Plane } from "lucide-react";
import { paymentLabel } from "@/lib/format";
import { ReceiptScanner, type ExtractedReceipt } from "./ReceiptScanner";
import { RECEIPTS_BUCKET, RECEIPT_SIGNED_URL_SECONDS, receiptPathFromValue } from "@/lib/receipts";
import { useTags, useTrips } from "@/hooks/useTagsAndTrips";
import { transactionOwner } from "@/lib/finance-isolation";
import { useActiveScope } from "@/hooks/useActiveScope";
import { OwnerBadge } from "@/components/AccountOwnership";
import { calculateInvoiceCompetence } from "@/lib/card-utils";

type Props = { 
  open: boolean; 
  onOpenChange: (o: boolean) => void;
  editTx?: any;
  initialType?: "expense" | "income";
  initialPerson?: string;
  initialDate?: Date;
  initialIsRecurring?: boolean;
};

export const TransactionDialog = ({ 
  open, 
  onOpenChange, 
  editTx, 
  initialType, 
  initialPerson, 
  initialDate,
  initialIsRecurring = false
}: Props) => {
  const { businessId } = useActiveScope();
  const { user, scope } = useAuth();
  const qc = useQueryClient();
  const { data: categories = [] } = useCategories();
  const { data: accounts = [] } = useAccounts();
  const { data: cards = [] } = useCreditCards();
  const { data: tags = [] } = useTags();
  const { data: trips = [] } = useTrips();

  const [type, setType] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [payment, setPayment] = useState<"cash" | "pix" | "credit_card" | "debit_card" | "transfer">("pix");
  const [accountId, setAccountId] = useState<string>("");
  const [cardId, setCardId] = useState<string>("");
  const [isInstallments, setIsInstallments] = useState(false);
  const [installments, setInstallments] = useState(1);
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState<"weekly" | "monthly" | "yearly">("monthly");
  const [description, setDescription] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);
  const [showNewCat, setShowNewCat] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [confidence, setConfidence] = useState<number | null>(null);
  // Caminho no bucket privado (salvo em transactions.receipt_url) e link temporário para exibir.
  const [receiptPath, setReceiptPath] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptUnavailable, setReceiptUnavailable] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tripId, setTripId] = useState<string>("");
  const [isTrip, setIsTrip] = useState(false);

  const handleExtractedData = (data: ExtractedReceipt) => {
    setAmount(data.amount.toString().replace(".", ","));
    setDate(data.date);
    setDescription(data.description);
    setCategoryId(data.category_id);
    setConfidence(data.confidence);
    setReceiptPath(data.receipt_path || null);
    setReceiptPreview(data.receipt_path ? data.receipt_preview || null : null);
    setReceiptUnavailable(false);
    setType("expense");
    
    if (data.confidence < 0.7) {
      toast.info("A IA extraiu os dados, mas recomenda-se uma revisão cuidadosa.");
    }
  };

  // O bucket é privado: gera um link temporário para mostrar comprovantes já salvos.
  useEffect(() => {
    if (!open || !receiptPath || receiptPreview) return;
    let active = true;
    supabase.storage
      .from(RECEIPTS_BUCKET)
      .createSignedUrl(receiptPath, RECEIPT_SIGNED_URL_SECONDS)
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data?.signedUrl) setReceiptUnavailable(true);
        else setReceiptPreview(data.signedUrl);
      });
    return () => { active = false; };
  }, [open, receiptPath, receiptPreview]);

  useEffect(() => {
    if (open) {
      if (editTx) {
        setType(editTx.type);
        setAmount(editTx.amount.toString().replace(".", ","));
        setDescription(editTx.description || "");
        setDate(editTx.date);
        setCategoryId(editTx.category_id || "");
        setPayment(editTx.payment_method || "pix");
        setAccountId(editTx.bank_account_id || "");
        setCardId(editTx.credit_card_id || "");
        setIsInstallments(editTx.installments > 1);
        setInstallments(editTx.installments || 1);
        setIsRecurring(!!editTx.recurring_id);
        setConfidence(null);
        setReceiptPath(receiptPathFromValue(editTx.receipt_url));
        setReceiptPreview(null);
        setReceiptUnavailable(false);
        setSelectedTags(editTx.tags || []);
        setTripId(editTx.trip_id || "");
        setIsTrip(!!editTx.trip_id);
      } else {
        setType(initialType || "expense");
        setAmount("");
        setDescription("");
        setInstallments(1);
        setIsInstallments(false);
        setIsRecurring(initialIsRecurring);
        setDate((initialDate || new Date()).toISOString().slice(0, 10));
        setConfidence(null);
        setReceiptPath(null);
        setReceiptPreview(null);
        setReceiptUnavailable(false);
        setSelectedTags([]);
        setTripId("");
        setIsTrip(false);
        if (initialType) setType(initialType);
      }
    }
  }, [open, editTx, initialType]);

  const filteredCats = categories.filter((c) => c.type === type);
  const createCategory = async () => {
    const name = newCatName.trim();
    if (!user || creatingCat) return;
    if (name.length < 2 || name.length > 40) return toast.error("O nome da categoria deve ter entre 2 e 40 caracteres.");
    if (filteredCats.some((c) => c.name.toLowerCase() === name.toLowerCase())) return toast.error("Essa categoria já existe.");
    setCreatingCat(true);
    try {
      const { data, error } = await supabase.from("categories")
        .insert({ user_id: user.id, business_id: businessId, name, type, icon: "Tag", color: type === "expense" ? "#ef4444" : "#22c55e" } as any)
        .select("id").single();
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["categories"] });
      setCategoryId(data.id);
      setNewCatName("");
      setShowNewCat(false);
      toast.success("Categoria criada.");
    } catch (e: any) {
      toast.error("Não foi possível criar a categoria. Tente novamente.");
    } finally {
      setCreatingCat(false);
    }
  };
  useEffect(() => {
    if (filteredCats.length && !filteredCats.find((c) => c.id === categoryId)) {
      setCategoryId(filteredCats[0].id);
    }
  }, [filteredCats, categoryId]);

  useEffect(() => {
    if (!accounts.some(a => a.id === accountId)) setAccountId(accounts[0]?.id ?? "");
  }, [accounts, accountId]);

  const selectedResource = payment === "credit_card" ? cards.find(c => c.id === cardId) : accounts.find(a => a.id === accountId);
  const submit = async () => {
    if (busy) return;
    if (!selectedResource) return toast.error("Selecione uma conta ou cartão deste perfil.");
    const value = parseFloat(amount.replace(",", "."));
    if (!value || value <= 0) {
      toast.error("Informe um valor válido");
      return;
    }
    if (!categoryId) {
      toast.error("Selecione uma categoria");
      return;
    }
    const isCard = payment === "credit_card";
    if (isCard && !cardId) {
      toast.error("Selecione um cartão");
      return;
    }
    if (!isCard && !accountId) {
      toast.error("Selecione uma conta");
      return;
    }
    if (!user) return;

    setBusy(true);
    try {
      const person = transactionOwner(selectedResource.owner_type);

      const transactionData: any = {
        business_id: businessId,
        type,
        amount: value,
        description: description || null,
        date,
        category_id: categoryId,
        bank_account_id: isCard ? null : accountId || null,
        credit_card_id: isCard ? cardId || null : null,
        payment_method: payment as any,
        owner_type: person as any,
        trip_id: isTrip && tripId ? tripId : null,
      };

      let currentTxId = editTx?.id;

      if (editTx) {
        const { error } = await supabase
          .from("transactions")
          .update(transactionData)
          .eq("id", editTx.id);
        
        if (error) throw error;
      } else if (isRecurring) {
        // Se for despesa recorrente, desativamos auto_confirm para exigir confirmação manual
        const autoConfirm = type === "income"; 

        const { data: rec, error: recError } = await supabase
          .from("recurring_transactions")
          .insert({
            user_id: user.id,
            business_id: businessId,
            type,
            amount: value,
            description: description || null,
            category_id: categoryId,
            bank_account_id: isCard ? null : accountId || null,
            credit_card_id: isCard ? cardId || null : null,
            payment_method: payment,
            frequency,
            start_date: date,
            owner_type: person,
            auto_confirm: autoConfirm,
          } as any)
          .select()
          .single();

        if (recError) throw recError;

        const rows = Array.from({ length: 12 }).map((_, i) => {
          const d = new Date(date + "T00:00:00");
          if (frequency === "weekly") d.setDate(d.getDate() + i * 7);
          else if (frequency === "monthly") d.setMonth(d.getMonth() + i);
          else if (frequency === "yearly") d.setFullYear(d.getFullYear() + i);

          const iso = d.toISOString().slice(0, 10);
          const status = autoConfirm && !(iso > todayISO()) ? "pago" : "pendente";

          return {
            user_id: user.id,
            business_id: businessId,
            type,
            amount: value,
            description: description || null,
            date: d.toISOString().slice(0, 10),
            category_id: categoryId,
            bank_account_id: isCard ? null : accountId || null,
            credit_card_id: isCard ? cardId || null : null,
            payment_method: payment as any,
            owner_type: person as any,
            recurring_id: rec.id,
            status: status,
          };
        });

        const { error } = await supabase.from("transactions").insert(rows as any);
        if (error) throw error;
      } else if (isCard && isInstallments && installments > 1) {
        // Handle Installments
        const group = crypto.randomUUID();
        const per = +(value / installments).toFixed(2);
        const selectedCard = cards.find((c) => c.id === cardId);
        const closingDay = selectedCard?.closing_day || 1;

        const baseDate = calculateInvoiceCompetence(date, closingDay);

        const rows = Array.from({ length: installments }).map((_, i) => {
          const d = new Date(baseDate);
          d.setMonth(d.getMonth() + i);

          return {
            user_id: user.id,
            business_id: businessId,
            type,
            amount: per,
            description: `${description ? description + " " : ""}(${i + 1}/${installments})`,
            date: d.toISOString().slice(0, 10),
            category_id: categoryId,
            bank_account_id: null,
            credit_card_id: cardId,
            payment_method: "credit_card" as any,
            owner_type: person as any,
            installments,
            installment_number: i + 1,
            installment_group: group,
            status: "pago", // Compras parceladas nascem como pagas (o débito é na fatura)
          };
        });
        const { error } = await supabase.from("transactions").insert(rows as any);
        if (error) throw error;
      } else {
        // Single transaction
        const { data: newTx, error } = await supabase.from("transactions").insert({
          user_id: user.id,
          business_id: businessId,
          ...transactionData,
          installments: 1,
          installment_number: 1,
          receipt_url: receiptPath,
          status: initialStatus(date, isCard),
          paid_at: initialStatus(date, isCard) === "pago" ? new Date().toISOString() : null,
        }).select().single();
        if (error) throw error;
        currentTxId = newTx.id;
      }

      // Sync tags
      if (currentTxId) {
        await supabase.from("transaction_tags").delete().eq("transaction_id", currentTxId);
        if (selectedTags.length > 0) {
          const tagRows = selectedTags.map(tagId => ({
            transaction_id: currentTxId,
            tag_id: tagId
          }));
          await supabase.from("transaction_tags").insert(tagRows);
        }
      }

      toast.success("Pronto. Registrado.");
      qc.invalidateQueries({ queryKey: ["transactions"] });
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editTx ? "Editar transação" : "Nova transação"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {!receiptPath ? (
            <ReceiptScanner onDataExtracted={handleExtractedData} />
          ) : (
            <div className="relative group">
              {receiptPreview ? (
                <a href={receiptPreview.startsWith("data:") ? undefined : receiptPreview} target="_blank" rel="noreferrer">
                  <img 
                    src={receiptPreview} 
                    alt="Nota Fiscal" 
                    className="w-full h-32 object-cover rounded-xl border border-primary/20" 
                  />
                </a>
              ) : (
                <div className="w-full h-32 rounded-xl border border-primary/20 bg-muted/40 flex items-center justify-center text-xs text-muted-foreground">
                  {receiptUnavailable ? "Comprovante indisponível" : <Loader2 className="w-4 h-4 animate-spin" />}
                </div>
              )}
              <button 
                type="button"
                aria-label="Remover comprovante"
                onClick={() => { setReceiptPath(null); setReceiptPreview(null); setReceiptUnavailable(false); }}
                className="absolute top-2 right-2 p-1.5 bg-background/80 backdrop-blur-sm rounded-full shadow-sm hover:bg-destructive hover:text-destructive-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-primary/90 text-[10px] text-primary-foreground rounded-full flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Digitalizado com IA
              </div>
            </div>
          )}

          {/* Type toggle */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setType("expense")}
              className={cn(
                "flex items-center justify-center gap-2 py-3 rounded-xl font-semibold transition-smooth border-2",
                type === "expense"
                  ? "bg-expense-soft border-expense text-expense"
                  : "border-border text-muted-foreground"
              )}
            >
              <TrendingDown className="w-4 h-4" /> Despesa
            </button>
            <button
              onClick={() => setType("income")}
              className={cn(
                "flex items-center justify-center gap-2 py-3 rounded-xl font-semibold transition-smooth border-2",
                type === "income"
                  ? "bg-income-soft border-income text-income"
                  : "border-border text-muted-foreground"
              )}
            >
              <TrendingUp className="w-4 h-4" /> Receita
            </button>
          </div>

          {/* Amount */}
          <div className="space-y-2">
            <Label className={cn(confidence !== null && confidence < 0.7 && "text-warning")}>Valor</Label>
            <Input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value.replace(/[^\d.,]/g, ""));
                setConfidence(null);
              }}
              placeholder="0,00"
              className={cn(
                "h-14 text-2xl font-bold text-center transition-all",
                confidence !== null && confidence < 0.7 && "border-warning focus-visible:ring-warning bg-warning-soft/30"
              )}
              autoFocus
            />
          </div>

          {/* Categoria */}
          <div className="space-y-2">
            <Label>Categoria</Label>
            <div className="flex flex-wrap gap-2">
              {filteredCats.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCategoryId(c.id)}
                  className={cn(
                    "px-3 py-2 rounded-full text-sm font-medium transition-smooth border",
                    categoryId === c.id
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-muted border-transparent text-foreground hover:bg-accent"
                  )}
                >
                  {c.name}
                </button>
              ))}
              {!showNewCat && (
                <button type="button" onClick={() => setShowNewCat(true)} className="px-3 py-2 rounded-full text-sm font-medium border border-dashed border-border text-muted-foreground hover:bg-accent transition-smooth">
                  + Nova
                </button>
              )}
            </div>
            {filteredCats.length === 0 && !showNewCat && (
              <p className="text-xs text-muted-foreground">Você ainda não tem categorias de {type === "expense" ? "despesa" : "receita"} neste perfil. Toque em "+ Nova" para criar.</p>
            )}
            {showNewCat && (
              <div className="flex gap-2">
                <Input autoFocus maxLength={40} placeholder="Nome da categoria" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); createCategory(); } }} />
                <Button type="button" onClick={createCategory} disabled={creatingCat}>{creatingCat ? <Loader2 className="w-4 h-4 animate-spin" /> : "Criar"}</Button>
                <Button type="button" variant="ghost" onClick={() => { setShowNewCat(false); setNewCatName(""); }}>Cancelar</Button>
              </div>
            )}
          </div>

          {/* Pagamento */}
          <div className="space-y-2">
            <Label>Forma de pagamento</Label>
            <div className="grid grid-cols-3 gap-2">
              {(["pix", "cash", "debit_card", "credit_card", "transfer"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPayment(p)}
                  className={cn(
                    "py-2 rounded-lg text-xs font-semibold transition-smooth border",
                    payment === p
                      ? "bg-accent border-primary text-accent-foreground"
                      : "border-border text-muted-foreground"
                  )}
                >
                  {paymentLabel[p]}
                </button>
              ))}
            </div>
          </div>

          {/* Tags Section */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <TagIcon className="w-4 h-4 text-primary" />
              <Label>Tags</Label>
            </div>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <button
                  key={tag.id}
                  onClick={() => {
                    setSelectedTags(prev => 
                      prev.includes(tag.id) 
                        ? prev.filter(id => id !== tag.id) 
                        : [...prev, tag.id]
                    );
                  }}
                  className={cn(
                    "px-2 py-1 rounded-full text-[10px] font-bold transition-all border",
                    selectedTags.includes(tag.id)
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-muted border-transparent text-muted-foreground hover:bg-accent"
                  )}
                  style={{ 
                    borderColor: selectedTags.includes(tag.id) ? undefined : tag.color,
                    color: selectedTags.includes(tag.id) ? undefined : tag.color 
                  }}
                >
                  {tag.name}
                </button>
              ))}
              <Button 
                variant="outline" 
                size="sm" 
                className="h-7 px-2 rounded-full text-[10px] border-dashed"
                onClick={async () => {
                  const name = prompt("Nome da nova tag:");
                  if (!name) return;
                  const { data, error } = await supabase.from("tags").insert({
                    user_id: user?.id,
                    name,
                    color: `#${Math.floor(Math.random()*16777215).toString(16).padStart(6, "0")}`
                  }).select().single();
                  if (error) toast.error("Erro ao criar tag");
                  else {
                    qc.invalidateQueries({ queryKey: ["tags"] });
                    setSelectedTags(prev => [...prev, data.id]);
                  }
                }}
              >
                + Nova
              </Button>
            </div>
          </div>

          {/* Viagem Section */}
          <div className="flex items-center justify-between p-3 bg-muted/50 rounded-xl border border-border">
            <div className="flex items-center gap-2">
              <Plane className="w-4 h-4 text-primary" />
              <div className="flex flex-col">
                <span className="text-sm font-semibold">Gasto de Viagem?</span>
                <span className="text-xs text-muted-foreground">Vincular a um evento</span>
              </div>
            </div>
            <Switch checked={isTrip} onCheckedChange={setIsTrip} />
          </div>

          {isTrip && (
            <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
              <Label>Selecione a Viagem</Label>
              <div className="flex gap-2">
                <select
                  value={tripId}
                  onChange={(e) => setTripId(e.target.value)}
                  className="flex-1 h-10 rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="">Selecione...</option>
                  {trips.map((trip) => (
                    <option key={trip.id} value={trip.id}>
                      {trip.name}
                    </option>
                  ))}
                </select>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={async () => {
                    const name = prompt("Nome da viagem (ex: Gramado 2026):");
                    if (!name) return;
                    const { data, error } = await supabase.from("trips").insert({
                      user_id: user?.id,
                      name,
                    }).select().single();
                    if (error) toast.error("Erro ao criar viagem");
                    else {
                      qc.invalidateQueries({ queryKey: ["trips"] });
                      setTripId(data.id);
                    }
                  }}
                >
                  +
                </Button>
              </div>
            </div>
          )}

          {/* Recorrência (Only for non-installments) */}
          {!isInstallments && (
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-xl border border-border">
              <div className="flex items-center gap-2">
                <Repeat className="w-4 h-4 text-primary" />
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">Repetir transação</span>
                  <span className="text-xs text-muted-foreground">Lançamento fixo/recorrente</span>
                </div>
              </div>
              <Switch checked={isRecurring} onCheckedChange={setIsRecurring} />
            </div>
          )}

          {isRecurring && !isInstallments && (
            <div className="grid grid-cols-3 gap-2 p-1 bg-muted rounded-lg">
              {(["weekly", "monthly", "yearly"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFrequency(f)}
                  className={cn(
                    "py-1.5 rounded-md text-xs font-medium transition-all",
                    frequency === f ? "bg-background shadow-sm" : "text-muted-foreground"
                  )}
                >
                  {f === "weekly" ? "Semanal" : f === "monthly" ? "Mensal" : "Anual"}
                </button>
              ))}
            </div>
          )}

          {payment === "credit_card" ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Cartão</Label>
                {cards.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Cadastre um cartão no Perfil.</p>
                ) : (
                  <select
                    value={cardId}
                    onChange={(e) => setCardId(e.target.value)}
                    className="w-full h-11 rounded-lg border border-input bg-background px-3"
                  >
                    <option value="">Selecione</option>
                    {cards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (Fecha dia {c.closing_day})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {!isRecurring && (
                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-xl border border-border">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-primary" />
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold">Esta compra foi parcelada?</span>
                    </div>
                  </div>
                  <Switch checked={isInstallments} onCheckedChange={setIsInstallments} />
                </div>
              )}

              {isInstallments && !isRecurring && (
                <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                  <Label>Número de parcelas</Label>
                  <Input
                    type="number"
                    min={2}
                    max={48}
                    value={installments}
                    onChange={(e) => setInstallments(Math.max(2, parseInt(e.target.value) || 2))}
                    className="h-11"
                  />
                  {amount && installments > 1 && (
                    <p className="text-xs text-muted-foreground">
                      {installments}x de R$ {(parseFloat(amount.replace(",", ".")) / installments).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Conta</Label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full h-11 rounded-lg border border-input bg-background px-3"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedResource && <OwnerBadge owner={selectedResource.owner_type} />}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label className={cn(confidence !== null && confidence < 0.7 && "text-warning")}>Data</Label>
              <Input 
                type="date" 
                value={date} 
                onChange={(e) => {
                  setDate(e.target.value);
                  setConfidence(null);
                }} 
                className={cn(
                  confidence !== null && confidence < 0.7 && "border-warning focus-visible:ring-warning bg-warning-soft/30"
                )}
              />
            </div>
            <div className="space-y-2">
              <Label className={cn(confidence !== null && confidence < 0.7 && "text-warning")}>Descrição</Label>
              <Input
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setConfidence(null);
                }}
                placeholder="Ex: Aluguel, Supermercado..."
                maxLength={120}
                className={cn(
                  confidence !== null && confidence < 0.7 && "border-warning focus-visible:ring-warning bg-warning-soft/30"
                )}
              />
            </div>
          </div>

          <Button onClick={submit} disabled={busy} className="w-full h-12 text-base font-semibold">
            {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {editTx ? "Salvar alterações" : type === "expense" ? "Adicionar gasto" : "Adicionar receita"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
