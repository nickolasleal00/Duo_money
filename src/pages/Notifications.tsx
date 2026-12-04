import { useState, useMemo } from "react";
import { useNotifications, UserNotification } from "@/hooks/useNotifications";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { 
  Bell, 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  Clock, 
  MoreHorizontal, 
  Pause, 
  Play, 
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  AlertCircle
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { format, isSameDay, parseISO, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const NotificationsPage = () => {
  const navigate = useNavigate();
  const { notifications = [], isLoading, updateNotification } = useNotifications();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [editingNotification, setEditingNotification] = useState<UserNotification | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");

  const filteredNotifications = useMemo(() => {
    return notifications.filter(n => {
      const matchesSearch = n.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           n.message.toLowerCase().includes(searchQuery.toLowerCase());
      
      if (!selectedDate) return matchesSearch;
      
      const notifDate = n.scheduled_at ? parseISO(n.scheduled_at) : parseISO(n.created_at);
      return matchesSearch && isSameDay(notifDate, selectedDate);
    });
  }, [notifications, searchQuery, selectedDate]);

  const allNotificationsGrouped = useMemo(() => {
    // Group all by status or something else if needed, but for the "previous/next" request:
    const upcoming = notifications.filter(n => n.status === 'pending').sort((a, b) => 
      new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
    );
    const past = notifications.filter(n => n.status !== 'pending').sort((a, b) => 
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    return { upcoming, past };
  }, [notifications]);

  const handlePauseResume = (notif: UserNotification) => {
    const newStatus = notif.status === 'paused' ? 'pending' : 'paused';
    updateNotification.mutate({ id: notif.id, status: newStatus });
  };

  const handleReschedule = () => {
    if (editingNotification && rescheduleDate) {
      updateNotification.mutate({ 
        id: editingNotification.id, 
        scheduled_at: new Date(rescheduleDate).toISOString(),
        status: 'pending'
      });
      setEditingNotification(null);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'sent': return <CheckCircle2 className="w-4 h-4 text-income" />;
      case 'pending': return <Clock className="w-4 h-4 text-primary" />;
      case 'paused': return <Pause className="w-4 h-4 text-warning" />;
      case 'cancelled': return <XCircle className="w-4 h-4 text-expense" />;
      default: return <AlertCircle className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'sent': return 'Enviada';
      case 'pending': return 'Agendada';
      case 'paused': return 'Pausada';
      case 'cancelled': return 'Cancelada';
      default: return status;
    }
  };

  return (
    <div className="container max-w-4xl mx-auto py-6 space-y-6 pb-24">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ChevronLeft className="w-6 h-6" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Gerenciar Notificações</h1>
          <p className="text-sm text-muted-foreground">Calendário e histórico de alertas</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-4">
          <Card className="p-4 border-0 shadow-soft">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={setSelectedDate}
              locale={ptBR}
              className="rounded-md"
            />
          </Card>
          
          <Card className="p-4 border-0 shadow-soft space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Search className="w-4 h-4 text-muted-foreground" />
              <span>Buscar</span>
            </div>
            <Input 
              placeholder="Ex: Aluguel, Cartão..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9"
            />
            <Button 
              variant="outline" 
              className="w-full text-xs h-8" 
              onClick={() => {
                setSelectedDate(undefined);
                setSearchQuery("");
              }}
            >
              Limpar Filtros
            </Button>
          </Card>
        </div>

        <div className="md:col-span-2 space-y-6">
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                {selectedDate ? (
                  <>
                    <CalendarIcon className="w-5 h-5 text-primary" />
                    {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}
                  </>
                ) : (
                  <>
                    <Bell className="w-5 h-5 text-primary" />
                    Todas as Notificações
                  </>
                )}
              </h2>
              <Badge variant="secondary">{filteredNotifications.length} itens</Badge>
            </div>

            {isLoading ? (
              <div className="flex justify-center py-12">
                <RefreshCw className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : filteredNotifications.length > 0 ? (
              <div className="space-y-3">
                {filteredNotifications.map((notif) => (
                  <Card key={notif.id} className={cn(
                    "p-4 border-0 shadow-soft transition-all hover:translate-x-1",
                    notif.status === 'paused' && "opacity-60"
                  )}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="mt-1">
                          {getStatusIcon(notif.status)}
                        </div>
                        <div>
                          <h4 className="font-bold text-sm">{notif.title}</h4>
                          <p className="text-xs text-muted-foreground mt-1">{notif.message}</p>
                          <div className="flex items-center gap-3 mt-3">
                            <span className="text-[10px] font-medium text-muted-foreground flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {format(parseISO(notif.scheduled_at || notif.created_at), "HH:mm")}
                            </span>
                            <Badge variant="outline" className="text-[9px] h-4 px-1.5 font-normal">
                              {getStatusLabel(notif.status)}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => {
                            setEditingNotification(notif);
                            setRescheduleDate(notif.scheduled_at?.split('T')[0] || "");
                          }}>
                            <RefreshCw className="w-4 h-4 mr-2" /> Reagendar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handlePauseResume(notif)}>
                            {notif.status === 'paused' ? (
                              <><Play className="w-4 h-4 mr-2" /> Retomar</>
                            ) : (
                              <><Pause className="w-4 h-4 mr-2" /> Pausar</>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            className="text-expense"
                            onClick={() => updateNotification.mutate({ id: notif.id, status: 'cancelled' })}
                          >
                            <XCircle className="w-4 h-4 mr-2" /> Cancelar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="p-12 text-center border-dashed border-2 bg-transparent">
                <Bell className="w-12 h-12 mx-auto text-muted-foreground/20 mb-3" />
                <p className="text-muted-foreground text-sm">Nenhuma notificação encontrada para este filtro.</p>
              </Card>
            )}
          </section>

          {!selectedDate && (
            <>
              <section className="space-y-4 pt-4 border-t border-border/50">
                <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Próximas Notificações</h3>
                <div className="space-y-3">
                  {allNotificationsGrouped.upcoming.slice(0, 3).map(notif => (
                    <div key={notif.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/30">
                      <div className="flex items-center gap-3">
                        <Clock className="w-4 h-4 text-primary" />
                        <div>
                          <p className="text-sm font-bold">{notif.title}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {format(parseISO(notif.scheduled_at), "dd 'de' MMM 'às' HH:mm", { locale: ptBR })}
                          </p>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => handlePauseResume(notif)}>
                        {notif.status === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                      </Button>
                    </div>
                  ))}
                  {allNotificationsGrouped.upcoming.length === 0 && (
                    <p className="text-xs text-center text-muted-foreground py-4">Nenhuma notificação agendada.</p>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </div>

      <Dialog open={!!editingNotification} onOpenChange={(o) => !o && setEditingNotification(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reagendar Notificação</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nova Data</Label>
              <Input 
                type="date" 
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              A notificação será movida para a nova data selecionada e voltará ao status pendente.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingNotification(null)}>Cancelar</Button>
            <Button onClick={handleReschedule}>Confirmar Reagendamento</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default NotificationsPage;