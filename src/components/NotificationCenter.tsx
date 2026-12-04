import { 
  Bell, 
  CreditCard, 
  Calendar, 
  Target, 
  TrendingUp, 
  Check, 
  CheckCheck,
  Circle
} from "lucide-react";
import { useNotifications, UserNotification } from "@/hooks/useNotifications";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  Popover, 
  PopoverContent, 
  PopoverTrigger 
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export const NotificationCenter = () => {
  const { 
    notifications, 
    unreadCount, 
    markAsRead, 
    markAllAsRead 
  } = useNotifications();

  const getIcon = (category: string) => {
    switch (category) {
      case 'bills': return <Calendar className="w-4 h-4 text-primary" />;
      case 'credit_card': return <CreditCard className="w-4 h-4 text-purple-500" />;
      case 'budget': return <Target className="w-4 h-4 text-warning" />;
      case 'behavior': return <TrendingUp className="w-4 h-4 text-expense" />;
      case 'income': return <TrendingUp className="w-4 h-4 text-income" />;
      default: return <Bell className="w-4 h-4 text-primary" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-destructive/10 text-destructive border-destructive/20';
      case 'medium': return 'bg-warning/10 text-warning border-warning/20';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative text-muted-foreground hover:text-foreground">
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-2 right-2 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-destructive"></span>
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="p-4 border-b border-border flex items-center justify-between bg-muted/30">
          <h4 className="font-semibold text-sm">Notificações</h4>
          {unreadCount > 0 && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-8 text-[10px] gap-1 px-2"
              onClick={() => markAllAsRead.mutate()}
            >
              <CheckCheck className="w-3 h-3" />
              Marcar tudo como lido
            </Button>
          )}
        </div>
        <ScrollArea className="h-[400px]">
          {notifications && notifications.length > 0 ? (
            <div className="flex flex-col">
              {notifications.map((notif) => (
                <div 
                  key={notif.id}
                  className={cn(
                    "p-4 border-b border-border last:border-0 hover:bg-muted/50 transition-colors cursor-pointer flex gap-3",
                    !notif.read && "bg-primary/5"
                  )}
                  onClick={() => !notif.read && markAsRead.mutate(notif.id)}
                >
                  <div className="mt-1">
                    {getIcon(notif.category)}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn("text-xs font-medium leading-none", !notif.read && "text-foreground font-bold")}>
                        {notif.title}
                      </p>
                      <Badge variant="outline" className={cn("text-[8px] h-4 px-1 capitalize", getPriorityColor(notif.priority))}>
                        {notif.priority === 'high' ? 'Alta' : notif.priority === 'medium' ? 'Média' : 'Baixa'}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {notif.message}
                    </p>
                    <p className="text-[9px] text-muted-foreground pt-1 flex items-center gap-1">
                      <Circle className={cn("w-1.5 h-1.5 fill-current", !notif.read ? "text-primary" : "text-transparent")} />
                      {formatDistanceToNow(new Date(notif.created_at), { addSuffix: true, locale: ptBR })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
              <Bell className="w-8 h-8 mb-2 opacity-20" />
              <p className="text-sm">Nenhuma notificação por aqui.</p>
            </div>
          )}
        </ScrollArea>
        <div className="p-2 border-t border-border bg-muted/10 grid grid-cols-2 gap-2">
          <Button variant="ghost" className="w-full text-[10px] h-8" onClick={() => window.location.href='/notificacoes'}>
            Gerenciar
          </Button>
          <Button variant="ghost" className="w-full text-[10px] h-8" onClick={() => window.location.href='/configuracoes'}>
            Configurar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
