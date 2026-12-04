import { Home, ListOrdered, Wallet, CreditCard, BarChart3, Settings, Plus, X, Target, ChevronLeft, ChevronRight, Bell, Calendar, ShieldCheck, FileText, Building2, Upload } from "lucide-react";
import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import { useAuth } from "@/contexts/AuthContext";

const menuGroups = [
  {
    title: "PRINCIPAL",
    items: [
      { to: "/dashboard", icon: Home, label: "Dashboard", end: true },
      { to: "/transacoes", icon: ListOrdered, label: "Transações" },
      { to: "/calendario", icon: Calendar, label: "Calendário" },
      { to: "/importar", icon: Upload, label: "Importar" },
    ]
  },
  {
    title: "FINANCEIRO",
    items: [
      { to: "/contas", icon: Wallet, label: "Contas" },
      { to: "/cartoes", icon: CreditCard, label: "Cartões" },
      { to: "/cartoes/historico", icon: FileText, label: "Histórico de Faturas" },
      { to: "/recorrencias", icon: ListOrdered, label: "Recorrências" },
      { to: "/empresas", icon: Building2, label: "Empresas (PJ)" },
    ]
  },
  {
    title: "PLANEJAMENTO",
    items: [
      { to: "/planejamento", icon: Target, label: "Planejamento" },
      { to: "/relatorios", icon: BarChart3, label: "Relatórios" },
    ]
  },
  {
    title: "SISTEMA",
    items: [
      { to: "/notificacoes", icon: Bell, label: "Notificações" },
      { to: "/configuracoes", icon: Settings, label: "Configurações" },
    ]
  }
];

interface SidebarProps {
  onAddTransaction: () => void;
  isOpen?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onClose?: () => void;
}

export const Sidebar = ({ 
  onAddTransaction, 
  isOpen, 
  isCollapsed, 
  onToggleCollapse, 
  onClose 
}: SidebarProps) => {
  const { profile } = useAuth();
  
  const isAdmin = profile?.role === "admin";
  
  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/60 lg:hidden backdrop-blur-sm transition-opacity duration-300"
          onClick={onClose}
        />
      )}

      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 bg-card/70 backdrop-blur-xl border-r border-border/10 transition-all duration-300 ease-in-out lg:translate-x-0 shadow-[4px_0_24px_rgba(0,0,0,0.02)]",
        isOpen ? "translate-x-0 w-[280px]" : "-translate-x-full",
        !isOpen && isCollapsed ? "lg:w-20" : "lg:w-64"
      )}>
        <div className="flex flex-col h-full overflow-hidden">
          {/* Header */}
          <div className={cn(
            "flex items-center h-16 px-6 mb-2 border-b border-border/10",
            isCollapsed && !isOpen ? "justify-center px-0" : "justify-between"
          )}>
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground shrink-0 shadow-sm shadow-primary/20">
                <span className="font-bold text-lg">G</span>
              </div>
              {(!isCollapsed || isOpen) && (
                <span className="font-bold text-lg tracking-tight truncate animate-in fade-in slide-in-from-left-2 duration-300">
                  Da Grana
                </span>
              )}
            </div>
            
            <div className="flex items-center lg:hidden">
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-muted/80 rounded-full" onClick={onClose}>
                <X className="w-4 h-4" />
              </Button>
            </div>
            
            {!isCollapsed && !isOpen && (
              <Button 
                variant="ghost" 
                size="icon" 
                className="hidden lg:flex h-8 w-8 text-muted-foreground hover:bg-muted/80 rounded-full" 
                onClick={onToggleCollapse}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-3 py-4 space-y-6">
            {/* Desktop Toggle when collapsed */}
            {isCollapsed && !isOpen && (
              <div className="flex justify-center mb-4">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={onToggleCollapse}
                  className="h-9 w-9 text-muted-foreground hover:bg-muted/80 rounded-full"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}

            <TooltipProvider delayDuration={0}>
              {/* Novo Registro - Desktop Only inside sidebar */}
              <div className="hidden lg:block">
                <Button 
                  onClick={onAddTransaction}
                  className={cn(
                    "flex items-center gap-2 h-10 text-sm font-medium shadow-md shadow-primary/10 transition-all duration-200 group overflow-hidden",
                    isCollapsed ? "w-10 px-0 justify-center mx-auto rounded-xl" : "w-full rounded-xl px-4"
                  )}
                >
                  <Plus className={cn("w-4 h-4 shrink-0 transition-transform group-hover:rotate-90 duration-300", isCollapsed ? "" : "")} />
                  {!isCollapsed && <span className="animate-in fade-in duration-300">Novo Registro</span>}
                </Button>
              </div>

              <nav className="space-y-6">
                {menuGroups.map((group, groupIdx) => (
                  <div key={group.title} className="space-y-1">
                    {(!isCollapsed || isOpen) && (
                      <h3 className="px-4 py-2 text-[10px] font-bold tracking-widest text-muted-foreground/60 uppercase animate-in fade-in duration-500">
                        {group.title}
                      </h3>
                    )}
                    
                    <div className="space-y-0.5">
                      {group.items.map((item) => (
                        <Tooltip key={item.to}>
                          <TooltipTrigger asChild>
                            <NavLink
                              to={item.to}
                              end={item.to === "/dashboard"}
                              onClick={onClose}
                              className={({ isActive }) => cn(
                                "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group relative overflow-hidden",
                                isActive 
                                  ? "bg-primary/5 text-primary" 
                                  : "text-muted-foreground/80 hover:bg-muted/50 hover:text-foreground",
                                isCollapsed && !isOpen ? "justify-center px-0 w-10 mx-auto" : "mx-1"
                              )}
                            >
                              {({ isActive }) => (
                                <>
                                  <item.icon className={cn(
                                    "w-[18px] h-[18px] transition-all duration-300 shrink-0",
                                    isActive ? "text-primary stroke-[2.5px]" : "group-hover:text-foreground"
                                  )} />
                                  {(!isCollapsed || isOpen) && (
                                    <span className={cn(
                                      "text-sm transition-all duration-300 truncate",
                                      isActive ? "font-semibold" : "font-medium"
                                    )}>
                                      {item.label}
                                    </span>
                                  )}
                                  {isActive && (
                                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary rounded-r-full" />
                                  )}
                                </>
                              )}
                            </NavLink>
                          </TooltipTrigger>
                          {isCollapsed && !isOpen && (
                            <TooltipContent side="right" className="font-medium text-xs">
                              {item.label}
                            </TooltipContent>
                          )}
                        </Tooltip>
                      ))}
                    </div>
                    {groupIdx < menuGroups.length - 1 && (isCollapsed && !isOpen) && (
                      <div className="mx-auto w-8 h-px bg-border/40 my-4" />
                    )}
                  </div>
                ))}

                {isAdmin && (
                  <div className="space-y-1">
                    {(!isCollapsed || isOpen) && (
                      <h3 className="px-4 py-2 text-[10px] font-bold tracking-widest text-muted-foreground/60 uppercase">
                        ADMINISTRAÇÃO
                      </h3>
                    )}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <NavLink
                          to="/admin"
                          onClick={onClose}
                          className={({ isActive }) => cn(
                            "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group relative overflow-hidden",
                            isActive 
                              ? "bg-primary/5 text-primary" 
                              : "text-muted-foreground/80 hover:bg-muted/50 hover:text-foreground",
                            isCollapsed && !isOpen ? "justify-center px-0 w-10 mx-auto" : "mx-1"
                          )}
                        >
                          <ShieldCheck className="w-[18px] h-[18px] shrink-0" />
                          {(!isCollapsed || isOpen) && <span className="text-sm font-medium truncate">Painel Admin</span>}
                        </NavLink>
                      </TooltipTrigger>
                      {isCollapsed && !isOpen && <TooltipContent side="right">Admin</TooltipContent>}
                    </Tooltip>
                  </div>
                )}
              </nav>
            </TooltipProvider>
          </div>

          {/* User Section - Mobile Drawer */}
          {isOpen && profile && (
            <div className="mt-auto p-4 border-t border-border/10 bg-muted/20">
              <div className="flex items-center gap-3 px-2 py-1">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                  {profile.full_name?.charAt(0) || "U"}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate leading-tight">{profile.full_name}</p>
                  <p className="text-xs text-muted-foreground truncate leading-tight">Plano Premium</p>
                </div>
              </div>
            </div>
          )}

          {(!isCollapsed || isOpen) && (
            <div className="mt-auto p-4 animate-in fade-in duration-700">
              <div className="bg-gradient-to-br from-primary/5 to-primary/10 rounded-2xl p-4 border border-primary/5">
                <p className="text-[10px] font-bold text-primary uppercase tracking-widest mb-1.5 opacity-70">Insights</p>
                <p className="text-xs font-medium leading-relaxed text-foreground/80">
                  Sua economia aumentou <span className="text-emerald-500 font-bold">12%</span> em relação ao mês passado! 🚀
                </p>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
