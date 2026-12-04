import { useState, useEffect } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Wallet, Loader2, Mail, Lock, User as UserIcon, ArrowRight, ArrowLeft } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const authSchema = z.object({
  fullName: z.string().min(2, "O nome deve ter pelo menos 2 caracteres").max(100).optional(),
  email: z.string().email("Formato de email inválido").min(5).max(255),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres").max(72),
});

const Auth = () => {
  const { user, profile, loading } = useAuth();
  const [logs, setLogs] = useState<{ t: string; msg: string; type: 'info' | 'error' | 'warn' }[]>([]);

  const addLog = (msg: string, type: 'info' | 'error' | 'warn' = 'info') => {
    const newLog = { t: new Date().toLocaleTimeString(), msg, type };
    setLogs(prev => [newLog, ...prev].slice(0, 10));
    console.log(`[AuthDebug] ${msg}`);
  };

  useEffect(() => {
    addLog('Componente Auth montado', 'info');
    addLog(`Estado inicial - loading: ${loading}, user: ${!!user}`, 'info');
  }, []);

  useEffect(() => {
    addLog(`Estado atualizado - loading: ${loading}, user: ${!!user}`, 'info');
  }, [loading, user]);
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot-password" | "verify-code" | "reset-password">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  // Handle redirect from reset password link
  useEffect(() => {
    const type = searchParams.get("type");
    if (type === "recovery") {
      toast.info("Crie uma nova senha nas configurações do perfil após entrar.");
    }
  }, [searchParams]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
        <div className="w-full max-w-md space-y-8">
          <div className="flex flex-col items-center text-center space-y-4">
            <Skeleton className="w-16 h-16 rounded-2xl" />
            <div className="space-y-2">
              <Skeleton className="h-10 w-40 mx-auto" />
              <Skeleton className="h-5 w-64 mx-auto" />
            </div>
          </div>

          <Card className="border-none shadow-xl bg-white dark:bg-slate-900 overflow-hidden">
            <CardHeader className="space-y-2 pb-6">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-4 w-full" />
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-11 w-full" />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-24" />
                </div>
                <Skeleton className="h-11 w-full" />
              </div>
              <Skeleton className="h-12 w-full rounded-md" />
              <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                <Skeleton className="h-4 w-40 mx-auto" />
              </div>
            </CardContent>
          </Card>
          
          <Skeleton className="h-3 w-64 mx-auto" />
          
          <div className="flex flex-col items-center gap-2 mt-4">
            <p className="text-[10px] text-muted-foreground animate-pulse">Aguardando resposta do servidor...</p>
            <button 
              onClick={() => window.location.reload()} 
              className="text-xs font-bold text-primary hover:underline"
            >
              Recarregar página
            </button>
          </div>

          <div className="mt-4 p-4 bg-muted rounded-lg text-[10px] font-mono max-h-32 overflow-auto">
            <p className="font-bold mb-1 border-b pb-1">Logs de Diagnóstico:</p>
            {logs.map((l, i) => (
              <div key={i} className={l.type === 'error' ? 'text-destructive' : l.type === 'warn' ? 'text-amber-500' : 'text-muted-foreground'}>
                [{l.t}] {l.msg}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (user) {
    const isProfileIncomplete = profile && !profile.onboarding_completed;
    return <Navigate to={isProfileIncomplete ? "/onboarding" : "/dashboard"} replace />;
  }

  const handleAuthError = (error: any) => {
    console.error("Auth Error:", error);
    addLog(`Auth Error: ${error.message || JSON.stringify(error)}`, 'error');
    let message = "Ocorreu um erro inesperado.";
    
    if (error.message === "Invalid login credentials") {
      message = "Email ou senha incorretos. Verifique seus dados.";
    } else if (error.message === "User already registered") {
      message = "Este email já está cadastrado. Tente fazer login.";
    } else if (error.message.includes("Database error querying schema")) {
      message = "Erro de conexão com o servidor de autenticação. Nossa equipe já foi notificada. Por favor, tente novamente em instantes.";
    } else if (error.message.includes("unexpected_failure")) {
      message = "Falha inesperada no servidor. Por favor, tente novamente.";
    } else if (error.status === 429) {
      message = "Muitas tentativas. Aguarde um pouco e tente novamente.";
    } else {
      message = error.message || message;
    }
    
    toast.error(message, { duration: 5000 });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);

    try {
      if (mode === "signup") {
        const validation = authSchema.safeParse({ fullName, email, password });
        if (!validation.success) throw new Error(validation.error.errors[0].message);

        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { 
            data: { full_name: fullName },
            emailRedirectTo: `${window.location.origin}/auth`,
          },
        });
        
        if (error) throw error;
        toast.success("Cadastro realizado! Verifique seu email para confirmar ou tente entrar.");
        setMode("signin");
      } else if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ 
          email: email.trim(), 
          password 
        });
        
        if (error) throw error;
        toast.success("Bem-vindo de volta!");
      } else if (mode === "forgot-password") {
        if (!email) throw new Error("Email é obrigatório");
        
        const { data, error } = await supabase.functions.invoke("password-reset", {
          body: { action: "request", email }
        });

        if (error) throw error;
        if (data.error) throw new Error(data.error);

        toast.success("Se o email existir, um código foi enviado.");
        setMode("verify-code");
      } else if (mode === "verify-code") {
        if (!code || code.length !== 6) throw new Error("Insira o código de 6 dígitos");

        const { data, error } = await supabase.functions.invoke("password-reset", {
          body: { action: "verify", email, code }
        });

        if (error) throw error;
        if (data.error) throw new Error(data.error);

        toast.success("Código verificado com sucesso!");
        setMode("reset-password");
      } else if (mode === "reset-password") {
        if (password.length < 6) throw new Error("A senha deve ter pelo menos 6 caracteres");
        if (password !== confirmPassword) throw new Error("As senhas não coincidem");

        const { data, error } = await supabase.functions.invoke("password-reset", {
          body: { action: "reset", email, code, password }
        });

        if (error) throw error;
        if (data.error) throw new Error(data.error);

        toast.success("Senha alterada com sucesso!");
        setMode("signin");
      }
    } catch (err: any) {
      handleAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Entrar ou criar conta — Da Grana</title>
        <meta name="description" content="Acesse sua conta Da Grana ou cadastre-se para controlar gastos, orçamentos e faturas de cartão em segundos." />
        <meta property="og:title" content="Entrar ou criar conta — Da Grana" />
        <meta property="og:description" content="Acesse sua conta Da Grana ou cadastre-se para controlar gastos, orçamentos e faturas de cartão em segundos." />
        <meta property="og:url" content="https://dagrana.diegoangelos.com.br/auth" />
      </Helmet>
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-8 animate-in fade-in zoom-in duration-500">
        <div className="flex flex-col items-center text-center space-y-4">
          <div className="p-3 bg-primary rounded-2xl shadow-lg shadow-primary/20">
            <Wallet className="w-10 h-10 text-primary-foreground" />
          </div>
          <div className="space-y-1">
            <h1 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">
              DaGrana
            </h1>
            <p className="text-slate-500 dark:text-slate-400 font-medium">
              Gestão financeira inteligente para você e sua família.
            </p>
          </div>
        </div>

        <Card className="border-none shadow-xl shadow-slate-200/50 dark:shadow-none bg-white dark:bg-slate-900">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-2xl font-bold">
              {mode === "signin" 
                ? "Acesse sua conta" 
                : mode === "signup" 
                ? "Crie sua conta" 
                : mode === "forgot-password" 
                ? "Recupere sua senha"
                : mode === "verify-code"
                ? "Verifique o código"
                : "Nova senha"}
            </CardTitle>
            <CardDescription>
              {mode === "signin" 
                ? "Entre com seu email e senha para continuar." 
                : mode === "signup" 
                ? "Preencha os dados abaixo para começar a usar." 
                : mode === "forgot-password"
                ? "Enviaremos um código de recuperação para o seu email."
                : mode === "verify-code"
                ? `Insira o código de 6 dígitos enviado para ${email}`
                : "Crie uma senha segura com pelo menos 6 caracteres."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              {mode === "signup" && (
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-sm font-semibold">Nome Completo</Label>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input 
                      id="fullName" 
                      className="pl-10 h-11" 
                      value={fullName} 
                      onChange={(e) => setFullName(e.target.value)} 
                      placeholder="Ex: Diego Angelo" 
                      required 
                    />
                  </div>
                </div>
              )}

              {(mode === "signin" || mode === "signup" || mode === "forgot-password") && (
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-semibold">Endereço de Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input 
                      id="email" 
                      type="email" 
                      className="pl-10 h-11" 
                      value={email} 
                      onChange={(e) => setEmail(e.target.value)} 
                      placeholder="voce@exemplo.com" 
                      required 
                      disabled={busy}
                    />
                  </div>
                </div>
              )}

              {mode === "verify-code" && (
                <div className="space-y-2">
                  <Label htmlFor="code" className="text-sm font-semibold">Código de 6 dígitos</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input 
                      id="code" 
                      type="text" 
                      maxLength={6}
                      className="pl-10 h-11 text-center tracking-[1em] font-bold text-xl" 
                      value={code} 
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} 
                      placeholder="000000" 
                      required 
                    />
                  </div>
                </div>
              )}

              {(mode === "signin" || mode === "signup" || mode === "reset-password") && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-sm font-semibold">
                      {mode === "reset-password" ? "Nova Senha" : "Sua Senha"}
                    </Label>
                    {mode === "signin" && (
                      <button
                        type="button"
                        onClick={() => setMode("forgot-password")}
                        className="text-xs font-bold text-primary hover:text-primary/80 transition-colors"
                      >
                        Esqueceu a senha?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input 
                      id="password" 
                      type="password" 
                      className="pl-10 h-11" 
                      value={password} 
                      onChange={(e) => setPassword(e.target.value)} 
                      placeholder="••••••••" 
                      required 
                    />
                  </div>
                </div>
              )}

              {mode === "reset-password" && (
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" className="text-sm font-semibold">Confirmar Nova Senha</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input 
                      id="confirmPassword" 
                      type="password" 
                      className="pl-10 h-11" 
                      value={confirmPassword} 
                      onChange={(e) => setConfirmPassword(e.target.value)} 
                      placeholder="••••••••" 
                      required 
                    />
                  </div>
                </div>
              )}

              <Button type="submit" className="w-full h-12 text-base font-bold transition-all hover:scale-[1.01]" disabled={busy}>
                {busy ? (
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                ) : (
                  <>
                    {mode === "signin" 
                      ? "Entrar na Conta" 
                      : mode === "signup" 
                      ? "Criar Minha Conta" 
                      : mode === "forgot-password"
                      ? "Enviar Código"
                      : mode === "verify-code"
                      ? "Verificar Código"
                      : "Alterar Senha"}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col items-center gap-3">
              {mode !== "signin" ? (
                <button
                  type="button"
                  onClick={() => setMode("signin")}
                  className="flex items-center text-sm font-bold text-slate-600 dark:text-slate-400 hover:text-primary transition-colors"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Voltar para o Login
                </button>
              ) : (
                <p className="text-sm text-slate-500">
                  Ainda não tem uma conta?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("signup")}
                    className="font-bold text-primary hover:underline"
                  >
                    Cadastre-se grátis
                  </button>
                </p>
              )}
            </div>
          </CardContent>
        </Card>
        
        <p className="text-center text-xs text-slate-400 dark:text-slate-600">
          Ao continuar, você concorda com nossos Termos de Uso e Política de Privacidade.
        </p>
      </div>
    </div>
    </>
  );
};

export default Auth;
