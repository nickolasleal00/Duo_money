import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useActiveScope } from "@/hooks/useActiveScope";
import { useCategories, useAccounts, useCreditCards } from "@/hooks/useFinanceData";
import { useAuth } from "@/contexts/AuthContext";
import { format, startOfMonth, endOfMonth, subMonths, startOfYear, endOfYear } from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  BarChart3, 
  Download, 
  FileSpreadsheet, 
  FileText, 
  Filter, 
  Calendar as CalendarIcon,
  TrendingUp,
  TrendingDown,
  Wallet,
  CreditCard,
  Users,
  Repeat
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

import { CategoryPieChart, EvolutionLineChart, ComparisonBarChart } from "@/components/reports/ReportCharts";
import { Plane } from "lucide-react";
import { useTags, useTrips } from "@/hooks/useTagsAndTrips";
import { exportToExcel, formatCurrency, generateFinancialReportPDF, personLabel } from "@/lib/exportUtils";
import { exportToCSV, exportToPDF } from "@/lib/export";

const Reports = () => {
  const { businessId, ready } = useActiveScope();
  const { user, profile, scope } = useAuth();
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: startOfMonth(new Date()),
    to: endOfMonth(new Date()),
  });
  
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterAccount, setFilterAccount] = useState<string>("all");
  const [filterPerson, setFilterPerson] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterTrip, setFilterTrip] = useState<string>("all");
  const { data: trips = [] } = useTrips();

  const [appliedFilters, setAppliedFilters] = useState({
    dateRange: {
      from: startOfMonth(new Date()),
      to: endOfMonth(new Date()),
    },
    category: "all",
    account: "all",
    person: "all",
    type: "all",
    trip: "all"
  });

  const [activeTab, setActiveTab] = useState("geral");

  const applyFilters = () => {
    setAppliedFilters({
      dateRange,
      category: filterCategory,
      account: filterAccount,
      person: filterPerson,
      type: filterType,
      trip: filterTrip
    });
  };

  const handlePresetChange = (preset: string) => {
    const today = new Date();
    switch (preset) {
      case "this-month":
        setDateRange({ from: startOfMonth(today), to: endOfMonth(today) });
        break;
      case "last-3-months":
        setDateRange({ from: startOfMonth(subMonths(today, 2)), to: endOfMonth(today) });
        break;
      case "this-year":
        setDateRange({ from: startOfYear(today), to: endOfYear(today) });
        break;
    }
  };

  useEffect(() => {
    const person = scope !== "casal" ? scope : "all";
    setFilterPerson(person);
    setAppliedFilters(prev => ({ ...prev, person }));
  }, [scope]);

  const { data: categories = [] } = useCategories();
  const { data: accounts = [] } = useAccounts();
  const { data: creditCards = [] } = useCreditCards();

  const { data: transactions = [], isLoading } = useQuery({
    queryKey: ["transactions-report", user?.id, profile?.household_id, businessId, appliedFilters, scope],
    enabled: ready,
    queryFn: async () => {
      let query = supabase
        .from("transactions")
        .select(`
          *,
          category:categories(name, color, icon),
          bank_account:bank_accounts(name, color),
          credit_card:credit_cards(name, color),
          trips(name)
        `)
        .gte("date", format(appliedFilters.dateRange.from, "yyyy-MM-dd"))
        .lte("date", format(appliedFilters.dateRange.to, "yyyy-MM-dd"))
        .order("date", { ascending: false });

      query = query.eq("household_id", profile?.household_id ?? "");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      if (appliedFilters.trip !== "all") query = query.eq("trip_id", appliedFilters.trip);

      if (appliedFilters.category !== "all") query = query.eq("category_id", appliedFilters.category);
      if (appliedFilters.account !== "all") {
        if (appliedFilters.account.startsWith("card_")) {
          query = query.eq("credit_card_id", appliedFilters.account.replace("card_", ""));
        } else {
          query = query.eq("bank_account_id", appliedFilters.account);
        }
      }

      const personToFilter = businessId ? "business" : scope === "casal" ? appliedFilters.person : scope;
      if (personToFilter === "casal" || personToFilter === "all") {
        query = query.in("owner_type", ["pessoa_a", "pessoa_b", "casal"]);
      } else {
        query = query.eq("owner_type", personToFilter as any);
      }

      if (appliedFilters.type !== "all") query = query.eq("type", appliedFilters.type as any);

      const { data } = await query;
      return (data || []).map(t => ({ ...t, amount: Number(t.amount) }));
    },
  });

  const { data: recurringTx = [] } = useQuery({
    queryKey: ["recurring-transactions-report", user?.id, profile?.household_id, businessId, scope],
    enabled: ready,
    queryFn: async () => {
      let query = supabase.from("recurring_transactions").select("*, category:categories(name)");
      
      query = query.eq("household_id", profile?.household_id ?? "");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      if (businessId) { query = query.eq("owner_type", "business");
      } else if (scope === "casal") {
        query = query.in("owner_type", ["pessoa_a", "pessoa_b", "casal"]);
      } else {
        query = query.eq("owner_type", scope);
      }
      
      const { data } = await query;
      return data || [];
    },
  });

  const summary = useMemo(() => {
    const income = transactions
      .filter((t) => t.type === "income")
      .reduce((acc, t) => acc + Number(t.amount), 0);
    const expenses = transactions
      .filter((t) => t.type === "expense")
      .reduce((acc, t) => acc + Number(t.amount), 0);
    return { income, expenses, balance: income - expenses };
  }, [transactions]);

  const categoryData = useMemo(() => {
    const grouped = transactions
      .filter(t => t.type === "expense")
      .reduce((acc: any, t) => {
        const catName = t.category?.name || "Outros";
        if (!acc[catName]) acc[catName] = { name: catName, value: 0, color: t.category?.color };
        acc[catName].value += Number(t.amount);
        return acc;
      }, {});
    return Object.values(grouped).sort((a: any, b: any) => b.value - a.value);
  }, [transactions]);

  const accountData = useMemo(() => {
    const data: any[] = [];
    
    accounts.forEach(acc => {
      const entries = transactions
        .filter(t => t.bank_account_id === acc.id && t.type === "income")
        .reduce((sum, t) => sum + Number(t.amount), 0);
      const exits = transactions
        .filter(t => t.bank_account_id === acc.id && t.type === "expense")
        .reduce((sum, t) => sum + Number(t.amount), 0);
      
      data.push({
        name: acc.name,
        type: "Conta",
        income: entries,
        expenses: exits,
        balance: entries - exits
      });
    });

    creditCards.forEach(card => {
      const exits = transactions
        .filter(t => t.credit_card_id === card.id && t.type === "expense")
        .reduce((sum, t) => sum + Number(t.amount), 0);
      
      data.push({
        name: card.name,
        type: "Cartão",
        income: 0,
        expenses: exits,
        balance: -exits
      });
    });

    return data;
  }, [transactions, accounts, creditCards]);

  const personData = useMemo(() => {
    const personA = transactions.filter(t => t.owner_type === "pessoa_a");
    const personB = transactions.filter(t => t.owner_type === "pessoa_b");
    const casalTxs = transactions.filter(t => t.owner_type === "casal");

    const getSummary = (txs: any[]) => ({
      income: txs.filter(t => t.type === "income").reduce((s, t) => s + Number(t.amount), 0),
      expenses: txs.filter(t => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0),
    });

    return [
      { name: profile?.person_a_name || "Pessoa A", ...getSummary(personA) },
      { name: profile?.person_b_name || "Pessoa B", ...getSummary(personB) },
      { name: "Casal", ...getSummary(casalTxs) },
    ];
  }, [transactions, profile]);

  const evolutionData = useMemo(() => {
    const daily: any = {};
    transactions.forEach(t => {
      const day = format(new Date(t.date), "dd/MM");
      if (!daily[day]) daily[day] = { date: day, income: 0, expenses: 0 };
      if (t.type === "income") daily[day].income += Number(t.amount);
      else daily[day].expenses += Number(t.amount);
    });
    return Object.values(daily).reverse();
  }, [transactions]);

  const handleExportPDF = () => {
    const periodStr = `${format(dateRange.from, "dd/MM/yyyy")} a ${format(dateRange.to, "dd/MM/yyyy")}`;
    const userName = profile?.full_name || user?.email || "Usuário";
    const fileName = `relatorio_financeiro_${format(new Date(), "yyyy_MM")}`;
    
    generateFinancialReportPDF(userName, periodStr, summary, transactions, fileName);
  };

  const handleExportExcel = () => {
    const fileName = `relatorio_financeiro_${format(new Date(), "yyyy_MM")}`;
    
    const transData = transactions.map(t => ({
      Data: format(new Date(t.date), "dd/MM/yyyy"),
      Descrição: t.description,
      Categoria: t.category?.name,
      Conta: t.bank_account?.name || t.credit_card?.name,
      Pessoa: t.owner_type === "pessoa_a" ? profile?.person_a_name : t.owner_type === "pessoa_b" ? profile?.person_b_name : "Casal",
      Tipo: t.type === "income" ? "Receita" : "Despesa",
      Valor: Number(t.amount)
    }));

    const summarySheet = [
      { Métrica: "Total Receitas", Valor: summary.income },
      { Métrica: "Total Despesas", Valor: summary.expenses },
      { Métrica: "Saldo do Período", Valor: summary.balance }
    ];

    const categorySheet = categoryData.map((c: any) => ({
      Categoria: c.name,
      Total: c.value,
      Percentual: `${((c.value / summary.expenses) * 100).toFixed(1)}%`
    }));

    exportToExcel([], fileName, [
      { name: "Resumo", data: summarySheet },
      { name: "Transações", data: transData },
      { name: "Categorias", data: categorySheet }
    ]);
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Relatórios</h1>
          <p className="text-muted-foreground">Analise suas finanças com profundidade.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Excel
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportPDF}>
            <FileText className="mr-2 h-4 w-4" />
            PDF
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Período</Label>
                <Select onValueChange={handlePresetChange}>
                  <SelectTrigger className="h-7 w-[120px] text-[10px] py-0 border-none shadow-none bg-muted/50 hover:bg-muted focus:ring-0">
                    <SelectValue placeholder="Presets" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="this-month">Mês atual</SelectItem>
                    <SelectItem value="last-3-months">Últimos 3 meses</SelectItem>
                    <SelectItem value="this-year">Ano atual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal h-10">
                    <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                    <span className="truncate">
                      {format(dateRange.from, "dd/MM/yyyy")} - {format(dateRange.to, "dd/MM/yyyy")}
                    </span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    initialFocus
                    mode="range"
                    defaultMonth={dateRange.from}
                    selected={{ from: dateRange.from, to: dateRange.to }}
                    onSelect={(range: any) => {
                      if (range?.from) {
                        setDateRange({ from: range.from, to: range.to || range.from });
                      }
                    }}
                    numberOfMonths={2}
                    locale={ptBR}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger>
                  <SelectValue placeholder="Todas categorias" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas categorias</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Conta/Cartão</Label>
              <Select value={filterAccount} onValueChange={setFilterAccount}>
                <SelectTrigger>
                  <SelectValue placeholder="Todas contas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas contas</SelectItem>
                  <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Contas</div>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                  ))}
                  <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground border-t mt-1">Cartões</div>
                  {creditCards.map((c) => (
                    <SelectItem key={c.id} value={`card_${c.id}`}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Pessoa</Label>
              <Select value={filterPerson} onValueChange={setFilterPerson}>
                <SelectTrigger>
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="pessoa_a">{profile?.person_a_name || "Pessoa A"}</SelectItem>
                  <SelectItem value="pessoa_b">{profile?.person_b_name || "Pessoa B"}</SelectItem>
                  <SelectItem value="casal">Casal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger>
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="income">Receitas</SelectItem>
                  <SelectItem value="expense">Despesas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Viagem</Label>
              <Select value={filterTrip} onValueChange={setFilterTrip}>
                <SelectTrigger>
                  <Plane className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Todas viagens" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas viagens</SelectItem>
                  {trips.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-4 flex justify-end border-t pt-4">
            <Button 
              onClick={applyFilters} 
              className="w-full md:w-auto bg-primary hover:bg-primary/90"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent" />
              ) : (
                <Filter className="mr-2 h-4 w-4" />
              )}
              Aplicar Filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="geral" onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3 lg:grid-cols-6 h-auto p-1 bg-muted/50 rounded-xl">
          <TabsTrigger value="geral" className="py-2 rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Geral</TabsTrigger>
          <TabsTrigger value="categorias" className="py-2 rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Categorias</TabsTrigger>
          <TabsTrigger value="contas" className="py-2 rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Contas</TabsTrigger>
          <TabsTrigger value="pessoa" className="py-2 rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Pessoa</TabsTrigger>
          <TabsTrigger value="cartao" className="py-2 rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Cartão</TabsTrigger>
          <TabsTrigger value="viagens" className="py-2 rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Viagens</TabsTrigger>
          <TabsTrigger value="recorrencia" className="py-2 rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Recorrência</TabsTrigger>
        </TabsList>

        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card className="bg-emerald-50/50 border-emerald-100 dark:bg-emerald-950/20 dark:border-emerald-900/50">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Total Receitas</p>
                    <h2 className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">{formatCurrency(summary.income)}</h2>
                  </div>
                  <div className="h-12 w-12 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center">
                    <TrendingUp className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-rose-50/50 border-rose-100 dark:bg-rose-950/20 dark:border-rose-900/50">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-rose-600 dark:text-rose-400">Total Despesas</p>
                    <h2 className="text-2xl font-bold text-rose-700 dark:text-rose-300">{formatCurrency(summary.expenses)}</h2>
                  </div>
                  <div className="h-12 w-12 rounded-full bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center">
                    <TrendingDown className="h-6 w-6 text-rose-600 dark:text-rose-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className={summary.balance >= 0 ? "bg-blue-50/50 border-blue-100 dark:bg-blue-950/20 dark:border-blue-900/50" : "bg-amber-50/50 border-amber-100 dark:bg-amber-950/20 dark:border-amber-900/50"}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-blue-600 dark:text-blue-400">Saldo do Período</p>
                    <h2 className={`text-2xl font-bold ${summary.balance >= 0 ? "text-blue-700 dark:text-blue-300" : "text-amber-700 dark:text-amber-300"}`}>{formatCurrency(summary.balance)}</h2>
                  </div>
                  <div className="h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center">
                    <Wallet className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <TabsContent value="geral" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Evolução Financeira</CardTitle>
                <CardDescription>Receitas vs Despesas no período</CardDescription>
              </CardHeader>
              <CardContent>
                <EvolutionLineChart data={evolutionData} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Últimas Transações</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Data</TableHead>
                        <TableHead>Descrição</TableHead>
                        <TableHead>Categoria</TableHead>
                        <TableHead className="text-right">Valor</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions.slice(0, 10).map((t) => (
                        <TableRow key={t.id}>
                          <TableCell className="font-medium">{format(new Date(t.date), "dd/MM/yyyy")}</TableCell>
                          <TableCell>{t.description}</TableCell>
                          <TableCell>
                            <Badge variant="outline" style={{ borderColor: t.category?.color, color: t.category?.color }}>
                              {t.category?.name}
                            </Badge>
                          </TableCell>
                          <TableCell className={`text-right font-semibold ${t.type === "income" ? "text-emerald-600" : "text-rose-600"}`}>
                            {t.type === "income" ? "+" : "-"}{formatCurrency(t.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="categorias" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Distribuição por Categoria</CardTitle>
                  <CardDescription>Onde você mais gastou</CardDescription>
                </CardHeader>
                <CardContent>
                  <CategoryPieChart data={categoryData} />
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle>Detalhamento por Categoria</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-4">
                      {categoryData.map((c: any) => (
                        <div key={c.name} className="flex items-center justify-between border-b pb-2 last:border-0">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: c.color }} />
                            <span className="font-medium">{c.name}</span>
                          </div>
                          <div className="text-right">
                            <div className="font-bold">{formatCurrency(c.value)}</div>
                            <div className="text-xs text-muted-foreground">{((c.value / summary.expenses) * 100).toFixed(1)}%</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="contas" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Movimentação por Conta</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nome</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead className="text-right">Entradas</TableHead>
                        <TableHead className="text-right">Saídas</TableHead>
                        <TableHead className="text-right">Saldo do Período</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {accountData.map((a) => (
                        <TableRow key={a.name}>
                          <TableCell className="font-medium">{a.name}</TableCell>
                          <TableCell>{a.type}</TableCell>
                          <TableCell className="text-right text-emerald-600">{formatCurrency(a.income)}</TableCell>
                          <TableCell className="text-right text-rose-600">{formatCurrency(a.expenses)}</TableCell>
                          <TableCell className={`text-right font-bold ${a.balance >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                            {formatCurrency(a.balance)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pessoa" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Gastos por Pessoa</CardTitle>
                  <CardDescription>Distribuição de despesas no modo casal</CardDescription>
                </CardHeader>
                <CardContent>
                  <ComparisonBarChart data={personData} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Resumo por Pessoa</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    {personData.map((p) => (
                      <div key={p.name} className="p-4 rounded-xl border bg-muted/30">
                        <h4 className="font-bold mb-2 flex items-center gap-2">
                          <Users className="h-4 w-4 text-primary" />
                          {p.name}
                        </h4>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-muted-foreground">Receitas</p>
                            <p className="font-semibold text-emerald-600">{formatCurrency(p.income)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Despesas</p>
                            <p className="font-semibold text-rose-600">{formatCurrency(p.expenses)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="cartao" className="space-y-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {creditCards.map(card => {
                const transactionsCard = transactions.filter(t => t.credit_card_id === card.id);
                const currentInvoiceTotal = transactionsCard.reduce((s, t) => s + Number(t.amount), 0);
                
                return (
                  <Card key={card.id}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="flex items-center gap-2">
                          <CreditCard className="h-5 w-5 text-primary" />
                          {card.name}
                        </CardTitle>
                        <Badge variant="outline">Dia Fech: {card.closing_day}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4 pt-4">
                        <div className="flex justify-between items-end border-b pb-4">
                          <div>
                            <p className="text-sm text-muted-foreground">Fatura Selecionada</p>
                            <h3 className="text-2xl font-bold">{formatCurrency(currentInvoiceTotal)}</h3>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-muted-foreground">Limite</p>
                            <p className="font-medium">{formatCurrency(card.limit_amount)}</p>
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          <p className="text-sm font-semibold">Parcelamentos Ativos</p>
                          <div className="space-y-1">
                            {transactionsCard.filter(t => t.installments > 1).map(t => (
                              <div key={t.id} className="text-xs flex justify-between">
                                <span>{t.description} ({t.installment_number}/{t.installments})</span>
                                <span>{formatCurrency(t.amount)}</span>
                              </div>
                            ))}
                            {transactionsCard.filter(t => t.installments > 1).length === 0 && (
                              <p className="text-xs text-muted-foreground">Nenhum parcelamento ativo neste período.</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="viagens" className="space-y-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {trips.map(trip => {
                const tripTxs = transactions.filter(t => t.trip_id === trip.id);
                const total = tripTxs.reduce((s, t) => s + Number(t.amount), 0);
                const count = tripTxs.length;
                
                const catsGrouped = tripTxs.reduce((acc: any, t) => {
                  const name = t.category?.name || "Outros";
                  acc[name] = (acc[name] || 0) + Number(t.amount);
                  return acc;
                }, {});

                return (
                  <Card key={trip.id} className="overflow-hidden border-0 shadow-soft">
                    <div className="h-2 bg-primary" />
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Plane className="h-5 w-5 text-primary" />
                        {trip.name}
                      </CardTitle>
                      {trip.start_date && (
                        <CardDescription>
                          {format(new Date(trip.start_date), "dd/MM/yy")} 
                          {trip.end_date && ` - ${format(new Date(trip.end_date), "dd/MM/yy")}`}
                        </CardDescription>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex justify-between items-end border-b pb-4">
                        <div>
                          <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Total Gasto</p>
                          <h3 className="text-2xl font-black text-primary">{formatCurrency(total)}</h3>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Lançamentos</p>
                          <p className="font-bold text-lg">{count}</p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Maiores Gastos</p>
                        <div className="space-y-2">
                          {Object.entries(catsGrouped)
                            .sort(([, a]: any, [, b]: any) => b - a)
                            .slice(0, 3)
                            .map(([name, val]: any) => (
                              <div key={name} className="flex justify-between items-center bg-muted/30 p-2 rounded-lg">
                                <span className="text-xs font-medium">{name}</span>
                                <span className="text-xs font-bold">{formatCurrency(val)}</span>
                              </div>
                            ))}
                          {Object.keys(catsGrouped).length === 0 && (
                            <p className="text-xs text-muted-foreground italic">Nenhum gasto vinculado.</p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              {trips.length === 0 && (
                <div className="col-span-full py-20 text-center">
                  <Plane className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                  <p className="text-muted-foreground">Nenhuma viagem cadastrada ainda.</p>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="recorrencia" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Impacto Mensal de Recorrências</CardTitle>
                <CardDescription>Seus gastos e ganhos fixos</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h4 className="font-bold flex items-center gap-2 text-emerald-600">
                      <TrendingUp className="h-4 w-4" />
                      Receitas Recorrentes
                    </h4>
                    {recurringTx.filter((r: any) => r.type === "income" && r.active).map((r: any) => (
                      <div key={r.id} className="flex justify-between border-b pb-2">
                        <span>{r.description} <span className="text-xs text-muted-foreground">({r.frequency})</span></span>
                        <span className="font-semibold">{formatCurrency(r.amount)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-4">
                    <h4 className="font-bold flex items-center gap-2 text-rose-600">
                      <TrendingDown className="h-4 w-4" />
                      Despesas Fixas
                    </h4>
                    {recurringTx.filter((r: any) => r.type === "expense" && r.active).map((r: any) => (
                      <div key={r.id} className="flex justify-between border-b pb-2">
                        <span>{r.description} <span className="text-xs text-muted-foreground">({r.frequency})</span></span>
                        <span className="font-semibold">{formatCurrency(r.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
};

export default Reports;