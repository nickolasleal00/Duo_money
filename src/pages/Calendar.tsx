import { useState, useMemo } from "react";
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addMonths, 
  subMonths,
  isToday,
  parseISO,
  isAfter,
  isBefore
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Plus, 
  Filter,
  ArrowUpCircle,
  ArrowDownCircle,
  CreditCard as CardIcon,
  Repeat,
  Search,
  Download,
  FileText,
  Table as TableIcon,
  Trash2,
  Edit2,
  AlertCircle,
  TrendingDown,
  TrendingUp,
  HelpCircle,
  Info,
  Lightbulb,
  X,
  CheckCircle2,
  Clock,
  Plane
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/format";
import { TransactionDialog } from "@/components/TransactionDialog";
import { exportToCSV, exportToPDF } from "@/lib/export";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveScope } from "@/hooks/useActiveScope";
import { useTrips } from "@/hooks/useTagsAndTrips";

const CalendarPage = () => {
  const { user, profile } = useAuth();
  const { businessId, ready } = useActiveScope();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [filterPerson, setFilterPerson] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddingTransaction, setIsAddingTransaction] = useState(false);
  const [isAddingRecurrence, setIsAddingRecurrence] = useState(false);
  const [editingRecurrence, setEditingRecurrence] = useState<any>(null);
  const [simulations, setSimulations] = useState<any[]>([]);
  const [simulationDescription, setSimulationDescription] = useState("");
  const [simulationAmount, setSimulationAmount] = useState<string>("");
  const [simulationType, setSimulationType] = useState<"income" | "expense">("expense");
  const [isSimulating, setIsSimulating] = useState(false);
  const [comparisonMode, setComparisonMode] = useState(false);
  const { data: trips = [] } = useTrips();

  const queryClient = useQueryClient();

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });

  const days = eachDayOfInterval({
    start: calendarStart,
    end: calendarEnd,
  });

  const { data: transactions, isLoading: loadingTx } = useQuery({
    queryKey: ["transactions-calendar", user?.id, profile?.household_id, businessId, format(currentDate, "yyyy-MM")],
    enabled: ready,
    queryFn: async () => {
      let query = supabase
        .from("transactions")
        .select(`
          *,
          categories(name, icon, color),
          bank_accounts(name),
          credit_cards(name, closing_day, due_day)
        `)
        .gte("date", format(calendarStart, "yyyy-MM-dd"))
        .lte("date", format(calendarEnd, "yyyy-MM-dd")).eq("household_id", profile?.household_id ?? "");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      const { data, error } = await query;

      if (error) throw error;
      return data;
    },
  });

  const { data: recurrences } = useQuery({
    queryKey: ["recurrences-calendar", user?.id, profile?.household_id, businessId],
    enabled: ready,
    queryFn: async () => {
      let query = supabase
        .from("recurring_transactions")
        .select(`
          *,
          categories(name, icon, color)
        `)
        .eq("active", true).eq("household_id", profile?.household_id ?? "");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      const { data, error } = await query;

      if (error) throw error;
      return data;
    },
  });

  const { data: cards } = useQuery({
    queryKey: ["cards-calendar", user?.id, profile?.household_id, businessId],
    enabled: ready,
    queryFn: async () => {
      let query = supabase.from("credit_cards").select("*").eq("household_id", profile?.household_id ?? "");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const { data: accounts } = useQuery({
    queryKey: ["bank-accounts-calendar", user?.id, profile?.household_id, businessId],
    enabled: ready,
    queryFn: async () => {
      let query = supabase.from("bank_accounts").select("*").eq("household_id", profile?.household_id ?? "");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const { data: profiles } = useQuery({
    queryKey: ["profiles-calendar", user?.id, profile?.household_id, businessId],
    enabled: ready,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("person_a_name, person_b_name").eq("id", user?.id ?? "")
        .single();
      if (error) throw error;
      return data;
    },
  });

  const currentBalance = useMemo(() => {
    if (!accounts) return 0;
    // Consideramos apenas o saldo real das contas, mas as transações impactam o saldo.
    // O sistema atual parece gerenciar current_balance na tabela bank_accounts.
    return accounts.reduce((acc, curr) => acc + Number(curr.current_balance), 0);
  }, [accounts]);

  const totalUnpaid = useMemo(() => {
    if (!transactions) return 0;
    return transactions
      .filter(t => t.type === "expense" && t.status !== "pago")
      .reduce((acc, curr) => acc + Number(curr.amount), 0);
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    if (!transactions) return [];
    return transactions.filter(tx => {
      const matchPerson = filterPerson === "all" || tx.owner_type === filterPerson;
      const matchType = filterType === "all" || tx.type === filterType;
      const matchSearch = searchQuery === "" || 
        tx.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.categories?.name?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchPerson && matchType && matchSearch;
    });
  }, [transactions, filterPerson, filterType, searchQuery]);

  const deleteRecurrenceMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("recurring_transactions")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["recurrences-calendar"] });
      toast.success("Recorrência excluída com sucesso");
    },
    onError: (error) => {
      toast.error("Erro ao excluir recorrência: " + error.message);
    }
  });

  const recurringInstances = useMemo(() => {
    if (!recurrences) return [];
    const instances: any[] = [];
    
    recurrences.forEach(rec => {
      let checkDate = parseISO(rec.start_date);
      const endDate = rec.end_date ? parseISO(rec.end_date) : calendarEnd;
      const effectiveEnd = endDate < calendarEnd ? endDate : calendarEnd;

      while (checkDate <= effectiveEnd) {
        if (checkDate >= calendarStart && checkDate <= calendarEnd) {
          const hasRealTx = transactions?.some(tx => 
            tx.recurring_id === rec.id && isSameDay(parseISO(tx.date), checkDate)
          );

          if (!hasRealTx) {
            const matchSearch = searchQuery === "" || 
              rec.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
              rec.categories?.name?.toLowerCase().includes(searchQuery.toLowerCase());
            
            if (matchSearch) {
              instances.push({
                ...rec,
                date: format(checkDate, "yyyy-MM-dd"),
                isRecurringInstance: true
              });
            }
          }
        }

        if (rec.frequency === "monthly") {
          checkDate = new Date(checkDate.setMonth(checkDate.getMonth() + 1));
        } else if (rec.frequency === "weekly") {
          checkDate = new Date(checkDate.setDate(checkDate.getDate() + 7));
        } else if (rec.frequency === "yearly") {
          checkDate = new Date(checkDate.setFullYear(checkDate.getFullYear() + 1));
        } else {
          break;
        }
      }
    });

    return instances;
  }, [recurrences, calendarStart, calendarEnd, transactions, searchQuery]);

  const baseEvents = useMemo(() => {
    return [...filteredTransactions, ...recurringInstances];
  }, [filteredTransactions, recurringInstances]);

  const allEvents = useMemo(() => {
    const events = [...baseEvents];
    
    // Add simulations
    simulations.forEach(sim => {
      events.push({
        ...sim,
        isSimulation: true
      });
    });

    return events;
  }, [baseEvents, simulations]);

  const getDayStats = (day: Date, eventsToUse = allEvents) => {
    const dayEvents = eventsToUse.filter(ev => isSameDay(parseISO(ev.date), day));
    const income = dayEvents.filter(ev => ev.type === "income").reduce((acc, curr) => acc + Number(curr.amount), 0);
    const expense = dayEvents.filter(ev => ev.type === "expense").reduce((acc, curr) => acc + Number(curr.amount), 0);
    
    const cardEvents: any[] = [];
    cards?.forEach(card => {
      if (day.getDate() === card.closing_day) {
        cardEvents.push({ type: "closing", name: card.name });
      }
      if (day.getDate() === card.due_day) {
        cardEvents.push({ type: "due", name: card.name });
      }
    });

    return { income, expense, cardEvents, dayEvents };
  };

  const calculateProjections = (events: any[]) => {
    const projections: Record<string, number> = {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sortedDays = [...days].sort((a, b) => a.getTime() - b.getTime());
    
    const eventsByDate: Record<string, any[]> = {};
    events.forEach(ev => {
      const dateStr = ev.date;
      if (!eventsByDate[dateStr]) eventsByDate[dateStr] = [];
      eventsByDate[dateStr].push(ev);
    });

    let runningBalance = currentBalance;
    sortedDays.forEach(day => {
      const dayStr = format(day, "yyyy-MM-dd");
      
      if (isAfter(day, today)) {
        const dayEvents = eventsByDate[dayStr] || [];
        dayEvents.forEach(ev => {
          // Só subtraímos se for pago ou se quisermos ver projeção real.
          // O usuário pediu: "Só considerar no saldo despesas confirmadas (pago). Opcional: mostrar projeção incluindo pendentes"
          // Por padrão no calendário de projeção, vamos incluir tudo para alertar sobre caixa.
          runningBalance += (ev.type === 'income' ? Number(ev.amount) : -Number(ev.amount));
        });
        projections[dayStr] = runningBalance;
      } else if (isSameDay(day, today)) {
        projections[dayStr] = currentBalance;
        runningBalance = currentBalance;
      } else {
        projections[dayStr] = currentBalance;
      }
    });
    
    return projections;
  };

  const dailyProjections = useMemo(() => calculateProjections(allEvents), [currentBalance, allEvents, days]);
  const baseDailyProjections = useMemo(() => calculateProjections(baseEvents), [currentBalance, baseEvents, days]);

  const insights = useMemo(() => {
    const monthEvs = allEvents.filter(ev => isSameMonth(parseISO(ev.date), currentDate));
    const weeklyConcentration: Record<number, number> = {};
    
    monthEvs.forEach(ev => {
      const week = Math.floor(parseISO(ev.date).getDate() / 7) + 1;
      weeklyConcentration[week] = (weeklyConcentration[week] || 0) + Number(ev.amount);
    });

    const maxWeek = Object.entries(weeklyConcentration).sort((a, b) => b[1] - a[1])[0];
    const highVolumeDays = days.filter(d => {
      const { dayEvents } = getDayStats(d);
      return dayEvents.length > 5;
    }).length;

    const negativeDay = Object.entries(dailyProjections).find(([date, bal]) => {
      return bal < 0 && isSameMonth(parseISO(date), currentDate);
    });

    const messages = [];
    if (highVolumeDays > 0) messages.push(`Você tem ${highVolumeDays} dias com alto volume de gastos.`);
    if (maxWeek) messages.push(`Seu maior gasto está concentrado na semana ${maxWeek[0]}.`);
    if (negativeDay) messages.push(`Seu saldo ficará negativo em ${format(parseISO(negativeDay[0]), "dd/MM")}.`);

    return messages;
  }, [allEvents, currentDate, dailyProjections, days]);

  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));

  const monthEvents = allEvents.filter(ev => isSameMonth(parseISO(ev.date), currentDate));
  const totalIncome = monthEvents.filter(ev => ev.type === "income").reduce((acc, curr) => acc + Number(curr.amount), 0);
  const totalExpense = monthEvents.filter(ev => ev.type === "expense").reduce((acc, curr) => acc + Number(curr.amount), 0);

  const handleExportCSV = () => {
    const dataToExport = monthEvents.map(tx => ({
      Data: format(parseISO(tx.date), "dd/MM/yyyy"),
      Descrição: tx.description || "Sem descrição",
      Categoria: tx.categories?.name || "Geral",
      Valor: tx.amount,
      Tipo: tx.type === "income" ? "Receita" : "Despesa",
      Pessoa: tx.owner_type === "pessoa_a" ? "Pessoa A" : tx.owner_type === "pessoa_b" ? "Pessoa B" : "Casal"
    }));
    
    exportToCSV(dataToExport, `Relatorio_${format(currentDate, "MMMM_yyyy", { locale: ptBR })}`);
    toast.success("CSV exportado com sucesso");
  };

  const handleExportPDF = () => {
    const monthYear = format(currentDate, "MMMM 'de' yyyy", { locale: ptBR });
    exportToPDF(monthEvents, {
      userName: profiles?.person_a_name || "Usuário",
      monthYear,
      summary: {
        income: totalIncome,
        expense: totalExpense,
        balance: totalIncome - totalExpense
      },
      filename: `Relatorio_${format(currentDate, "MMMM_yyyy", { locale: ptBR })}`
    });
    toast.success("PDF exportado com sucesso");
  };


  return (
    <div className="flex flex-col gap-6 p-2 sm:p-4 lg:p-8 animate-fade-in pb-24 lg:pb-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-card p-4 sm:p-6 rounded-2xl border border-border shadow-sm">
        <div className="w-full md:w-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-foreground">Calendário</h1>
            <p className="text-sm text-muted-foreground mt-0.5 capitalize">
              {format(currentDate, "MMMM 'de' yyyy", { locale: ptBR })}
            </p>
          </div>
          <div className="flex md:hidden bg-muted p-1 rounded-lg">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={prevMonth}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={nextMonth}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="hidden sm:flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-full border border-border/50">
            <Label htmlFor="comparison-mode" className="text-xs font-bold cursor-pointer whitespace-nowrap">Comparação</Label>
            <Switch 
              id="comparison-mode"
              checked={comparisonMode}
              onCheckedChange={setComparisonMode}
            />
          </div>
          
          <div className="relative flex-1 md:w-48 lg:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-muted/50 border-border focus-visible:ring-primary h-9 sm:h-10 text-sm"
            />
          </div>

          <div className="hidden md:flex bg-muted p-1 rounded-lg">
            <Button variant="ghost" size="icon" onClick={prevMonth}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" className="px-4 font-medium" onClick={() => setCurrentDate(new Date())}>
              Hoje
            </Button>
            <Button variant="ghost" size="icon" onClick={nextMonth}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2 h-10">
                <Filter className="h-4 w-4" />
                <span className="hidden sm:inline">Filtros</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Pessoa</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setFilterPerson("all")} className={cn(filterPerson === "all" && "bg-muted")}>
                Todos
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setFilterPerson("pessoa_a")} className={cn(filterPerson === "pessoa_a" && "bg-muted")}>
                {profiles?.person_a_name || "Pessoa A"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setFilterPerson("pessoa_b")} className={cn(filterPerson === "pessoa_b" && "bg-muted")}>
                {profiles?.person_b_name || "Pessoa B"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setFilterPerson("casal")} className={cn(filterPerson === "casal" && "bg-muted")}>
                Casal
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Tipo</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setFilterType("all")} className={cn(filterType === "all" && "bg-muted")}>
                Todos
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setFilterType("income")} className={cn(filterType === "income" && "bg-muted")}>
                Receitas
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setFilterType("expense")} className={cn(filterType === "expense" && "bg-muted")}>
                Despesas
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2 h-10">
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Exportar</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Formato de Exportação</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleExportCSV} className="gap-2">
                <TableIcon className="h-4 w-4 text-emerald-500" />
                Exportar CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportPDF} className="gap-2">
                <FileText className="h-4 w-4 text-rose-500" />
                Exportar PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button onClick={() => { setIsAddingRecurrence(false); setIsAddingTransaction(true); }} className="gap-2 h-10 shadow-sm">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Novo Registro</span>
          </Button>
        </div>
      </div>

      <div className="flex gap-4 px-2 overflow-x-auto pb-2">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-tight">Sobrou dinheiro</span>
        </div>
        <div className="flex items-center gap-2 whitespace-nowrap">
          <div className="w-2 h-2 rounded-full bg-rose-500" />
          <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-tight">Ficou negativo</span>
        </div>
        <div className="flex items-center gap-2 whitespace-nowrap">
          <div className="w-2 h-2 rounded-full bg-amber-500" />
          <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-tight">Muitos gastos</span>
        </div>
      </div>

      {insights.length > 0 && (
        <div className="grid grid-cols-1 gap-3">
          {insights.map((msg, idx) => (
            <Alert key={idx} className="bg-primary/5 border-primary/20 py-3 shadow-sm">
              <Lightbulb className="h-4 w-4 text-primary" />
              <AlertTitle className="text-sm font-bold flex items-center gap-2">Insight do Dia</AlertTitle>
              <AlertDescription className="text-sm text-muted-foreground">{msg}</AlertDescription>
            </Alert>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4">
        <Card className="bg-muted/30 border-border/50 p-2 sm:p-4">
          <div className="flex flex-row items-center justify-between pb-1 sm:pb-2">
            <span className="text-[10px] sm:text-sm font-medium text-muted-foreground uppercase">Saldo</span>
            <Info className="h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
          </div>
          <div className="text-xs sm:text-xl font-bold truncate">{formatCurrency(currentBalance)}</div>
        </Card>

        <Card className="bg-income-soft/50 border-income/20 p-2 sm:p-4">
          <div className="flex flex-row items-center justify-between pb-1 sm:pb-2">
            <span className="text-[10px] sm:text-sm font-medium text-income uppercase">Receitas</span>
            <ArrowUpCircle className="h-3 w-3 sm:h-4 sm:w-4 text-income" />
          </div>
          <div className="text-xs sm:text-xl font-bold text-income truncate">{formatCurrency(totalIncome)}</div>
        </Card>
        
        <Card className="bg-expense-soft/50 border-expense/20 p-2 sm:p-4">
          <div className="flex flex-row items-center justify-between pb-1 sm:pb-2">
            <span className="text-[10px] sm:text-sm font-medium text-expense uppercase">Despesas</span>
            <ArrowDownCircle className="h-3 w-3 sm:h-4 sm:w-4 text-expense" />
          </div>
          <div className="text-xs sm:text-xl font-bold text-expense truncate">{formatCurrency(totalExpense)}</div>
        </Card>

        <Card className={cn(
          "bg-balance-soft/50 border-balance/20 p-2 sm:p-4",
          Object.values(dailyProjections).slice(-1)[0] < 0 && "bg-warning-soft/50 border-warning/20"
        )}>
          <div className="flex flex-row items-center justify-between pb-1 sm:pb-2">
            <span className={cn(
              "text-[10px] sm:text-sm font-medium text-balance uppercase",
              Object.values(dailyProjections).slice(-1)[0] < 0 && "text-warning"
            )}>Projetado</span>
            <TrendingUp className={cn(
              "h-3 w-3 sm:h-4 sm:w-4 text-balance",
              Object.values(dailyProjections).slice(-1)[0] < 0 && "text-warning"
            )} />
          </div>
          <div className={cn(
            "text-xs sm:text-xl font-bold text-balance truncate",
            Object.values(dailyProjections).slice(-1)[0] < 0 && "text-warning"
          )}>{formatCurrency(Object.values(dailyProjections).slice(-1)[0] || 0)}</div>
        </Card>
      </div>

      <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-sm">
        <div className="grid grid-cols-7 border-b border-border bg-muted/30">
          {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => (
            <div key={day} className="py-3 text-center text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              {day}
            </div>
          ))}
        </div>
        
        <div className="grid grid-cols-7 auto-rows-[120px] md:auto-rows-[160px]">
          {days.map((day, dayIdx) => {
            const { income, expense, cardEvents, dayEvents } = getDayStats(day);
            const { income: baseIncome, expense: baseExpense } = getDayStats(day, baseEvents);
            const isDayToday = isToday(day);
            const projectedBalance = dailyProjections[format(day, "yyyy-MM-dd")] || 0;
            const baseProjectedBalance = baseDailyProjections[format(day, "yyyy-MM-dd")] || 0;
            
            const hasMatch = searchQuery !== "" && dayEvents.some(ev => 
              ev.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
              ev.categories?.name?.toLowerCase().includes(searchQuery.toLowerCase())
            );
            
            const shouldDim = searchQuery !== "" && !hasMatch;

            const isNegative = expense > income;
            const isCritical = dayEvents.length > 5;
            const isPositive = income > expense;

            return (
              <div
                key={day.toString()}
                onClick={() => setSelectedDay(day)}
                className={cn(
                  "min-h-[120px] md:min-h-[160px] p-2 border-r border-b transition-all duration-200 cursor-pointer hover:bg-muted/30 group relative flex flex-col",
                  isDayToday && "bg-primary/5",
                  shouldDim && "opacity-40 grayscale-[0.5]",
                  hasMatch && "bg-primary/10 ring-2 ring-primary/30 ring-inset z-10"
                )}
              >
                <div>
                  <div className="flex justify-between items-start mb-1">
                    <span className={cn(
                      "inline-flex items-center justify-center w-7 h-7 text-sm font-semibold rounded-full",
                      isDayToday ? "bg-primary text-primary-foreground" : "text-foreground",
                      !isDayToday && isNegative && "text-rose-500",
                      !isDayToday && isPositive && "text-emerald-500"
                    )}>
                      {format(day, "d")}
                    </span>
                    
                    <div className="flex gap-1">
                      {projectedBalance < 0 && <div className="w-2 h-2 rounded-full bg-destructive animate-pulse" title="Risco Financeiro: Saldo Projetado Negativo" />}
                      {dayEvents.some(ev => ev.trip_id) && <Plane className="w-2.5 h-2.5 text-primary" />}
                      {isNegative && <div className="w-2 h-2 rounded-full bg-rose-500" title="Despesas > Receitas" />}
                      {isCritical && <div className="w-2 h-2 rounded-full bg-amber-500" title="Muitas transações" />}
                      {isPositive && <div className="w-2 h-2 rounded-full bg-emerald-500" title="Receitas > Despesas" />}
                    </div>
                  </div>

                  <div className="space-y-1 mt-1">
                    {comparisonMode ? (
                      <div className="space-y-1">
                        <div className="text-[8px] font-bold text-muted-foreground uppercase">Saldo do Dia</div>
                        <div className="flex justify-between items-center text-[10px] font-bold">
                          <span className="text-muted-foreground line-through opacity-70">{formatCurrency(baseIncome - baseExpense).replace("R$", "")}</span>
                          <span className={cn((income - expense) >= 0 ? "text-emerald-600" : "text-rose-600")}>
                            {formatCurrency(income - expense).replace("R$", "")}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <>
                        {income > 0 && (
                          <div className="text-[10px] font-bold text-income bg-income-soft/30 px-1 py-0.5 rounded flex items-center justify-between">
                            <span className="truncate hidden md:inline">In</span>
                            <span>+{formatCurrency(income).replace("R$", "")}</span>
                          </div>
                        )}
                        {expense > 0 && (
                          <div className="text-[10px] font-bold text-expense bg-expense-soft/30 px-1 py-0.5 rounded flex items-center justify-between">
                            <span className="truncate hidden md:inline">Out</span>
                            <span>-{formatCurrency(expense).replace("R$", "")}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-auto pt-1 border-t border-border/30">
                  <div className={cn(
                    "text-[9px] font-bold flex flex-col gap-0.5",
                    projectedBalance >= 0 ? "text-muted-foreground" : "text-rose-600"
                  )}>
                    {comparisonMode ? (
                      <>
                        <div className="text-[8px] uppercase opacity-70">Saldo Projetado</div>
                        <div className="flex justify-between items-center">
                          <span className="line-through opacity-50">{formatCurrency(baseProjectedBalance).replace("R$", "")}</span>
                          <span className="text-[10px]">{formatCurrency(projectedBalance).replace("R$", "")}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between items-center w-full">
                        <span className="hidden sm:inline">Proj.</span>
                        <span>{formatCurrency(projectedBalance).replace("R$", "")}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="absolute bottom-1 left-1 flex gap-1 pointer-events-none">
                  {cardEvents.length > 0 && (
                    <CardIcon className="w-3 h-3 text-warning" />
                  )}
                  {dayEvents.some(e => e.isRecurringInstance) && (
                    <Repeat className="w-3 h-3 text-primary/70" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile Agenda View */}
      <div className="md:hidden space-y-4">
        <h3 className="text-lg font-bold px-2">Agenda do Mês</h3>
        <div className="space-y-2">
          {days.filter(d => isSameMonth(d, currentDate)).map(day => {
            const { dayEvents } = getDayStats(day);
            if (dayEvents.length === 0) return null;
            
            return (
              <Card 
                key={day.toString()} 
                className={cn(
                  "p-3 border-0 bg-card shadow-soft cursor-pointer",
                  isToday(day) && "ring-1 ring-primary"
                )}
                onClick={() => setSelectedDay(day)}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold",
                      isToday(day) ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                    )}>
                      {format(day, "d")}
                    </span>
                    <span className="text-sm font-medium capitalize">{format(day, "EEEE", { locale: ptBR })}</span>
                  </div>
                  <Badge variant="outline" className="text-[10px]">{dayEvents.length} eventos</Badge>
                </div>
                <div className="space-y-1 pl-10">
                  {dayEvents.slice(0, 2).map((ev, i) => (
                    <div key={i} className="flex justify-between items-center text-xs">
                      <span className="truncate max-w-[150px]">{ev.description || "Sem descrição"}</span>
                      <span className={cn("font-bold", ev.type === "income" ? "text-income" : "text-foreground")}>
                        {formatCurrency(ev.amount)}
                      </span>
                    </div>
                  ))}
                  {dayEvents.length > 2 && (
                    <p className="text-[10px] text-muted-foreground">+ {dayEvents.length - 2} outras transações</p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      <Dialog open={!!selectedDay} onOpenChange={() => { setSelectedDay(null); setEditingRecurrence(null); setIsSimulating(false); setSimulationAmount(""); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 space-y-0">
            <div>
              <DialogTitle className="flex items-center gap-2 text-2xl">
                <CalendarIcon className="h-6 w-6 text-primary" />
                {selectedDay && format(selectedDay, "dd 'de' MMMM, yyyy", { locale: ptBR })}
              </DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Saldo projetado para este dia: <span className={cn("font-bold", (dailyProjections[format(selectedDay || new Date(), "yyyy-MM-dd")] || 0) < 0 ? "text-rose-500" : "text-emerald-500")}>
                  {formatCurrency(dailyProjections[format(selectedDay || new Date(), "yyyy-MM-dd")] || 0)}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={isSimulating ? "default" : "outline"} onClick={() => setIsSimulating(!isSimulating)} className="gap-2 text-xs">
                <HelpCircle className="h-3.5 w-3.5" />
                Simular
              </Button>
              <Button size="sm" variant="outline" onClick={() => { setIsAddingRecurrence(true); setIsAddingTransaction(true); }} className="gap-2 text-xs">
                <Repeat className="h-3.5 w-3.5" />
                Recorrência
              </Button>
              <Button size="sm" onClick={() => { setIsAddingRecurrence(false); setIsAddingTransaction(true); }} className="gap-2 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Transação
              </Button>
            </div>
          </DialogHeader>
          
          {isSimulating && (
            <div className="bg-primary/5 p-4 rounded-xl border border-primary/20 animate-in fade-in slide-in-from-top-2 mb-4 space-y-4">
              <div className="flex flex-col sm:flex-row items-end gap-3">
                <div className="flex-[2] space-y-2 w-full">
                  <Label className="text-xs uppercase font-bold text-primary">Descrição</Label>
                  <Input 
                    placeholder="Ex: Compra planejada" 
                    value={simulationDescription}
                    onChange={(e) => setSimulationDescription(e.target.value)}
                    className="h-10 border-primary/20 focus:ring-primary"
                  />
                </div>
                <div className="flex-1 space-y-2 w-full">
                  <Label className="text-xs uppercase font-bold text-primary">Valor</Label>
                  <Input 
                    placeholder="Ex: 500,00" 
                    value={simulationAmount}
                    onChange={(e) => setSimulationAmount(e.target.value)}
                    className="h-10 border-primary/20 focus:ring-primary"
                  />
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <Button 
                    variant={simulationType === "income" ? "default" : "outline"} 
                    size="icon"
                    className={cn("h-10 w-10", simulationType === "income" && "bg-income hover:bg-income/90 border-transparent text-white")}
                    onClick={() => setSimulationType("income")}
                  >
                    <ArrowUpCircle className="h-5 w-5" />
                  </Button>
                  <Button 
                    variant={simulationType === "expense" ? "default" : "outline"} 
                    size="icon"
                    className={cn("h-10 w-10", simulationType === "expense" && "bg-expense hover:bg-expense/90 border-transparent text-white")}
                    onClick={() => setSimulationType("expense")}
                  >
                    <ArrowDownCircle className="h-5 w-5" />
                  </Button>
                  <Button 
                    onClick={() => {
                      const val = parseFloat(simulationAmount.replace(",", "."));
                      if (!val) return;
                      setSimulations([...simulations, {
                        id: crypto.randomUUID(),
                        description: simulationDescription || "Simulação",
                        amount: val,
                        type: simulationType,
                        date: format(selectedDay || new Date(), "yyyy-MM-dd")
                      }]);
                      setSimulationAmount("");
                      setSimulationDescription("");
                    }}
                    className="h-10"
                  >
                    Add
                  </Button>
                </div>
              </div>

              {simulations.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-primary/10">
                  <Label className="text-[10px] uppercase font-bold text-muted-foreground">Simulações Ativas</Label>
                  <div className="flex flex-wrap gap-2">
                    {simulations.map((sim) => (
                      <Badge key={sim.id} variant="secondary" className="gap-2 py-1.5 pl-3 pr-2 bg-white border-primary/10">
                        <span className="font-medium text-xs">{sim.description}:</span>
                        <span className={cn("font-bold", sim.type === "income" ? "text-income" : "text-expense")}>
                          {sim.type === "income" ? "+" : "-"}{formatCurrency(sim.amount)}
                        </span>
                        <button 
                          onClick={() => setSimulations(simulations.filter(s => s.id !== sim.id))}
                          className="hover:bg-muted p-0.5 rounded-full transition-colors"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                    {simulations.length > 0 && (
                      <Button variant="ghost" size="sm" onClick={() => setSimulations([])} className="h-7 text-[10px] text-muted-foreground hover:text-destructive">
                        Limpar tudo
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
            <div className="space-y-6 py-4">
              {selectedDay && (() => {
                const dayStr = format(selectedDay, "yyyy-MM-dd");
                const dayEvents = allEvents.filter(ev => isSameDay(parseISO(ev.date), selectedDay));
                const dayCards = cards?.filter(card => 
                  selectedDay.getDate() === card.closing_day || selectedDay.getDate() === card.due_day
                );

                const incomes = dayEvents.filter(e => e.type === "income");
                const expenses = dayEvents.filter(e => e.type === "expense");
                const dayImpact = incomes.reduce((acc, curr) => acc + Number(curr.amount), 0) - 
                                 expenses.reduce((acc, curr) => acc + Number(curr.amount), 0);
                
                // Calculate previous day balance to show impact
                const yesterday = new Date(selectedDay);
                yesterday.setDate(yesterday.getDate() - 1);
                const prevBalance = dailyProjections[format(yesterday, "yyyy-MM-dd")] || currentBalance;
                const nextBalance = dailyProjections[dayStr] || currentBalance;

                return (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                      <div className="bg-muted/30 p-3 rounded-xl border border-border/50">
                        <p className="text-[10px] uppercase font-bold text-muted-foreground mb-1">Impacto no Dia</p>
                        <div className={cn("text-lg font-bold", dayImpact >= 0 ? "text-income" : "text-expense")}>
                          {dayImpact >= 0 ? "+" : ""}{formatCurrency(dayImpact)}
                        </div>
                      </div>
                      <div className="bg-muted/30 p-3 rounded-xl border border-border/50">
                        <p className="text-[10px] uppercase font-bold text-muted-foreground mb-1">Saldo Após o Dia</p>
                        <div className={cn("text-lg font-bold", nextBalance >= 0 ? "text-foreground" : "text-rose-600")}>
                          {formatCurrency(nextBalance)}
                        </div>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                        <CardIcon className="h-4 w-4" />
                        Cartão de Crédito
                      </h3>
                      
                      {dayCards && dayCards.length > 0 ? (
                        <div className="grid grid-cols-1 gap-3">
                          {dayCards.map(card => {
                            const isClosing = selectedDay.getDate() === card.closing_day;
                            const isDue = selectedDay.getDate() === card.due_day;
                            
                            const cardTxs = transactions?.filter(t => 
                              t.credit_card_id === card.id && 
                              isSameMonth(parseISO(t.date), selectedDay)
                            ) || [];

                            return (
                              <Card key={card.id} className="border-border/50 bg-muted/20 overflow-hidden">
                                <div className="p-3 flex items-center justify-between border-b border-border/50 bg-muted/30">
                                  <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: card.color || "var(--primary)" }} />
                                    <span className="font-bold text-sm">{card.name}</span>
                                  </div>
                                  <div className="flex gap-2">
                                    {isClosing && <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">Fechamento</Badge>}
                                    {isDue && <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/20">Vencimento</Badge>}
                                  </div>
                                </div>
                                <CardContent className="p-3 space-y-2">
                                  <div className="flex justify-between text-xs text-muted-foreground mb-2">
                                    <span>Vencimento: Dia {card.due_day}</span>
                                    <span>Fechamento: Dia {card.closing_day}</span>
                                  </div>
                                  
                                  {cardTxs.length > 0 ? (
                                    <div className="space-y-1">
                                      {cardTxs.slice(0, 5).map(tx => (
                                        <div key={tx.id} className="flex justify-between items-center text-xs py-1 border-b border-border/30 last:border-0">
                                          <div className="flex gap-2 items-center truncate">
                                            <span className="truncate">{tx.description}</span>
                                            {tx.installments > 1 && (
                                              <span className="text-[9px] bg-muted px-1 rounded">{tx.installment_number}/{tx.installments}</span>
                                            )}
                                          </div>
                                          <span className="font-medium text-expense whitespace-nowrap">{formatCurrency(tx.amount)}</span>
                                        </div>
                                      ))}
                                      {cardTxs.length > 5 && (
                                        <p className="text-[10px] text-center text-muted-foreground pt-1">Mais {cardTxs.length - 5} itens na fatura...</p>
                                      )}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-center text-muted-foreground py-2 italic">Nenhuma compra este mês</p>
                                  )}
                                </CardContent>
                              </Card>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground italic">Nenhum evento de fechamento ou vencimento hoje.</p>
                      )}
                    </div>

                    <div className="h-px bg-border/50 my-2" />

                    <div className="space-y-4">
                      {incomes.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-sm font-semibold text-income flex items-center gap-2">
                            <ArrowUpCircle className="h-4 w-4" />
                            Receitas
                          </h3>
                          <div className="space-y-2">
                            {incomes.map((ev: any) => (
                              <div 
                                key={ev.id + (ev.isRecurringInstance ? "-rec" : "")} 
                                className={cn(
                                  "flex items-center justify-between p-3 bg-income-soft/20 rounded-xl border border-income/10 hover:bg-income-soft/30 transition-colors group",
                                  ev.isSimulation && "border-dashed border-primary bg-primary/5"
                                )}
                              >
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-full bg-income flex items-center justify-center text-white">
                                    {ev.isRecurringInstance ? <Repeat className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                                  </div>
                                  <div>
                                    <p className="text-sm font-bold flex items-center gap-2">
                                      {ev.description || "Sem descrição"}
                                      {ev.isRecurringInstance && <Badge variant="outline" className="text-[10px] h-4 py-0">Recorrente</Badge>}
                                    </p>
                                    <p className="text-xs text-muted-foreground">{ev.categories?.name || "Geral"}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-4">
                                  <span className="font-bold text-income">{formatCurrency(ev.amount)}</span>
                                  {ev.isRecurringInstance && (
                                    <div className="flex opacity-0 group-hover:opacity-100 transition-opacity">
                                      <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50" onClick={() => deleteRecurrenceMutation.mutate(ev.id)}>
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {expenses.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-sm font-semibold text-expense flex items-center gap-2">
                            <ArrowDownCircle className="h-4 w-4" />
                            Despesas
                          </h3>
                          <div className="space-y-2">
                            {expenses.map((ev: any) => (
                              <div 
                                key={ev.id + (ev.isRecurringInstance ? "-rec" : "")} 
                                className={cn(
                                  "flex items-center justify-between p-3 rounded-xl border transition-colors group",
                                  ev.isSimulation ? "border-dashed border-primary bg-primary/5" : 
                                  ev.status === "pago" ? "bg-emerald-50/50 border-emerald-100" :
                                  ev.status === "atrasado" ? "bg-rose-50 border-rose-200" :
                                  "bg-amber-50 border-amber-200"
                                )}
                              >
                                <div className="flex items-center gap-3">
                                  <div className={cn(
                                    "w-8 h-8 rounded-full flex items-center justify-center text-white",
                                    ev.status === "pago" ? "bg-emerald-500" :
                                    ev.status === "atrasado" ? "bg-rose-500" :
                                    "bg-amber-500"
                                  )}>
                                    {ev.isRecurringInstance ? <Repeat className="w-4 h-4" /> : 
                                     ev.status === "pago" ? <CheckCircle2 className="w-4 h-4" /> :
                                     ev.status === "atrasado" ? <AlertCircle className="w-4 h-4" /> :
                                     <Clock className="w-4 h-4" />}
                                  </div>
                                  <div>
                                    <p className="text-sm font-bold flex items-center gap-2">
                                      {ev.description || "Sem descrição"}
                                      {ev.trip_id && <Plane className="w-3 h-3 text-primary shrink-0" />}
                                      {ev.isRecurringInstance && <Badge variant="outline" className="text-[10px] h-4 py-0">Recorrente</Badge>}
                                      {ev.installments > 1 && <span className="text-[10px] text-muted-foreground">({ev.installment_number}/{ev.installments})</span>}
                                    </p>
                                    <div className="flex items-center gap-2">
                                      <p className="text-xs text-muted-foreground">{ev.categories?.name || "Geral"} • {ev.credit_cards?.name || ev.bank_accounts?.name || "Outros"}</p>
                                      {ev.status && (
                                        <Badge className={cn(
                                          "text-[9px] h-3.5 px-1 py-0 uppercase font-bold",
                                          ev.status === "pago" ? "bg-emerald-500/10 text-emerald-600 border-emerald-200" :
                                          ev.status === "atrasado" ? "bg-rose-500/10 text-rose-600 border-rose-200" :
                                          "bg-amber-500/10 text-amber-600 border-amber-200"
                                        )}>
                                          {ev.status}
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="font-bold text-expense">{formatCurrency(ev.amount)}</span>
                                  {!ev.isRecurringInstance && ev.status !== "pago" && !ev.isSimulation && (
                                    <Button 
                                      size="sm" 
                                      className="h-7 px-2 text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white"
                                      onClick={async () => {
                                        const { error } = await supabase
                                          .from("transactions")
                                          .update({ status: "pago", paid_at: new Date().toISOString() })
                                          .eq("id", ev.id);
                                        if (error) toast.error(error.message);
                                        else {
                                          toast.success("Pagamento confirmado!");
                                          queryClient.invalidateQueries({ queryKey: ["transactions-calendar"] });
                                        }
                                      }}
                                    >
                                      Confirmar
                                    </Button>
                                  )}
                                  {ev.isRecurringInstance && (
                                    <div className="flex opacity-0 group-hover:opacity-100 transition-opacity">
                                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingRecurrence(ev)}>
                                        <Edit2 className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50" onClick={() => deleteRecurrenceMutation.mutate(ev.id)}>
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {dayEvents.length === 0 && (
                        <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-border/50 rounded-2xl bg-muted/10">
                          <CalendarIcon className="h-12 w-12 text-muted-foreground/20 mb-3" />
                          <p className="text-muted-foreground font-medium">Nenhuma transação registrada para este dia.</p>
                          <Button variant="link" onClick={() => setIsAddingTransaction(true)} className="mt-2">Adicionar agora</Button>
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <TransactionDialog 
        open={isAddingTransaction} 
        onOpenChange={(o) => {
          setIsAddingTransaction(o);
          if (!o) setIsAddingRecurrence(false);
        }}
        initialDate={selectedDay || undefined}
        initialPerson={filterPerson}
        initialIsRecurring={isAddingRecurrence}
      />

      <Dialog open={!!editingRecurrence} onOpenChange={(o) => !o && setEditingRecurrence(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Recorrência</DialogTitle>
          </DialogHeader>
          {editingRecurrence && (
            <div className="space-y-4 py-4">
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
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditingRecurrence(null)}>Cancelar</Button>
            <Button onClick={async () => {
              const { id, description, amount } = editingRecurrence;
              const { error } = await supabase
                .from("recurring_transactions")
                .update({ 
                  description, 
                  amount: typeof amount === 'string' ? parseFloat(amount.replace(",", ".")) : amount 
                })
                .eq("id", id);
              
              if (error) {
                toast.error("Erro ao atualizar: " + error.message);
              } else {
                toast.success("Recorrência atualizada");
                queryClient.invalidateQueries({ queryKey: ["recurrences-calendar"] });
                setEditingRecurrence(null);
              }
            }}>Salvar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CalendarPage;
