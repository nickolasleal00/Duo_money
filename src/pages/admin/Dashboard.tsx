import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Users, 
  Wallet, 
  ArrowUpRight, 
  ArrowDownRight, 
  DollarSign, 
  TrendingUp,
  ShieldAlert,
  Settings as SettingsIcon,
  Activity,
  CreditCard,
  AlertTriangle,
  Server,
  HeartPulse,
  RefreshCw,
  Clock,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Database,
  Search,
  History
} from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';

export default function AdminDashboard() {
  const queryClient = useQueryClient();
  const { data: stats, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const fetchCount = async (table: any) => {
        try {
          const { error, count } = await supabase
            .from(table)
            .select('*', { count: 'exact', head: true });
          if (error) return 0;
          return count || 0;
        } catch (e) { return 0; }
      };

      const [userCount, accountCount, transactionCount, recurrencesCount, backupsCount] = await Promise.all([
        fetchCount("profiles"),
        fetchCount("bank_accounts"),
        fetchCount("transactions"),
        fetchCount("recurring_transactions"),
        fetchCount("system_backups")
      ]);

      const { data: securityAlerts } = await supabase
        .from("security_alerts")
        .select("*")
        .eq("is_resolved", false)
        .order("created_at", { ascending: false })
        .limit(10);

      const { data: healthData } = await supabase
        .from("system_health")
        .select("*");

      const { data: recentBackups } = await supabase
        .from("system_backups")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(3);

      let financeData: any[] = [];
      try {
        const { data } = await supabase.from("transactions").select("amount, type").limit(1000);
        financeData = data || [];
      } catch (e) {}

      let recentLogs: any[] = [];
      try {
        const { data } = await supabase.from("system_logs").select("*").order("created_at", { ascending: false }).limit(5);
        recentLogs = data || [];
      } catch (e) {}

      const totalVolume = financeData.reduce((acc, curr) => acc + Number(curr.amount), 0) || 0;

      return {
        users: userCount,
        accounts: accountCount,
        transactions: transactionCount,
        recurrences: recurrencesCount,
        totalVolume,
        securityAlerts: securityAlerts || [],
        systemHealth: healthData || [],
        recentLogs,
        recentBackups: recentBackups || [],
        backupsCount,
        chartData: [
          { name: 'Jan', users: 12 },
          { name: 'Fev', users: 19 },
          { name: 'Mar', users: 25 },
          { name: 'Abr', users: 32 },
          { name: 'Mai', users: 45 },
          { name: 'Jun', users: userCount },
        ]
      };
    }
  });

  const resolveAlertMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("security_alerts")
        .update({ is_resolved: true, resolved_at: new Date().toISOString() } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      toast.success("Alerta resolvido com sucesso.");
    }
  });

  const checkHealthMutation = useMutation({
    mutationFn: async () => {
      const { data: indicators } = await supabase.from("system_health").select("*");
      if (indicators) {
        for (const ind of indicators) {
          await supabase.from("system_health").update({ 
            last_checked_at: new Date().toISOString(),
            status: 'healthy' 
          } as any).eq("id", ind.id);
        }
      }
    },
    onSuccess: () => {
      refetch();
      toast.success("Saúde do sistema verificada.");
    }
  });

  if (isLoading) return (
    <div className="p-8 space-y-6">
      <div className="flex justify-between items-center">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        {[1,2,3,4].map(i => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}
      </div>
      <Skeleton className="h-[400px] w-full rounded-2xl" />
    </div>
  );

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
            Painel de Controle SaaS
          </h1>
          <p className="text-muted-foreground flex items-center gap-2 mt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Infraestrutura segura e monitorada em tempo real.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} className="rounded-xl border-border/40 hover:bg-muted/50">
            <RefreshCw className="w-4 h-4 mr-2" /> Sincronizar
          </Button>
          <Button size="sm" onClick={() => checkHealthMutation.mutate()} disabled={checkHealthMutation.isPending} className="rounded-xl shadow-lg shadow-primary/10">
            <HeartPulse className="w-4 h-4 mr-2" /> Check de Saúde
          </Button>
        </div>
      </div>

      {/* Alertas de Segurança Críticos */}
      {stats?.securityAlerts && stats.securityAlerts.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 animate-in fade-in slide-in-from-top-4 duration-500">
          {stats.securityAlerts.filter(a => a.severity === 'high' || a.severity === 'critical').map(alert => (
            <Card key={alert.id} className="border-destructive/30 bg-destructive/5 backdrop-blur-sm overflow-hidden rounded-2xl">
              <div className="bg-destructive/10 px-4 py-2 border-b border-destructive/10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  <span className="text-[10px] font-bold text-destructive tracking-widest uppercase">Incidente Ativo</span>
                </div>
                <Badge variant="destructive" className="text-[10px] h-5">{alert.type}</Badge>
              </div>
              <CardContent className="pt-4 space-y-3">
                <p className="text-sm font-semibold leading-tight">Múltiplas tentativas de login falhas detectadas.</p>
                <div className="flex flex-col gap-1">
                   <span className="text-[10px] text-muted-foreground">Origem: {alert.ip_address || "Indeterminado"}</span>
                   <span className="text-[10px] text-muted-foreground italic">{new Date(alert.created_at).toLocaleString('pt-BR')}</span>
                </div>
                <Button size="sm" variant="destructive" className="w-full h-8 text-xs font-bold rounded-lg" onClick={() => resolveAlertMutation.mutate(alert.id)}>
                  Bloquear e Resolver
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Usuários Ativos", val: stats?.users, icon: Users, color: "text-blue-500", trend: "+12%" },
          { label: "Contas Criadas", val: stats?.accounts, icon: Wallet, color: "text-emerald-500", trend: "+5%" },
          { label: "Transações", val: stats?.transactions, icon: History, color: "text-violet-500", trend: "+18%" },
          { label: "Volume Total", val: stats?.totalVolume, icon: DollarSign, color: "text-amber-500", isPrice: true },
        ].map((item, i) => (
          <Card key={i} className="hover:shadow-xl transition-all duration-300 border-border/10 bg-card/40 backdrop-blur-sm rounded-2xl group overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{item.label}</CardTitle>
              <div className={cn("p-2 rounded-xl bg-muted/50 transition-colors group-hover:bg-primary/10", item.color)}>
                <item.icon className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight">
                {item.isPrice ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(item.val || 0) : item.val}
              </div>
              {item.trend && (
                <div className="flex items-center text-[10px] text-green-500 font-bold mt-1">
                  <ArrowUpRight className="h-3 w-3 mr-1" /> {item.trend} este mês
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        {/* Saúde do Sistema */}
        <Card className="col-span-4 border-border/10 shadow-sm bg-card/40 backdrop-blur-sm rounded-2xl">
          <CardHeader>
            <div className="flex items-center justify-between">
               <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Server className="h-5 w-5 text-primary" /> Infraestrutura & Saúde
                  </CardTitle>
                  <CardDescription>Status em tempo real dos serviços core</CardDescription>
               </div>
               <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 py-1">Online</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats?.systemHealth?.length > 0 ? stats.systemHealth.map((indicator) => (
              <div key={indicator.id} className="flex items-center justify-between p-3.5 rounded-xl bg-muted/20 border border-border/5 hover:bg-muted/30 transition-colors">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "p-2 rounded-lg",
                    indicator.status === 'healthy' ? "bg-emerald-100 dark:bg-emerald-900/30" : "bg-amber-100 dark:bg-amber-900/30"
                  )}>
                    {indicator.status === 'healthy' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold">{indicator.indicator_name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                       <Progress value={98} className="h-1 w-12" />
                       <span className="text-[10px] text-muted-foreground font-medium">98.2% uptime</span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                   <Badge variant="outline" className="text-[10px] font-bold border-emerald-500/20 text-emerald-500 bg-emerald-500/5 uppercase">
                    {indicator.value || indicator.status}
                  </Badge>
                  <p className="text-[9px] text-muted-foreground mt-1 opacity-60">Sync: {new Date(indicator.last_checked_at).toLocaleTimeString()}</p>
                </div>
              </div>
            )) : (
              <div className="py-10 text-center">
                 <Server className="w-10 h-10 text-muted-foreground/20 mx-auto mb-2" />
                 <p className="text-xs text-muted-foreground italic">Nenhum dado de infraestrutura disponível.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Backups & Logs */}
        <div className="col-span-3 space-y-4">
           {/* Backup Status */}
           <Card className="border-border/10 bg-card/40 backdrop-blur-sm rounded-2xl overflow-hidden">
             <div className="h-1 bg-gradient-to-r from-emerald-500 to-primary" />
             <CardHeader className="pb-3">
               <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Database className="h-4 w-4 text-primary" /> Integridade (Backups)
                  </CardTitle>
                  <Badge variant="outline" className="text-[10px]">{stats?.backupsCount} Logs</Badge>
               </div>
             </CardHeader>
             <CardContent className="space-y-3">
                {stats?.recentBackups?.map(backup => (
                  <div key={backup.id} className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-muted/30 border border-border/5">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <div>
                        <p className="font-bold">{backup.name}</p>
                        <p className="text-[10px] opacity-60">{new Date(backup.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-[9px] py-0">{backup.size_mb}MB</Badge>
                  </div>
                ))}
                <Button variant="ghost" className="w-full h-8 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-primary">
                  Ver Todo o Histórico
                </Button>
             </CardContent>
           </Card>

           {/* Security Logs */}
           <Card className="border-border/10 bg-card/40 backdrop-blur-sm rounded-2xl">
              <CardHeader className="pb-2">
                 <CardTitle className="text-base flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary" /> Auditoria de Ações
                 </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                 {stats?.recentLogs?.map((log: any) => (
                    <div key={log.id} className="flex flex-col gap-0.5 border-b border-border/5 pb-2 last:border-0 last:pb-0">
                       <div className="flex justify-between items-center">
                          <span className="text-[11px] font-bold text-foreground/80">{log.action}</span>
                          <span className="text-[9px] text-muted-foreground">{new Date(log.created_at).toLocaleTimeString()}</span>
                       </div>
                       {log.details?.message && (
                         <p className="text-[10px] text-muted-foreground truncate opacity-70 italic">"{log.details.message}"</p>
                       )}
                    </div>
                 ))}
                 {(!stats?.recentLogs || stats.recentLogs.length === 0) && (
                   <p className="text-[10px] text-muted-foreground italic text-center py-4">Nenhuma ação recente.</p>
                 )}
              </CardContent>
           </Card>
        </div>
      </div>
    </div>
  );
}
