import { Bell, ChevronDown, Menu, UserCircle, Sun, Moon, LogOut, Download, Search, Settings } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { NotificationCenter } from "./NotificationCenter";
import { ScopeSwitcher } from "./ScopeSwitcher";
import { useAuth } from "@/contexts/AuthContext";
import { formatMonth } from "@/lib/format";
import { useNavigate, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "./ui/button";
import { toast } from "sonner";

interface DashboardHeaderProps {
  onOpenSidebar: () => void;
}

export const DashboardHeader = ({ onOpenSidebar }: DashboardHeaderProps) => {
  const { profile, signOut, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const now = new Date();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBtn, setShowInstallBtn] = useState(false);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBtn(true);
    };

    window.addEventListener("beforeinstallprompt", handler);

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setShowInstallBtn(false);
      setDeferredPrompt(null);
      toast.success("Obrigado por instalar o Da Grana!");
    }
  };


  return (
    <header className="sticky top-0 z-30 w-full bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl border-b border-border/10">
      <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" className="lg:hidden h-10 w-10 text-muted-foreground hover:bg-muted/80 rounded-full transition-colors" onClick={onOpenSidebar}>
            <Menu className="w-5 h-5" />
          </Button>
          
          <div className="flex flex-col">
            <h1 className="text-sm font-bold lg:text-base tracking-tight text-foreground truncate max-w-[120px] sm:max-w-none">
              {getPageName(location.pathname)}
            </h1>
            <h2 className="text-[10px] font-medium text-muted-foreground/80 uppercase tracking-widest leading-none md:hidden">
              {formatMonth(now)}
            </h2>
            <h2 className="hidden md:block text-xs font-medium text-muted-foreground/80 uppercase tracking-widest opacity-60">
              {formatMonth(now)}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3">
          <div className="hidden sm:block">
            <ScopeSwitcher />
          </div>

          <div className="hidden sm:block w-px h-6 bg-border/20 mx-1" />

          {showInstallBtn && (
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={handleInstallClick}
              className="text-muted-foreground hover:text-primary hover:bg-primary/5 h-9 w-9 rounded-full"
              title="Instalar App"
            >
              <Download className="w-4 h-4" />
            </Button>
          )}

          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <NotificationCenter />
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 ml-1 p-0.5 hover:bg-muted/50 rounded-full transition-all duration-300 border border-transparent hover:border-border/10 group">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary border border-primary/20 group-hover:scale-105 transition-transform">
                    <span className="font-bold text-xs">{profile?.full_name?.charAt(0) || "U"}</span>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 p-2 rounded-2xl shadow-2xl border-border/40 backdrop-blur-xl bg-white/95 dark:bg-slate-950/95">
                <div className="px-3 py-3 mb-1 bg-muted/30 rounded-xl">
                  <p className="text-sm font-bold text-foreground leading-none">{profile?.full_name || "Usuário"}</p>
                  <p className="text-xs text-muted-foreground truncate mt-1">{user?.email}</p>
                </div>
                <div className="space-y-0.5">
                  <DropdownMenuItem onClick={() => navigate("/perfil")} className="cursor-pointer gap-3 rounded-xl py-2.5 hover:bg-primary/5 focus:bg-primary/5 transition-colors">
                    <UserCircle className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium">Meu Perfil</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/configuracoes")} className="cursor-pointer gap-3 rounded-xl py-2.5 hover:bg-primary/5 focus:bg-primary/5 transition-colors">
                    <Settings className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium">Configurações</span>
                  </DropdownMenuItem>
                  
                  {/* Mobile Only Scope Switcher in Dropdown */}
                  <div className="sm:hidden px-3 py-2">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2 opacity-50">Alternar Perfil</p>
                    <ScopeSwitcher compact />
                  </div>
                  
                  <div className="h-px bg-border/40 my-1" />
                  <DropdownMenuItem onClick={() => signOut()} className="text-destructive focus:text-destructive cursor-pointer gap-3 rounded-xl py-2.5 hover:bg-destructive/5 focus:bg-destructive/5 transition-colors">
                    <LogOut className="w-4 h-4" />
                    <span className="font-bold">Sair do App</span>
                  </DropdownMenuItem>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  );
};

const getPageName = (pathname: string) => {
  const routes: Record<string, string> = {
    "/dashboard": "Dashboard",
    "/transacoes": "Transações",
    "/calendario": "Calendário",
    "/contas": "Minhas Contas",
    "/planejamento": "Planejamento",
    "/relatorios": "Relatórios",
    "/cartoes": "Cartões de Crédito",
    "/perfil": "Meu Perfil",
    "/recorrencias": "Despesas Recorrentes",
    "/notificacoes": "Notificações",
    "/configuracoes": "Configurações",
    "/admin": "Painel Administrador",
  };
  
  return routes[pathname] || "Da Grana";
};
