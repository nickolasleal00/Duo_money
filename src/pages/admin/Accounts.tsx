import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Search, 
  MoreHorizontal, 
  Wallet, 
  Trash2, 
  PauseCircle,
  PlayCircle,
  Building2,
  Calendar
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
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function AdminAccounts() {
  const queryClient = useQueryClient();
  const { data: accounts, isLoading } = useQuery({
    queryKey: ["admin-accounts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bank_accounts")
        .select(`
          *,
          profiles (
            full_name
          )
        `)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data;
    }
  });

  const toggleSuspensionMutation = useMutation({
    mutationFn: async ({ id, is_suspended }: { id: string, is_suspended: boolean }) => {
      const { error } = await supabase
        .from("bank_accounts")
        .update({ is_suspended } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-accounts"] });
      toast.success("Status da conta atualizado");
    }
  });

  const deleteAccountMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("bank_accounts")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-accounts"] });
      toast.success("Conta removida do sistema");
    }
  });

  if (isLoading) return <div>Carregando contas...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gestão de Contas</h1>
          <p className="text-muted-foreground">Monitoramento global de todas as contas financeiras.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Buscar por nome da conta..."
              className="pl-8 w-[300px]"
            />
          </div>
        </div>
      </div>

      <div className="bg-card rounded-lg border border-border shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Conta</TableHead>
              <TableHead>Proprietário</TableHead>
              <TableHead>Saldo</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Criação</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts?.map((account) => (
              <TableRow key={account.id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium">{account.name}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <span className="text-sm">{(account.profiles as any)?.full_name || "N/A"}</span>
                </TableCell>
                <TableCell>
                  <span className="font-mono">
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(account.initial_balance || 0))}
                  </span>
                </TableCell>
                <TableCell>
                  {(account as any).is_suspended ? (
                    <Badge variant="destructive">Suspensa</Badge>
                  ) : (
                    <Badge className="bg-green-500">Ativa</Badge>
                  )}
                </TableCell>
                <TableCell>
                  <span className="text-xs flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {format(new Date(account.created_at!), "dd/MM/yyyy", { locale: ptBR })}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-[180px]">
                      <DropdownMenuLabel>Ações</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      
                      {(account as any).is_suspended ? (
                        <DropdownMenuItem onClick={() => toggleSuspensionMutation.mutate({ id: account.id, is_suspended: false })}>
                          <PlayCircle className="mr-2 h-4 w-4" /> Reativar Conta
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onClick={() => toggleSuspensionMutation.mutate({ id: account.id, is_suspended: true })}>
                          <PauseCircle className="mr-2 h-4 w-4" /> Suspender Conta
                        </DropdownMenuItem>
                      )}
                      
                      <DropdownMenuItem 
                        className="text-destructive"
                        onClick={() => {
                          if (confirm("Tem certeza que deseja deletar esta conta? Esta ação é irreversível.")) {
                            deleteAccountMutation.mutate(account.id);
                          }
                        }}
                      >
                        <Trash2 className="mr-2 h-4 w-4" /> Deletar Conta
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
