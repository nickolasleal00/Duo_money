import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, XCircle, Wallet } from "lucide-react";
import { toast } from "sonner";

const AuthCallback = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        console.log("Processando callback de autenticação...");
        
        // O Supabase Auth lida automaticamente com tokens no hash da URL (#access_token=...)
        // getSession() ou onAuthStateChange irá capturar esses dados.
        const { data: { session }, error } = await supabase.auth.getSession();

        if (error) throw error;

        if (session) {
          console.log("Sessão recuperada com sucesso!");
          setStatus("success");
          toast.success("Email confirmado com sucesso!");
          
          // Pequeno delay para o usuário ver o estado de sucesso
          setTimeout(() => {
            navigate("/dashboard", { replace: true });
          }, 2000);
        } else {
          // Se não houver sessão, pode ser que o token expirou ou é inválido
          console.warn("Nenhuma sessão encontrada no callback.");
          setStatus("error");
          setErrorMessage("Não foi possível validar sua sessão. O link pode ter expirado.");
        }
      } catch (err: any) {
        console.error("Erro no callback de auth:", err);
        setStatus("error");
        setErrorMessage(err.message || "Erro inesperado ao confirmar seu email.");
      }
    };

    handleAuthCallback();
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-8 animate-in fade-in zoom-in duration-500">
        <div className="flex flex-col items-center text-center space-y-4">
          <div className="p-3 bg-primary rounded-2xl shadow-lg shadow-primary/20">
            <Wallet className="w-10 h-10 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            DaGrana
          </h1>
        </div>

        <Card className="border-none shadow-xl bg-white dark:bg-slate-900 overflow-hidden">
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-2xl font-bold">
              {status === "loading" && "Confirmando Email"}
              {status === "success" && "Email Confirmado!"}
              {status === "error" && "Ops! Algo deu errado"}
            </CardTitle>
            <CardDescription>
              {status === "loading" && "Estamos validando sua conta, aguarde um momento."}
              {status === "success" && "Sua conta foi verificada. Redirecionando para o dashboard..."}
              {status === "error" && errorMessage}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center py-6 space-y-6">
            {status === "loading" && (
              <div className="flex flex-col items-center gap-4">
                <Loader2 className="w-12 h-12 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground animate-pulse">
                  Verificando credenciais...
                </p>
              </div>
            )}

            {status === "success" && (
              <div className="flex flex-col items-center gap-4">
                <CheckCircle2 className="w-16 h-16 text-emerald-500 animate-in zoom-in duration-300" />
                <Button 
                  onClick={() => navigate("/dashboard")} 
                  className="w-full h-11 font-bold"
                >
                  Ir para Dashboard
                </Button>
              </div>
            )}

            {status === "error" && (
              <div className="flex flex-col items-center gap-6 w-full">
                <XCircle className="w-16 h-16 text-destructive animate-in shake-in" />
                <div className="grid grid-cols-1 gap-3 w-full">
                  <Button 
                    onClick={() => window.location.reload()} 
                    variant="outline"
                    className="w-full h-11 font-bold"
                  >
                    Tentar Novamente
                  </Button>
                  <Button 
                    onClick={() => navigate("/auth")} 
                    className="w-full h-11 font-bold"
                  >
                    Voltar para Login
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AuthCallback;