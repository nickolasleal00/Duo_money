import { useQuery } from "@tanstack/react-query";
import { 
  History, 
  Search, 
  Filter, 
  Activity,
  User,
  Shield,
  RefreshCw
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function AdminLogs() {
  const { data: logs, isLoading, refetch } = useQuery({
    queryKey: ["admin-audit-logs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("admin_audit_logs")
        .select(`
          *,
          profiles:admin_id (
            full_name
          )
        `)
        .order("created_at", { ascending: false })
        .limit(100);
      
      if (error) throw error;
      return data;
    }
  });

  const getActionBadge = (action: string) => {
    const act = action.toUpperCase();
    if (act.includes("DELETE") || act.includes("SUSPEND")) return <Badge variant="destructive">{action}</Badge>;
    if (act.includes("UPDATE") || act.includes("EDIT") || act.includes("ROLE")) return <Badge className="bg-amber-500">{action}</Badge>;
    if (act.includes("LOGIN") || act.includes("AUTH")) return <Badge className="bg-blue-500">{action}</Badge>;
    if (act.includes("CREATE") || act.includes("INSERT")) return <Badge className="bg-green-600">{action}</Badge>;
    return <Badge variant="outline">{action}</Badge>;
  };

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <RefreshCw className="w-8 h-8 animate-spin text-primary" />
      <p className="text-muted-foreground font-medium">Carregando logs de auditoria...</p>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <History className="w-8 h-8 text-primary" />
            Logs de Auditoria
          </h1>
          <p className="text-muted-foreground">Rastreabilidade completa de ações administrativas.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Pesquisar logs..."
              className="pl-8 w-[300px]"
            />
          </div>
          <Button variant="outline" size="icon" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="bg-card rounded-lg border border-border shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-[180px]">Data/Hora</TableHead>
              <TableHead>Administrador</TableHead>
              <TableHead>Ação</TableHead>
              <TableHead>Alvo</TableHead>
              <TableHead>Detalhes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs?.map((log) => (
              <TableRow key={log.id} className="hover:bg-muted/30 transition-colors">
                <TableCell className="whitespace-nowrap">
                  <div className="flex flex-col">
                    <span className="font-medium text-xs">
                      {format(new Date(log.created_at!), "dd/MM/yyyy", { locale: ptBR })}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {format(new Date(log.created_at!), "HH:mm:ss")}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                      {(log.profiles as any)?.full_name?.charAt(0) || "A"}
                    </div>
                    <span className="text-sm font-medium">{(log.profiles as any)?.full_name || "Sistema"}</span>
                  </div>
                </TableCell>
                <TableCell>{getActionBadge(log.action)}</TableCell>
                <TableCell>
                  <div className="flex flex-col text-xs">
                    <span className="font-semibold text-foreground/80">{(log as any).target_table || (log as any).target_type || "-"}</span>
                    <span className="text-[10px] text-muted-foreground font-mono">{log.target_id || "-"}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="max-w-[300px] text-[10px] font-mono bg-muted/50 p-1.5 rounded border border-border overflow-hidden text-ellipsis">
                    {JSON.stringify(log.details) === "{}" || !log.details ? "Sem metadados" : JSON.stringify(log.details)}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {logs?.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-20 text-muted-foreground italic">
                  <Activity className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  Nenhuma atividade administrativa registrada ainda.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}