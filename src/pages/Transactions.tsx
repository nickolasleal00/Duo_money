import { forecastStatus, summarize } from "@/lib/forecast";
import { useMemo, useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { useTransactions, useCategories, useAccounts, useCreditCards, Transaction } from "@/hooks/useFinanceData";
import { formatCurrency, paymentLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { 
  ArrowDownCircle, 
  ArrowUpCircle, 
  ChevronLeft, 
  ChevronRight, 
  Trash2, 
  Zap, 
  Search, 
  Filter, 
  Plus,
  Calendar,
  TrendingUp,
  TrendingDown,
  User,
  MoreVertical,
  ArrowRight,
  Edit2,
  ArrowUpDown
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { 
  AlertDialog, 
  AlertDialogAction, 
  AlertDialogCancel, 
  AlertDialogContent, 
  AlertDialogDescription, 
  AlertDialogFooter, 
  AlertDialogHeader, 
  AlertDialogTitle 
} from "@/components/ui/alert-dialog";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TransactionDialog } from "@/components/TransactionDialog";
import { useTags, useTrips } from "@/hooks/useTagsAndTrips";
import { Plane, Tag as TagIcon, XCircle, Sparkles } from "lucide-react";
import { InvoiceScanner } from "@/components/InvoiceScanner";
import * as LucideIcons from "lucide-react";


const CategoryIcon = ({ name, type, className }: { name?: string; type: "income" | "expense"; className?: string }) => {
  const Icon = (LucideIcons as any)[name || ""] || (type === "income" ? ArrowUpCircle : ArrowDownCircle);
  return <Icon className={className} />;
};

const Transactions = () => {
  const { getPersonLabel, profile } = useAuth();
  const [refDate, setRefDate] = useState(new Date());
  const month = refDate.getMonth();
  const year = refDate.getFullYear();
  const { data: tx = [], isLoading } = useTransactions();
  const { data: cats = [] } = useCategories();
  const { data: accounts = [] } = useAccounts();
  const { data: cards = [] } = useCreditCards();
  const { data: tags = [] } = useTags();
  const { data: trips = [] } = useTrips();
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [filterPerson, setFilterPerson] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterTag, setFilterTag] = useState<string>("all");
  const [filterTrip, setFilterTrip] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "done" | "forecast">("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [sortBy, setSortBy] = useState<"date-desc" | "date-asc" | "amount-desc" | "amount-asc">("date-desc");
  
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteMode, setDeleteMode] = useState<"single" | "all" | "future">("single");

  // Filter and compute month transactions
  const monthTx = useMemo(
    () =>
      tx.filter((t) => {
        const d = new Date(t.date + "T00:00:00");
        const matchesMonth = d.getMonth() === month && d.getFullYear() === year;
        
        if (!matchesMonth) return false;

        const matchesSearch = !search || 
          (t.description?.toLowerCase().includes(search.toLowerCase())) ||
          (cats.find(c => c.id === t.category_id)?.name.toLowerCase().includes(search.toLowerCase()));
        
        const matchesPerson = filterPerson === "all" || t.owner_type === filterPerson;
        const matchesType = filterType === "all" || t.type === filterType;
        const matchesTag = filterTag === "all" || (t.tags && t.tags.includes(filterTag));
        const matchesTrip = filterTrip === "all" || t.trip_id === filterTrip;

        const fs = forecastStatus(t);
        const matchesStatus = filterStatus === "all" || (filterStatus === "done" ? fs === "efetivado" : fs !== "efetivado");
        return matchesSearch && matchesPerson && matchesType && matchesTag && matchesTrip && matchesStatus;
      }),
    [tx, month, year, search, filterPerson, filterType, filterTag, filterTrip, filterStatus, cats]
  );

  const summary = useMemo(() => summarize(monthTx as any), [monthTx]);

  const setPaid = async (t: any, paid: boolean) => {
    const { error } = await supabase.from("transactions").update({ status: paid ? "pago" : "pendente", paid_at: paid ? new Date().toISOString() : null } as any).eq("id", t.id);
    if (error) return toast.error(error.message);
    toast.success(paid ? (t.type === "income" ? "Recebimento confirmado!" : "Pagamento confirmado!") : "Voltou para previsão");
    qc.invalidateQueries();
  };


  const grouped = useMemo((): [string, Transaction[]][] => {
    const sorted = [...monthTx].sort((a, b) => {
      if (sortBy === "date-desc") return b.date.localeCompare(a.date);
      if (sortBy === "date-asc") return a.date.localeCompare(b.date);
      if (sortBy === "amount-desc") return b.amount - a.amount;
      if (sortBy === "amount-asc") return a.amount - b.amount;
      return 0;
    });

    if (sortBy.startsWith("amount")) {
      return [["Resultados Ordenados", sorted]];
    }

    const map = new Map<string, Transaction[]>();
    sorted.forEach((t) => {
      const k = t.date;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(t);
    });
    return Array.from(map.entries());
  }, [monthTx, sortBy]);

  const formatRelativeDate = (dateStr: string) => {
    const d = new Date(dateStr + "T00:00:00");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const dTime = d.getTime();
    if (dTime === today.getTime()) return "Hoje";
    if (dTime === yesterday.getTime()) return "Ontem";

    return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long" }).format(d);
  };

  const getAccountLabel = (t: Transaction) => {
    if (t.payment_method === "credit_card" && t.credit_card_id) {
      return cards.find((c) => c.id === t.credit_card_id)?.name || "Cartão";
    }
    if (t.bank_account_id) {
      return accounts.find((a) => a.id === t.bank_account_id)?.name || "Conta";
    }
    return paymentLabel[t.payment_method] || "Outro";
  };

  const handleDelete = async () => {
    if (!selectedTx) return;

    try {
      let query = supabase.from("transactions").delete();
      
      if (deleteMode === "single") {
        query = query.eq("id", selectedTx.id);
      } else if (deleteMode === "all") {
        if (selectedTx.recurring_id) {
          query = query.eq("recurring_id", selectedTx.recurring_id);
          await supabase.from("recurring_transactions").update({ active: false }).eq("id", selectedTx.recurring_id);
        } else if (selectedTx.installment_group) {
          query = query.eq("installment_group", selectedTx.installment_group);
        }
      } else if (deleteMode === "future") {
        query = query.gte("date", selectedTx.date);
        if (selectedTx.recurring_id) query = query.eq("recurring_id", selectedTx.recurring_id);
        else if (selectedTx.installment_group) query = query.eq("installment_group", selectedTx.installment_group);
      }

      const { error } = await query;
      if (error) throw error;
      
      toast.success("Removido com sucesso");
      qc.invalidateQueries({ queryKey: ["transactions"] });
      setShowDeleteModal(false);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const anticipate = async (t: any) => {
    if (!t.installment_group) return;
    const confirm = window.confirm("Deseja antecipar todas as parcelas futuras para hoje?");
    if (!confirm) return;

    try {
      const today = new Date().toISOString().slice(0, 10);
      const { error } = await supabase
        .from("transactions")
        .update({ date: today })
        .eq("installment_group", t.installment_group)
        .gte("date", t.date);
      
      if (error) throw error;
      toast.success("Parcelas antecipadas!");
      qc.invalidateQueries({ queryKey: ["transactions"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(refDate);

  const peopleOptions = profile?.account_type === "casal" 
    ? [
        { id: "all", label: "Todos" },
        { id: "pessoa_a", label: profile.person_a_name || "Pessoa A" },
        { id: "pessoa_b", label: profile.person_b_name || "Pessoa B" },
        { id: "casal", label: "Casal" },
      ]
    : [{ id: "all", label: "Todos" }, { id: "casal", label: "Eu" }];

  return (
    <div className="space-y-6 pb-24 lg:pb-8">
      {/* Header Contexto */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Transações</h1>
          <div className="flex gap-2">
            <div className="hidden sm:block">
              <InvoiceScanner />
            </div>
            <Button 
              onClick={() => {
                setIsEditMode(false);
                setSelectedTx(null);
                setIsDialogOpen(true);
              }}
              className="flex gap-2 shadow-lg shadow-primary/20"
            >
              <Plus className="w-4 h-4" /> 
              <span className="hidden sm:inline">Novo Registro</span>
            </Button>
          </div>
        </div>
        
        <div className="sm:hidden">
          <InvoiceScanner />
        </div>


        {/* Mes Selector & Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="p-4 border-0 shadow-soft flex items-center justify-between md:col-span-1">
            <button 
              onClick={() => setRefDate(new Date(year, month - 1, 1))} 
              className="p-2 rounded-full hover:bg-muted transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="text-center">
              <span className="text-xs text-muted-foreground uppercase font-semibold block tracking-wider">Mês</span>
              <span className="font-bold capitalize block">{monthLabel}</span>
            </div>
            <button 
              onClick={() => setRefDate(new Date(year, month + 1, 1))} 
              className="p-2 rounded-full hover:bg-muted transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </Card>

          <div className="md:col-span-3 grid grid-cols-3 gap-2 sm:gap-4">
            <Card className="p-4 border-0 shadow-soft bg-income-soft/30 border-l-4 border-income">
              <span className="text-[10px] sm:text-xs text-muted-foreground uppercase font-semibold block mb-1">Receitas</span>
              <span className="text-sm sm:text-lg font-bold text-income">{formatCurrency(summary.income)}</span>
              {summary.incomeForecast > 0 && <span className="block text-[10px] sm:text-xs text-muted-foreground mt-1">Previsto: +{formatCurrency(summary.incomeForecast)}</span>}
            </Card>
            <Card className="p-4 border-0 shadow-soft bg-expense-soft/30 border-l-4 border-expense">
              <span className="text-[10px] sm:text-xs text-muted-foreground uppercase font-semibold block mb-1">Despesas</span>
              <span className="text-sm sm:text-lg font-bold text-expense">{formatCurrency(summary.expense)}</span>
              {summary.expenseForecast > 0 && <span className="block text-[10px] sm:text-xs text-muted-foreground mt-1">A pagar: -{formatCurrency(summary.expenseForecast)}</span>}
            </Card>
            <Card className="p-4 border-0 shadow-soft bg-primary/5 border-l-4 border-primary">
              <span className="text-[10px] sm:text-xs text-muted-foreground uppercase font-semibold block mb-1">Saldo</span>
              <span className={cn("text-sm sm:text-lg font-bold", (summary.income - summary.expense) >= 0 ? "text-primary" : "text-expense")}>
                {formatCurrency(summary.income - summary.expense)}
              </span>
              <span className="block text-[10px] sm:text-xs text-muted-foreground mt-1">Projetado: {formatCurrency(summary.income + summary.incomeForecast - summary.expense - summary.expenseForecast)}</span>
            </Card>
          </div>
        </div>
      </div>

      {/* Filtros e Busca */}
      <Card className="p-4 border-0 shadow-soft space-y-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar por descrição ou categoria..." 
              className="pl-9 bg-muted/50 border-0 focus-visible:ring-1 focus-visible:ring-primary h-11"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
              <SelectTrigger className="w-[180px] h-11 bg-muted/50 border-0 focus:ring-1 focus:ring-primary rounded-xl shrink-0 font-semibold text-xs">
                <ArrowUpDown className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Ordenar por" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date-desc">Data (Mais recente)</SelectItem>
                <SelectItem value="date-asc">Data (Mais antiga)</SelectItem>
                <SelectItem value="amount-desc">Valor (Maior)</SelectItem>
                <SelectItem value="amount-asc">Valor (Menor)</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex bg-muted p-1 rounded-xl shrink-0">
              {peopleOptions.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setFilterPerson(opt.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap",
                    filterPerson === opt.id ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex bg-muted p-1 rounded-xl shrink-0">
              {([["all","Todos"],["done","Efetivados"],["forecast","Previsões"]] as const).map(([k,l]) => (
                <button key={k} onClick={() => setFilterStatus(k)} className={cn("px-3 py-1.5 rounded-lg text-xs font-semibold transition-all", filterStatus === k ? "bg-background shadow-sm text-foreground" : "text-muted-foreground")}>{l}</button>
              ))}
            </div>
            <div className="flex bg-muted p-1 rounded-xl shrink-0">
              <button
                onClick={() => setFilterType("all")}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                  filterType === "all" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
                )}
              >
                Todos
              </button>
              <button
                onClick={() => setFilterType("income")}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                  filterType === "income" ? "bg-background shadow-sm text-income" : "text-muted-foreground"
                )}
              >
                Receitas
              </button>
              <button
                onClick={() => setFilterType("expense")}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                  filterType === "expense" ? "bg-background shadow-sm text-expense" : "text-muted-foreground"
                )}
              >
                Despesas
              </button>
            </div>
            
            {/* Tag and Trip Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <Select value={filterTag} onValueChange={setFilterTag}>
                <SelectTrigger className="w-[140px] h-9 bg-muted/30 border-0 text-xs font-semibold rounded-xl">
                  <TagIcon className="w-3.5 h-3.5 mr-2" />
                  <SelectValue placeholder="Tag" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas Tags</SelectItem>
                  {tags.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterTrip} onValueChange={setFilterTrip}>
                <SelectTrigger className="w-[140px] h-9 bg-muted/30 border-0 text-xs font-semibold rounded-xl">
                  <Plane className="w-3.5 h-3.5 mr-2" />
                  <SelectValue placeholder="Viagem" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas Viagens</SelectItem>
                  {trips.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {(filterTag !== "all" || filterTrip !== "all") && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => { setFilterTag("all"); setFilterTrip("all"); }}
                  className="h-9 px-2 text-xs text-muted-foreground"
                >
                  <XCircle className="w-3.5 h-3.5 mr-1" /> Limpar
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Lista de Transações */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <LucideIcons.Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-muted-foreground font-medium">Carregando transações...</p>
        </div>
      ) : grouped.length === 0 ? (
        <Card className="p-12 border-0 shadow-soft text-center flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
            <Calendar className="w-8 h-8" />
          </div>
          <div>
            <p className="text-lg font-bold">Nenhuma transação encontrada</p>
            <p className="text-sm text-muted-foreground">Ajuste os filtros ou adicione um novo registro.</p>
          </div>
          <Button onClick={() => setIsDialogOpen(true)} variant="outline" className="mt-2">
            Adicionar minha primeira transação
          </Button>
        </Card>
      ) : (
        <div className="space-y-6">
          {grouped.map(([date, items]) => {
            const daySubtotal = items.reduce((acc, curr) => {
              return curr.type === 'income' ? acc + curr.amount : acc - curr.amount;
            }, 0);

            return (
              <div key={date} className="space-y-3">
                <div className="flex items-center justify-between px-2">
                  <h3 className="text-sm font-bold text-foreground">
                    {date.includes("-") ? formatRelativeDate(date) : date}
                  </h3>
                  <span className={cn(
                    "text-xs font-semibold",
                    daySubtotal >= 0 ? "text-income" : "text-expense"
                  )}>
                    Subtotal: {formatCurrency(daySubtotal)}
                  </span>
                </div>
                
                <Card className="border-0 shadow-soft overflow-hidden divide-y divide-border/50">
                  {items.map((t) => {
                    const cat = cats.find((c) => c.id === t.category_id);
                    const isIncome = t.type === "income";
                    const fs = forecastStatus(t);
                    return (
                      <div
                        key={t.id}
                        className="group flex items-center gap-3 sm:gap-4 p-3 sm:p-4 hover:bg-muted/30 transition-all active:bg-muted/50"
                      >
                        <div
                          className={cn(
                            "w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 shadow-sm transition-transform group-hover:scale-105",
                            isIncome ? "bg-income-soft text-income" : "bg-expense-soft text-expense"
                          )}
                        >
                          <CategoryIcon name={cat?.icon} type={t.type} className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1 sm:gap-2">
                            <p className="font-bold text-sm sm:text-base text-foreground truncate">{t.description || cat?.name || "Transação"}</p>
                            {t.recurring_id && <LucideIcons.Repeat className="w-3 h-3 text-muted-foreground" />}
                            {fs === "previsao" && <Badge variant="outline" className="h-4 px-1.5 text-[9px] gap-0.5 bg-warning/10 text-warning border-warning/30"><LucideIcons.Clock className="w-2.5 h-2.5" />Previsão</Badge>}
                            {fs === "atrasado" && <Badge variant="outline" className="h-4 px-1.5 text-[9px] bg-destructive/10 text-destructive border-destructive/30">Atrasado</Badge>}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-1 sm:gap-x-2 gap-y-0.5 text-[10px] sm:text-xs text-muted-foreground mt-0.5">
                            {t.trip_id && (
                              <Badge variant="outline" className="h-4 px-1 text-[9px] bg-primary/5 text-primary border-primary/20 flex gap-0.5 items-center">
                                <Plane className="w-2.5 h-2.5" />
                                {trips.find(v => v.id === t.trip_id)?.name}
                              </Badge>
                            )}
                            {t.tags?.map(tagId => {
                              const tag = tags.find(tg => tg.id === tagId);
                              if (!tag) return null;
                              return (
                                <span 
                                  key={tagId} 
                                  className="flex items-center gap-0.5 font-semibold"
                                  style={{ color: tag.color }}
                                >
                                  #{tag.name}
                                </span>
                              );
                            })}
                            <span className="flex items-center gap-1">
                              <User className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> {getPersonLabel(t.owner_type)}
                            </span>
                            <span className="hidden sm:inline">•</span>
                            <span className="truncate">{getAccountLabel(t)}</span>
                            {t.installment_number && (
                              <>
                                <span className="hidden sm:inline">•</span>
                                <Badge variant="secondary" className="px-1.5 py-0 text-[9px] sm:text-[10px] h-4 leading-none">
                                  {t.installment_number}/{t.installments}
                                </Badge>
                              </>
                            )}
                          </div>
                        </div>

                        <div className={cn("text-right shrink-0", fs !== "efetivado" && "opacity-60")}>
                          <p className={cn("text-sm sm:text-base font-bold tracking-tight", isIncome ? "text-income" : "text-foreground")}>
                            {isIncome ? "+" : "-"}{formatCurrency(t.amount)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          {fs !== "efetivado" && (
                            <button onClick={() => setPaid(t, true)} title={isIncome ? "Confirmar recebimento" : "Confirmar pagamento"} aria-label={isIncome ? "Confirmar recebimento" : "Confirmar pagamento"} className="p-2 rounded-full text-primary hover:bg-primary/10 transition-smooth">
                              <LucideIcons.CheckCircle2 className="w-5 h-5" />
                            </button>
                          )}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button className="p-2 text-muted-foreground hover:text-foreground transition-smooth hover:bg-muted rounded-full">
                                <MoreVertical className="w-4 h-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40">
                              <DropdownMenuItem 
                                onClick={() => {
                                  setSelectedTx(t);
                                  setIsEditMode(true);
                                  setIsDialogOpen(true);
                                }}
                                className="gap-2"
                              >
                                <Edit2 className="w-4 h-4" /> Editar
                              </DropdownMenuItem>
                              {fs === "efetivado" && !t.credit_card_id && (
                                <DropdownMenuItem onClick={() => setPaid(t, false)} className="gap-2">
                                  <LucideIcons.Undo2 className="w-4 h-4" /> Voltar para previsão
                                </DropdownMenuItem>
                              )}
                              {t.installment_group && t.installment_number < t.installments && (
                                <DropdownMenuItem 
                                  onClick={() => anticipate(t)}
                                  className="gap-2"
                                >
                                  <Zap className="w-4 h-4 text-primary" /> Antecipar
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem 
                                onClick={() => {
                                  setSelectedTx(t);
                                  setShowDeleteModal(true);
                                }}
                                className="gap-2 text-destructive focus:text-destructive"
                              >
                                <Trash2 className="w-4 h-4" /> Excluir
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    );
                  })}
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {/* FAB Button para Mobile */}
      <Button 
        onClick={() => {
          setIsEditMode(false);
          setSelectedTx(null);
          setIsDialogOpen(true);
        }}
        className="fixed bottom-6 right-6 w-14 h-14 rounded-full shadow-2xl shadow-primary/40 sm:hidden z-50 p-0"
      >
        <Plus className="w-7 h-7" />
      </Button>

      <TransactionDialog 
        open={isDialogOpen} 
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setSelectedTx(null);
            setIsEditMode(false);
          }
        }} 
        editTx={isEditMode ? selectedTx : null}
        initialType={filterType !== "all" ? (filterType as "expense" | "income") : "expense"}
        initialPerson={filterPerson}
      />

      <AlertDialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Como deseja remover?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta transação faz parte de uma {selectedTx?.recurring_id ? "recorrência" : "compra parcelada"}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          
          <div className="grid gap-2 py-4">
            <button
              onClick={() => setDeleteMode("single")}
              className={cn(
                "flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all",
                deleteMode === "single" ? "border-primary bg-primary/5" : "border-transparent bg-muted"
              )}
            >
              <div className="flex-1">
                <p className="font-bold text-sm">Apenas esta</p>
                <p className="text-xs text-muted-foreground">Remove somente o lançamento selecionado.</p>
              </div>
              {deleteMode === "single" && <ArrowRight className="w-4 h-4 text-primary" />}
            </button>
            <button
              onClick={() => setDeleteMode("all")}
              className={cn(
                "flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all",
                deleteMode === "all" ? "border-primary bg-primary/5" : "border-transparent bg-muted"
              )}
            >
              <div className="flex-1">
                <p className="font-bold text-sm">Toda a série</p>
                <p className="text-xs text-muted-foreground">Remove todos os lançamentos vinculados.</p>
              </div>
              {deleteMode === "all" && <ArrowRight className="w-4 h-4 text-primary" />}
            </button>
            {selectedTx?.recurring_id && (
              <button
                onClick={() => setDeleteMode("future")}
                className={cn(
                  "flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all",
                  deleteMode === "future" ? "border-primary bg-primary/5" : "border-transparent bg-muted"
                )}
              >
                <div className="flex-1">
                  <p className="font-bold text-sm">Esta e próximas</p>
                  <p className="text-xs text-muted-foreground">Remove o lançamento atual e todos os futuros.</p>
                </div>
                {deleteMode === "future" && <ArrowRight className="w-4 h-4 text-primary" />}
              </button>
            )}
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-expense hover:bg-expense/90 rounded-xl">
              Confirmar exclusão
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Transactions;