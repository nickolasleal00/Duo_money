import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Bell, 
  Send, 
  Trash2, 
  Users, 
  Info, 
  AlertTriangle,
  CheckCircle2,
  Plus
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useState } from "react";

export default function AdminNotifications() {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [newNotif, setNewNotif] = useState({
    title: "",
    content: "",
    type: "info",
    target_role: "all"
  });

  const { data: notifications, isLoading } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data;
    }
  });

  const createNotifMutation = useMutation({
    mutationFn: async (payload: typeof newNotif) => {
      const { error } = await supabase
        .from("notifications")
        .insert([payload]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
      toast.success("Notificação enviada com sucesso!");
      setIsOpen(false);
      setNewNotif({ title: "", content: "", type: "info", target_role: "all" });
    }
  });

  const deleteNotifMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
      toast.success("Notificação removida");
    }
  });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "info": return <Info className="w-4 h-4 text-blue-500" />;
      case "alert": return <AlertTriangle className="w-4 h-4 text-red-500" />;
      case "warning": return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case "success": return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      default: return <Info className="w-4 h-4" />;
    }
  };

  if (isLoading) return <div>Carregando notificações...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Bell className="w-8 h-8 text-primary" />
            Notificações Globais
          </h1>
          <p className="text-muted-foreground">Envie comunicados e alertas para grupos de usuários.</p>
        </div>
        
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              Nova Notificação
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Notificação</DialogTitle>
              <DialogDescription>
                Esta mensagem será visível para os usuários selecionados no painel deles.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Título</label>
                <Input 
                  placeholder="Ex: Manutenção agendada" 
                  value={newNotif.title}
                  onChange={(e) => setNewNotif({...newNotif, title: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Conteúdo</label>
                <Textarea 
                  placeholder="Descreva o comunicado..." 
                  value={newNotif.content}
                  onChange={(e) => setNewNotif({...newNotif, content: e.target.value})}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Tipo</label>
                  <Select 
                    value={newNotif.type} 
                    onValueChange={(v) => setNewNotif({...newNotif, type: v})}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="info">Informação</SelectItem>
                      <SelectItem value="warning">Aviso</SelectItem>
                      <SelectItem value="alert">Crítico</SelectItem>
                      <SelectItem value="success">Sucesso</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Destinatários</label>
                  <Select 
                    value={newNotif.target_role} 
                    onValueChange={(v) => setNewNotif({...newNotif, target_role: v})}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      <SelectItem value="owner">Proprietários</SelectItem>
                      <SelectItem value="educator">Educadores</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsOpen(false)}>Cancelar</Button>
              <Button onClick={() => createNotifMutation.mutate(newNotif)}>
                <Send className="w-4 h-4 mr-2" />
                Enviar Agora
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-card rounded-lg border border-border shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12"></TableHead>
              <TableHead>Título</TableHead>
              <TableHead>Público</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Enviado em</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {notifications?.map((notif) => (
              <TableRow key={notif.id}>
                <TableCell>{getTypeIcon(notif.type!)}</TableCell>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-medium">{notif.title}</span>
                    <span className="text-xs text-muted-foreground truncate max-w-[400px]">
                      {notif.content}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="flex items-center gap-1 w-fit">
                    <Users className="w-3 h-3" />
                    {notif.target_role === 'all' ? 'Todos' : notif.target_role}
                  </Badge>
                </TableCell>
                <TableCell>
                  {notif.is_active ? (
                    <Badge className="bg-green-500">Ativa</Badge>
                  ) : (
                    <Badge variant="secondary">Expirada</Badge>
                  )}
                </TableCell>
                <TableCell className="text-xs">
                  {new Date(notif.created_at!).toLocaleDateString('pt-BR')}
                </TableCell>
                <TableCell className="text-right">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => deleteNotifMutation.mutate(notif.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {notifications?.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                  Nenhuma notificação enviada ainda.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
