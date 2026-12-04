import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Search, 
  MoreHorizontal, 
  UserCog, 
  UserMinus, 
  ShieldCheck,
  Ban,
  Mail,
  Calendar,
  ShieldAlert,
  KeyRound,
  CheckCircle2,
  XCircle,
  RefreshCcw,
  Loader2
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getAccessInfo } from "@/lib/subscription";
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
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function AdminUsers() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [resettingUser, setResettingUser] = useState<string | null>(null);

  const { data: users, isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const { data: profiles, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
      
      if (profileError) throw profileError;
      return profiles;
    }
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ id, role }: { id: string, role: string }) => {
      const { error } = await supabase
        .from("profiles")
        .update({ role } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success("Permissão atualizada com sucesso");
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string, status: string }) => {
      const { error } = await supabase
        .from("profiles")
        .update({ status } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success("Status do usuário atualizado");
    }
  });

  const updateAccess = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: Record<string, unknown> }) => {
      const { error } = await supabase.from("profiles").update(values as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success("Acesso atualizado");
    },
    onError: (e: any) => toast.error("Erro ao atualizar acesso: " + e.message),
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/perfil`,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("E-mail de redefinição de senha enviado!");
      setResettingUser(null);
    },
    onError: (error: any) => {
      toast.error("Erro ao resetar senha: " + error.message);
    }
  });

  const filteredUsers = users?.filter(user => 
    user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "admin": return <Badge variant="destructive" className="gap-1"><ShieldAlert className="w-3 h-3" /> Admin</Badge>;
      case "owner": return <Badge variant="default">Proprietário</Badge>;
      case "educator": return <Badge variant="secondary">Educador</Badge>;
      default: return <Badge variant="outline">Membro</Badge>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active": return <Badge className="bg-green-500 gap-1"><CheckCircle2 className="w-3 h-3" /> Ativo</Badge>;
      case "inactive": return <Badge variant="secondary" className="gap-1"><XCircle className="w-3 h-3" /> Inativo</Badge>;
      case "suspended": return <Badge variant="destructive" className="gap-1"><Ban className="w-3 h-3" /> Suspenso</Badge>;
      default: return <Badge variant="outline">{status || 'Ativo'}</Badge>;
    }
  };

  if (isLoading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gestão de Usuários</h1>
          <p className="text-muted-foreground">Administre as contas, permissões e segurança da plataforma.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Buscar por nome ou email..."
              className="pl-8 w-[300px]"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Button variant="outline" size="icon" aria-label="Atualizar usuários" title="Atualizar usuários" onClick={() => queryClient.invalidateQueries({ queryKey: ["admin-users"] })}>
            <RefreshCcw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="bg-card rounded-lg border border-border shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Usuário</TableHead>
              <TableHead className="whitespace-nowrap">Último acesso</TableHead>
              <TableHead>Plano</TableHead>
              <TableHead>Tempo de uso</TableHead>
              <TableHead>Acesso</TableHead>
              <TableHead>Papel</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Criação</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUsers?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-10 text-muted-foreground">
                  Nenhum usuário encontrado.
                </TableCell>
              </TableRow>
            ) : filteredUsers?.map((user) => (
              <TableRow key={user.id} className="hover:bg-muted/30 transition-colors">
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-semibold text-sm">{user.full_name || "Sem nome"}</span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1 break-all">
                      <Mail className="w-3 h-3" /> {user.email || "Sem e-mail"}
                    </span>
                  </div>
                </TableCell>
                {(() => {
                  const lastAccess = user.last_login_at ? new Date(user.last_login_at) : null;
                  return (
                    <TableCell className="whitespace-nowrap">
                      {lastAccess && !Number.isNaN(lastAccess.getTime()) ? (
                        <time dateTime={user.last_login_at ?? undefined} className="text-xs">
                          <span className="block">{format(lastAccess, "dd/MM/yyyy", { locale: ptBR })}</span>
                          <span className="block text-muted-foreground">{format(lastAccess, "HH:mm", { locale: ptBR })}</span>
                        </time>
                      ) : <span className="text-xs text-muted-foreground">Sem registro</span>}
                    </TableCell>
                  );
                })()}
                {(() => {
                  const a = getAccessInfo(user as any);
                  return (
                    <>
                      <TableCell>
                        <Badge variant={a.paid ? "default" : "secondary"}>{a.paid ? "Pago" : "Gratuito"}</Badge>
                        <div className="text-xs text-muted-foreground mt-1">{a.planLabel}</div>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs font-medium">{a.usageLabel}</div>
                        <div className="text-xs text-muted-foreground">Usa há {a.daysOnPlatform} dia(s)</div>
                      </TableCell>
                      <TableCell>
                        {a.allowed
                          ? <Badge variant="outline" className="gap-1 border-primary text-primary"><CheckCircle2 className="w-3 h-3" /> Liberado</Badge>
                          : <Badge variant="destructive" className="gap-1"><Ban className="w-3 h-3" /> Bloqueado</Badge>}
                        {(user as any).access_override !== "auto" && (
                          <div className="text-[10px] text-muted-foreground mt-1">Manual</div>
                        )}
                      </TableCell>
                    </>
                  );
                })()}
                <TableCell>{getRoleBadge(user.role || "")}</TableCell>
                <TableCell>{getStatusBadge((user as any).status)}</TableCell>
                <TableCell>
                  <span className="text-xs flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {user.created_at ? format(new Date(user.created_at), "dd/MM/yyyy", { locale: ptBR }) : "-"}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="hover:bg-muted">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-[220px]">
                      <DropdownMenuLabel>Ações Administrativas</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      
                      <DropdownMenuItem onClick={() => updateRoleMutation.mutate({ id: user.id, role: user.role === 'admin' ? 'owner' : 'admin' })}>
                        <ShieldCheck className="mr-2 h-4 w-4" /> 
                        {user.role === 'admin' ? 'Remover Admin' : 'Tornar Admin'}
                      </DropdownMenuItem>
                      
                      <DropdownMenuItem onClick={() => updateRoleMutation.mutate({ id: user.id, role: 'educator' })}>
                        <UserCog className="mr-2 h-4 w-4" /> Tornar Educador
                      </DropdownMenuItem>
                      
                      <DropdownMenuItem onClick={() => setResettingUser(user.email)}>
                        <KeyRound className="mr-2 h-4 w-4" /> Resetar Senha
                      </DropdownMenuItem>
                      
                      <DropdownMenuSeparator />
                      
                      {(user as any).status !== 'inactive' ? (
                        <DropdownMenuItem 
                          className="text-yellow-600"
                          onClick={() => updateStatusMutation.mutate({ id: user.id, status: 'inactive' })}
                        >
                          <UserMinus className="mr-2 h-4 w-4" /> Desativar Conta
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem 
                          className="text-green-600"
                          onClick={() => updateStatusMutation.mutate({ id: user.id, status: 'active' })}
                        >
                          <UserCog className="mr-2 h-4 w-4" /> Reativar Conta
                        </DropdownMenuItem>
                      )}
                      
                      <DropdownMenuItem 
                        className="text-destructive font-semibold"
                        onClick={() => updateStatusMutation.mutate({ id: user.id, status: 'suspended' })}
                      >
                        <Ban className="mr-2 h-4 w-4" /> Suspender
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel>Acesso ao app</DropdownMenuLabel>
                      <DropdownMenuItem onClick={() => updateAccess.mutate({ id: user.id, values: { access_override: "allowed" } })}>
                        <CheckCircle2 className="mr-2 h-4 w-4" /> Liberar manualmente
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => updateAccess.mutate({ id: user.id, values: { access_override: "blocked" } })}>
                        <Ban className="mr-2 h-4 w-4" /> Bloquear acesso
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => updateAccess.mutate({ id: user.id, values: { access_override: "auto" } })}>
                        <RefreshCcw className="mr-2 h-4 w-4" /> Seguir regra automática
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => {
                        const base = Math.max(Date.now(), new Date((user as any).trial_ends_at || Date.now()).getTime());
                        updateAccess.mutate({ id: user.id, values: { plan_type: "free_trial", trial_ends_at: new Date(base + 7 * 86400000).toISOString() } });
                      }}>
                        <Calendar className="mr-2 h-4 w-4" /> Estender teste +7 dias
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => updateAccess.mutate({ id: user.id, values: { plan_type: "courtesy", access_override: "auto" } })}>
                        <ShieldCheck className="mr-2 h-4 w-4" /> Marcar como cortesia
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={!!resettingUser} onOpenChange={() => setResettingUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Resetar Senha?</AlertDialogTitle>
            <AlertDialogDescription>
              Isso enviará um e-mail para <strong>{resettingUser}</strong> com um link para criar uma nova senha.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => resettingUser && resetPasswordMutation.mutate(resettingUser)}>
              Enviar E-mail
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
