import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
        <div className="w-full max-w-md space-y-8">
          <div className="flex flex-col items-center text-center space-y-4">
            <Skeleton className="w-16 h-16 rounded-2xl" />
            <div className="space-y-2">
              <Skeleton className="h-10 w-48 mx-auto" />
              <Skeleton className="h-5 w-64 mx-auto" />
            </div>
          </div>
          <Card className="border-none shadow-xl bg-white dark:bg-slate-900 overflow-hidden">
            <CardHeader className="space-y-2 pb-6">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-4 w-full" />
            </CardHeader>
            <CardContent className="space-y-6">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-12 w-full" />
            </CardContent>
          </Card>
          <div className="flex flex-col items-center gap-2">
            <p className="text-[10px] text-muted-foreground animate-pulse">Aguardando resposta do servidor...</p>
            <button 
              onClick={() => window.location.reload()} 
              className="text-xs font-bold text-primary hover:underline"
            >
              Recarregar página
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    console.warn(`Acesso negado para ${location.pathname}. Redirecionando para login.`);
    localStorage.removeItem('supabase.auth.token'); 
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  const isProfileIncomplete = profile && !profile.onboarding_completed;
  if (isProfileIncomplete && location.pathname !== "/onboarding") {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
};
