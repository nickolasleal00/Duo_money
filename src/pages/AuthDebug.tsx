import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield, User, Clock, CheckCircle2, AlertCircle, Terminal, RefreshCw, Trash2, Database, Key } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect } from "react";

const AuthDebug = () => {
  const { user, profile, loading, signOut, refreshProfile } = useAuth();
  const [logs, setLogs] = useState<{ t: string; msg: string; type: 'info' | 'error' | 'warn' }[]>([]);
  const [dbStatus, setDbStatus] = useState<'checking' | 'ok' | 'error'>('checking');
  const [restoring, setRestoring] = useState(false);

  const handleRestoreSession = async () => {
    setRestoring(true);
    addLog('Iniciando tentativa de restauração de sessão...', 'info');
    try {
      // Força o Supabase a tentar recuperar a sessão atual
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (error) {
        addLog(`Erro ao recuperar sessão: ${error.message}`, 'error');
        toast.error('Falha ao restaurar sessão');
      } else if (session) {
        addLog(`Sessão encontrada para: ${session.user.email}`, 'info');
        addLog('Atualizando perfil do usuário...', 'info');
        await refreshProfile();
        addLog('Perfil e sessão restaurados com sucesso.', 'info');
        toast.success('Sessão restaurada!');
      } else {
        addLog('Nenhuma sessão válida encontrada para restaurar.', 'warn');
        toast.info('Nenhuma sessão ativa');
      }
    } catch (e: any) {
      addLog(`Erro inesperado: ${e.message}`, 'error');
      toast.error('Erro ao restaurar');
    } finally {
      setRestoring(false);
    }
  };

  useEffect(() => {
    const checkDB = async () => {
      try {
        const { error } = await supabase.from('profiles').select('count', { count: 'exact', head: true }).limit(1);
        setDbStatus(error ? 'error' : 'ok');
      } catch (e) {
        setDbStatus('error');
      }
    };
    checkDB();
    
    // Add initial logs
    addLog('Modo diagnóstico iniciado', 'info');
    if (loading) addLog('Aguardando inicialização do AuthContext...', 'info');
  }, []);

  const addLog = (msg: string, type: 'info' | 'error' | 'warn' = 'info') => {
    setLogs(prev => [{ t: new Date().toLocaleTimeString(), msg, type }, ...prev].slice(0, 50));
  };

  const handleClearCache = () => {
    localStorage.clear();
    sessionStorage.clear();
    addLog('Cache local e sessão limpos. Recarregue a página.', 'warn');
    toast.success('Cache limpo! Recarregue para reiniciar.');
  };

  const handleTestSession = async () => {
    addLog('Testando validade da sessão...', 'info');
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      addLog(`Erro ao obter sessão: ${error.message}`, 'error');
      toast.error('Erro na sessão');
    } else if (data.session) {
      addLog('Sessão ativa e válida.', 'info');
      toast.success('Sessão OK');
    } else {
      addLog('Nenhuma sessão ativa encontrada.', 'warn');
      toast.info('Sem sessão');
    }
  };

  if (loading) return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center space-y-4">
      <RefreshCw className="w-8 h-8 animate-spin text-primary" />
      <p className="font-medium">Carregando dados de depuração...</p>
      <div className="w-full max-w-sm bg-muted p-2 rounded text-xs font-mono text-left max-h-40 overflow-auto">
        {logs.map((l, i) => (
          <div key={i} className={l.type === 'error' ? 'text-destructive' : l.type === 'warn' ? 'text-amber-500' : ''}>
            [{l.t}] {l.msg}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Shield className="w-6 h-6 text-primary" />
          Diagnóstico do Sistema
        </h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleRestoreSession} disabled={restoring}>
            {restoring ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
            Tentar restaurar sessão
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            <RefreshCw className="w-4 h-4 mr-2" /> Recarregar
          </Button>
          <Button variant="destructive" size="sm" onClick={handleClearCache}>
            <Trash2 className="w-4 h-4 mr-2" /> Limpar Cache
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Auth Status */}
        <Card className="md:col-span-1 shadow-soft">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Key className="w-5 h-5 text-primary" />
              Autenticação
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Sessão:</span>
              {user ? <Badge className="bg-green-500">Ativa</Badge> : <Badge variant="secondary">Inexistente</Badge>}
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Email:</span>
              <span className="font-medium truncate max-w-[150px]">{user?.email || "-"}</span>
            </div>
            <Button className="w-full mt-2" size="sm" variant="outline" onClick={handleTestSession}>
              Verificar Token
            </Button>
          </CardContent>
        </Card>

        {/* Database Status */}
        <Card className="md:col-span-1 shadow-soft">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Database className="w-5 h-5 text-indigo-500" />
              Banco de Dados
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Conexão:</span>
              {dbStatus === 'ok' ? <Badge className="bg-green-500">OK</Badge> : 
               dbStatus === 'checking' ? <Badge variant="outline">Verificando...</Badge> :
               <Badge variant="destructive">Erro</Badge>}
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Perfil Sync:</span>
              {profile ? <Badge className="bg-green-500">Sincronizado</Badge> : <Badge variant="destructive">Pendente</Badge>}
            </div>
            <Button className="w-full mt-2" size="sm" variant="outline" onClick={refreshProfile}>
              Recarregar Perfil
            </Button>
          </CardContent>
        </Card>

        {/* Console/Logs */}
        <Card className="md:col-span-1 shadow-soft">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Terminal className="w-5 h-5 text-slate-500" />
              Logs Recentes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-slate-950 text-[10px] font-mono p-3 rounded-lg h-32 overflow-y-auto text-slate-300">
              {logs.length === 0 && <span className="text-slate-600">Nenhum log disponível...</span>}
              {logs.map((l, i) => (
                <div key={i} className="mb-1 leading-relaxed">
                  <span className="text-slate-500">[{l.t}]</span>{' '}
                  <span className={l.type === 'error' ? 'text-red-400' : l.type === 'warn' ? 'text-amber-400' : 'text-blue-300'}>
                    {l.msg}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Profile Details */}
      {profile && (
        <Card className="shadow-soft">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              Dados do Perfil
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider mb-1">ID da Família</p>
              <p className="font-mono text-[10px] truncate">{profile.household_id || "Não vinculado"}</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider mb-1">Papel (Role)</p>
              <Badge variant="outline" className="capitalize">{profile.role}</Badge>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider mb-1">Tipo de Conta</p>
              <span className="font-medium capitalize">{profile.account_type}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Troubleshooting Guide */}
      <div className="bg-amber-50 dark:bg-amber-950 p-6 rounded-xl border border-amber-200 dark:border-amber-900">
        <h3 className="text-sm font-bold text-amber-800 dark:text-amber-200 mb-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5" /> Guia de Resolução de Problemas
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-amber-700 dark:text-amber-300">
          <div className="space-y-2">
            <p className="font-bold">1. O app fica em loop de carregamento?</p>
            <p>Geralmente causado por uma falha no `getSession()` do Supabase. Use o botão <b>Limpar Cache</b> acima e tente entrar novamente.</p>
          </div>
          <div className="space-y-2">
            <p className="font-bold">2. Logado mas sem dados?</p>
            <p>Verifique se o <b>Perfil Sync</b> está verde. Se estiver pendente, seu registro no banco de dados não foi criado ou o RLS está bloqueando seu acesso.</p>
          </div>
          <div className="space-y-2">
            <p className="font-bold">3. Sessão expira rápido demais?</p>
            <p>O navegador pode estar bloqueando cookies de terceiros ou o armazenamento local. Certifique-se de que o site tem permissão para salvar dados.</p>
          </div>
          <div className="space-y-2">
            <p className="font-bold">4. Erro de Conexão com o Banco?</p>
            <p>Verifique se você tem conexão com a internet e se as chaves do Supabase nas configurações do projeto estão corretas.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthDebug;
