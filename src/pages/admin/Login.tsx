import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { ShieldCheck, Loader2, ArrowLeft, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { logAdminAction } from "@/utils/adminAudit";

const AdminLogin = () => {
  const { user, profile, loading, signOut, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      if (profile?.role === "admin") {
        console.log("Admin detectado, redirecionando...");
        toast.success("Bem-vindo de volta ao painel administrativo!");
        navigate("/admin", { replace: true });
      } else if (profile) {
        console.warn("Usuário logado não é admin:", profile.role);
        setErrorMsg("Acesso negado. Sua conta não possui privilégios de administrador.");
        toast.error("Esta conta não é de administrador.");
      } else {
        // Se temos user mas não profile, o profile pode estar sendo carregado
        console.log("Aguardando carregamento do perfil...");
      }
    }
  }, [user, profile, loading, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    
    const schema = z.object({
      email: z.string().trim().email("Email inválido"),
      password: z.string().min(6, "Senha muito curta"),
    });

    const parsed = schema.safeParse({ email: email.trim(), password });
    if (!parsed.success) {
      toast.error(parsed.error.errors[0].message);
      return;
    }

    setBusy(true);
    try {
      // Se houver um usuário logado que não é admin, deslogar primeiro
      if (user && profile?.role !== "admin") {
        await signOut();
      }

      const { data, error: authError } = await supabase.auth.signInWithPassword({ 
        email: email.trim(), 
        password: password.trim() 
      });
      
      if (authError) {
        if (authError.message.includes("Invalid login credentials") || authError.status === 400) {
          throw new Error("E-mail ou senha incorretos.");
        }
        throw authError;
      }

      if (!data.user) throw new Error("Erro inesperado: Usuário não encontrado.");

      // Forçar atualização do perfil no contexto para disparar o useEffect de redirecionamento
      await refreshProfile();
      
      // Registrar log de sucesso
      await logAdminAction("Login administrativo realizado", "auth", data.user.id);
      
      toast.success("Acesso autorizado!");
      navigate("/admin", { replace: true });
    } catch (err: any) {
      console.error("Erro no login admin:", err);
      setErrorMsg(err.message || "Ocorreu um erro ao tentar acessar o painel.");
      toast.error("Falha no login");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground animate-pulse">Aguardando verificação...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-muted/30">
      <div className="w-full max-w-sm space-y-6 animate-fade-in">
        <div className="text-center space-y-3">
          <div className="inline-flex w-16 h-16 rounded-2xl bg-destructive items-center justify-center shadow-lg">
            <ShieldCheck className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">DaGrana Admin</h1>
          <p className="text-sm text-muted-foreground">
            Área Restrita de Administração
          </p>
        </div>

        {errorMsg && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Erro de Acesso</AlertTitle>
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        )}

        <Card className="p-6 shadow-xl border-t-4 border-t-destructive">
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email Administrativo</Label>
              <Input 
                id="email" 
                type="email" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                placeholder="admin@admin.com" 
                className="bg-muted/50"
                required 
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input 
                id="password" 
                type="password" 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                placeholder="••••••" 
                className="bg-muted/50"
                required 
              />
            </div>
            <Button type="submit" className="w-full h-12 text-base font-semibold bg-destructive hover:bg-destructive/90 text-white" disabled={busy}>
              {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Entrar no Painel
            </Button>
          </form>
        </Card>

        <Button 
          variant="ghost" 
          className="w-full gap-2 text-muted-foreground hover:text-foreground"
          onClick={() => navigate("/")}
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para o site principal
        </Button>
      </div>
    </div>
  );
};

export default AdminLogin;