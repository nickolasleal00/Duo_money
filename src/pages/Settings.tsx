import { Card } from "@/components/ui/card";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Bell, Sun, Moon, Layout, Eye, BellRing, Calendar, CreditCard, Target, TrendingUp, Smartphone, Wifi, WifiOff, ShieldCheck, Download } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useNotifications } from "@/hooks/useNotifications";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";

const Settings = () => {
  const { settings, updateSettings, isLoading } = useNotifications();
  const [pwaStatus, setPwaStatus] = useState<{
    isStandalone: boolean;
    swStatus: "supported" | "unsupported" | "active" | "inactive";
    isOnline: boolean;
  }>({
    isStandalone: false,
    swStatus: "inactive",
    isOnline: true
  });

  useEffect(() => {
    const checkPwaStatus = async () => {
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
      
      let swStatus: any = "unsupported";
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        swStatus = registration ? "active" : "inactive";
      }

      setPwaStatus({
        isStandalone,
        swStatus,
        isOnline: navigator.onLine
      });
    };

    checkPwaStatus();

    const handleOnlineStatus = () => setPwaStatus(prev => ({ ...prev, isOnline: true }));
    const handleOfflineStatus = () => setPwaStatus(prev => ({ ...prev, isOnline: false }));

    window.addEventListener('online', handleOnlineStatus);
    window.addEventListener('offline', handleOfflineStatus);

    return () => {
      window.removeEventListener('online', handleOnlineStatus);
      window.removeEventListener('offline', handleOfflineStatus);
    };
  }, []);

  const handleUpdateSW = () => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then(reg => {
        if (reg) {
          reg.update().then(() => {
            toast.success("App atualizado! Recarregando...");
            setTimeout(() => window.location.reload(), 800);
          });
        }
      });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="text-muted-foreground text-sm">Gerencie suas preferências e notificações inteligentes</p>
      </div>

      <div className="grid gap-6 pb-10">
        {/* Appearance Section */}
        <Card className="p-6 border-0 shadow-soft space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Layout className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">Aparência</h2>
          </div>
          
          <div className="flex items-center justify-between border-t border-border/50 pt-4">
            <div className="space-y-0.5">
              <Label className="text-base font-medium">Tema do Aplicativo</Label>
              <p className="text-sm text-muted-foreground">Alternar entre modo claro e escuro</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center">
                <Sun className="w-5 h-5 text-accent-foreground dark:hidden" />
                <Moon className="w-5 h-5 text-accent-foreground hidden dark:block" />
              </div>
              <ThemeToggle />
            </div>
          </div>
        </Card>

        {/* Smart Notifications Section */}
        <Card className="p-6 border-0 shadow-soft space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <BellRing className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">Notificações Inteligentes</h2>
          </div>
          
          <div className="grid gap-6">
            <div className="flex items-center justify-between border-t border-border/50 pt-4">
              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-primary mt-0.5" />
                <div className="space-y-0.5">
                  <Label className="text-base font-medium">Lembretes de Contas</Label>
                  <p className="text-sm text-muted-foreground">Avisos de contas fixas e vencimentos</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-[10px] text-muted-foreground">Antecedência (dias):</span>
                    <Input 
                      type="number" 
                      className="w-16 h-7 text-xs" 
                      value={settings?.bills_advance_days || 3}
                      onChange={(e) => updateSettings.mutate({ bills_advance_days: parseInt(e.target.value) })}
                    />
                  </div>
                </div>
              </div>
              <Switch 
                checked={settings?.bills_enabled} 
                onCheckedChange={(val) => updateSettings.mutate({ bills_enabled: val })} 
              />
            </div>
            
            <div className="flex items-center justify-between border-t border-border/50 pt-4">
              <div className="flex items-start gap-3">
                <CreditCard className="w-5 h-5 text-accent mt-0.5" />
                <div className="space-y-0.5">
                  <Label className="text-base font-medium">Cartão de Crédito</Label>
                  <p className="text-sm text-muted-foreground">Fechamento e vencimento de faturas</p>
                </div>
              </div>
              <Switch 
                checked={settings?.credit_card_enabled} 
                onCheckedChange={(val) => updateSettings.mutate({ credit_card_enabled: val })} 
              />
            </div>

            <div className="flex items-center justify-between border-t border-border/50 pt-4">
              <div className="flex items-start gap-3">
                <Target className="w-5 h-5 text-warning mt-0.5" />
                <div className="space-y-0.5">
                  <Label className="text-base font-medium">Orçamentos</Label>
                  <p className="text-sm text-muted-foreground">Alertas de 80% e 100% do limite atingido</p>
                </div>
              </div>
              <Switch 
                checked={settings?.budget_enabled} 
                onCheckedChange={(val) => updateSettings.mutate({ budget_enabled: val })} 
              />
            </div>

            <div className="flex items-center justify-between border-t border-border/50 pt-4">
              <div className="flex items-start gap-3">
                <TrendingUp className="w-5 h-5 text-expense mt-0.5" />
                <div className="space-y-0.5">
                  <Label className="text-base font-medium">Comportamento Financeiro</Label>
                  <p className="text-sm text-muted-foreground">Insights sobre aumento de gastos e padrões</p>
                </div>
              </div>
              <Switch 
                checked={settings?.behavior_enabled} 
                onCheckedChange={(val) => updateSettings.mutate({ behavior_enabled: val })} 
              />
            </div>
          </div>
        </Card>

        {/* Channels Section */}
        <Card className="p-6 border-0 shadow-soft space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Bell className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">Canais de Envio</h2>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between border-t border-border/50 pt-4">
              <div className="space-y-0.5">
                <Label className="text-base font-medium">Notificações Push (App)</Label>
                <p className="text-sm text-muted-foreground">Receba notificações diretamente no navegador/app</p>
              </div>
              <Switch 
                checked={settings?.push_enabled} 
                onCheckedChange={(val) => updateSettings.mutate({ push_enabled: val })} 
              />
            </div>
            
            <div className="flex items-center justify-between border-t border-border/50 pt-4">
              <div className="space-y-0.5">
                <Label className="text-base font-medium">Alertas por E-mail</Label>
                <p className="text-sm text-muted-foreground">Receba cópias dos alertas importantes no seu e-mail</p>
              </div>
              <Switch 
                checked={settings?.email_enabled} 
                onCheckedChange={(val) => updateSettings.mutate({ email_enabled: val })} 
              />
            </div>
          </div>
        </Card>

        {/* PWA Debug Section */}
        <Card className="p-6 border-0 shadow-soft space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Smartphone className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">Status do Aplicativo (PWA)</h2>
          </div>
          
          <div className="grid gap-6">
            <div className="flex items-center justify-between border-t border-border/50 pt-4">
              <div className="space-y-0.5">
                <Label className="text-base font-medium">Modo de Instalação</Label>
                <p className="text-sm text-muted-foreground">Indica se você está usando o navegador ou o app instalado</p>
              </div>
              <Badge variant={pwaStatus.isStandalone ? "default" : "secondary"}>
                {pwaStatus.isStandalone ? "Instalado (Standalone)" : "Navegador"}
              </Badge>
            </div>
            
            <div className="flex items-center justify-between border-t border-border/50 pt-4">
              <div className="space-y-0.5">
                <Label className="text-base font-medium">Service Worker</Label>
                <p className="text-sm text-muted-foreground">Responsável pelo funcionamento offline e cache</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={pwaStatus.swStatus === "active" ? "default" : "destructive"}>
                  {pwaStatus.swStatus === "active" ? "Ativo" : 
                   pwaStatus.swStatus === "inactive" ? "Inativo" : "Não suportado"}
                </Badge>
                {pwaStatus.swStatus === "active" && (
                  <Button variant="outline" size="icon" onClick={handleUpdateSW} title="Forçar atualização">
                    <Download className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border/50 pt-4">
              <div className="space-y-0.5">
                <Label className="text-base font-medium">Conectividade</Label>
                <p className="text-sm text-muted-foreground">Status atual da sua conexão de rede</p>
              </div>
              <div className="flex items-center gap-2">
                {pwaStatus.isOnline ? (
                  <Badge className="bg-green-500 hover:bg-green-600">
                    <Wifi className="w-3 h-3 mr-1" /> Online
                  </Badge>
                ) : (
                  <Badge variant="destructive">
                    <WifiOff className="w-3 h-3 mr-1" /> Offline
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Settings;
