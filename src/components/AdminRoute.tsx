import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

export const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
        <div className="flex flex-col items-center gap-4 max-w-md w-full">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground animate-pulse font-medium">Verificando credenciais...</p>
          <div className="pt-4 border-t w-full text-center">
            <button 
              onClick={() => window.location.href = '/auth'} 
              className="text-xs font-bold text-primary hover:underline"
            >
              Voltar para login
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Se não estiver logado ou não for admin, redireciona para login administrativo
  if (!user || profile?.role !== "admin") {
    console.warn("Acesso administrativo bloqueado:", { 
      auth: !!user, 
      role: profile?.role,
      email: user?.email 
    });
    // Se o usuário está logado mas não é admin, enviamos para o dashboard normal
    if (user) {
      return <Navigate to="/dashboard" replace />;
    }
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
};
