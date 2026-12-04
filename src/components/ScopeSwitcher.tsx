import { useNavigate } from "react-router-dom";
import { Building2, Users, User, Plus, Check } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveScope, useBusinesses } from "@/hooks/useActiveScope";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export const ScopeSwitcher = ({ compact = false }: { compact?: boolean }) => {
  const { profile, setScope: setLegacyScope } = useAuth();
  const { scope, setScope } = useActiveScope();
  const { data: businesses = [] } = useBusinesses();
  const navigate = useNavigate();

  const activeBusiness = scope.kind === "business" ? businesses.find((b) => b.id === scope.businessId) : null;

  let label = "Pessoal";
  let Icon: any = User;
  let color: string | undefined;
  if (scope.kind === "couple") { label = "Casal"; Icon = Users; }
  if (scope.kind === "business") {
    label = activeBusiness?.trade_name || activeBusiness?.name || "Empresa";
    Icon = Building2;
    color = activeBusiness?.color || undefined;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={cn(
            "flex items-center gap-2 rounded-full border border-border/20 bg-muted/40 backdrop-blur-sm transition-all hover:bg-muted/70",
            compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-xs sm:text-sm"
          )}
        >
          <span
            className="w-5 h-5 rounded-full flex items-center justify-center text-white"
            style={{ background: color || "hsl(var(--primary))" }}
          >
            <Icon className="w-3 h-3" />
          </span>
          <span className="font-bold truncate max-w-[120px]">{label}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-1.5 rounded-2xl">
        <DropdownMenuLabel className="text-[10px] tracking-widest uppercase text-muted-foreground/60">
          Pessoal
        </DropdownMenuLabel>
        <DropdownMenuItem
          onClick={() => { setScope({ kind: "individual" }); setLegacyScope("pessoa_a"); }}
          className="gap-3 rounded-xl py-2.5 cursor-pointer"
        >
          <User className="w-4 h-4 text-muted-foreground" />
          <span className="flex-1 font-medium">Individual</span>
          {scope.kind === "individual" && <Check className="w-4 h-4 text-primary" />}
        </DropdownMenuItem>
        {profile?.account_type === "casal" && (
          <DropdownMenuItem
            onClick={() => { setScope({ kind: "couple" }); setLegacyScope("casal"); }}
            className="gap-3 rounded-xl py-2.5 cursor-pointer"
          >
            <Users className="w-4 h-4 text-muted-foreground" />
            <span className="flex-1 font-medium">Casal</span>
            {scope.kind === "couple" && <Check className="w-4 h-4 text-primary" />}
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-[10px] tracking-widest uppercase text-muted-foreground/60">
          Empresas (PJ)
        </DropdownMenuLabel>

        {businesses.length === 0 && (
          <p className="px-3 py-2 text-xs text-muted-foreground">Nenhuma empresa cadastrada.</p>
        )}

        {businesses.map((b) => (
          <DropdownMenuItem
            key={b.id}
            onClick={() => setScope({ kind: "business", businessId: b.id })}
            className="gap-3 rounded-xl py-2.5 cursor-pointer"
          >
            <span
              className="w-5 h-5 rounded-md flex items-center justify-center text-white text-[10px] font-bold"
              style={{ background: b.color || "#0ea5e9" }}
            >
              {b.name.charAt(0)}
            </span>
            <span className="flex-1 font-medium truncate">{b.trade_name || b.name}</span>
            {scope.kind === "business" && scope.businessId === b.id && <Check className="w-4 h-4 text-primary" />}
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => navigate("/empresas")}
          className="gap-3 rounded-xl py-2.5 cursor-pointer text-primary"
        >
          <Plus className="w-4 h-4" />
          <span className="font-bold">Gerenciar empresas</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
