import { createContext, useContext, useEffect, useState, useRef, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

type PersonScope = "pessoa_a" | "pessoa_b" | "casal";
type UserRole = "owner" | "member" | "educator" | "admin";

interface Profile {
  id: string;
  household_id: string | null;
  role: UserRole;
  email: string | null;
  full_name: string | null;
  account_type: "individual" | "casal" | "empresa";
  person_a_name: string | null;
  person_b_name: string | null;
  status?: string | null;
  onboarding_completed?: boolean;
  onboarding_step?: number;
}

interface AuthCtx {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  scope: PersonScope;
  setScope: (s: PersonScope) => void;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  getPersonLabel: (person: string) => string;
}

const Ctx = createContext<AuthCtx | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const activeUserId = useRef<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [scope, setScopeState] = useState<PersonScope>(
    (localStorage.getItem("dagrana:scope") as PersonScope) || "casal"
  );

  const fetchProfile = async (userId: string) => {
    try {
      console.log(`Buscando perfil para o usuário: ${userId}`);
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
        
      if (error) {
        console.error("Erro ao buscar perfil:", error);
        if (error.code !== "PGRST116") {
          toast.error("Erro ao carregar perfil.");
        }
      }

      if (activeUserId.current !== userId) return;
      if (data) {
        // Auto-recuperação: se o perfil existe mas não tem household, 
        // a trigger no banco deve ter resolvido, mas vamos forçar um update/refresh se necessário.
        if (!data.household_id) {
          console.warn("Perfil sem household detectado. Tentando reparo automático...");
          // Forçar um update vazio para disparar o trigger de segurança no banco
          await supabase.from("profiles").update({ updated_at: new Date().toISOString() }).eq("id", userId);
          // Buscar novamente
          const { data: repairedData } = await supabase.from("profiles").select("*").eq("id", userId).single();
          if (activeUserId.current === userId) setProfile(repairedData as Profile);
        } else {
          setProfile(data as Profile);
        }
      } else {
        console.warn("Perfil não encontrado para o usuário.");
        setProfile(null);
      }
    } catch (err) {
      console.error("Erro inesperado no perfil:", err);
    } finally {
      if (activeUserId.current === userId) setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    let timeoutId: ReturnType<typeof setTimeout>;

    const initializeAuth = async () => {
      // Garantia absoluta: se nada acontecer em 3 segundos, liberamos o app
      timeoutId = setTimeout(() => {
        if (mounted) {
          setLoading(prev => {
            if (prev) {
              console.warn("Auth Timeout [Geral]: Forçando fim do loading após 3s.");
              return false;
            }
            return prev;
          });
        }
      }, 3000);

      try {
        console.log("Iniciando boot do sistema (Auth)...");
        const { data: { session: currentSession }, error } = await supabase.auth.getSession();
        
        if (!mounted) return;

        if (error) {
          console.error("Erro crítico na sessão:", error);
          setLoading(false);
          return;
        }

        if (currentSession) {
          console.log("Sessão ativa encontrada. Carregando perfil...");
          activeUserId.current = currentSession.user.id;
          setSession(currentSession);
          setUser(currentSession.user);
          await fetchProfile(currentSession.user.id);
        } else {
          console.log("Nenhuma sessão ativa. Liberando para login.");
          setLoading(false);
        }
      } catch (err) {
        console.error("Falha catastrófica no boot:", err);
        if (mounted) setLoading(false);
      }
    };

    initializeAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, currentSession) => {
      if (!mounted) return;

      console.log(`Evento Auth Detectado: ${event}`);
      
      if (activeUserId.current !== (currentSession?.user.id ?? null)) {
        activeUserId.current = currentSession?.user.id ?? null;
        setProfile(null);
        queryClient.clear();
      }
      if (event === 'SIGNED_OUT' || (event === 'USER_UPDATED' && !currentSession)) {
        setSession(null);
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      if (currentSession) {
        setSession(currentSession);
        setUser(currentSession.user);
        // Consultas do banco não devem ser aguardadas dentro do callback de Auth,
        // pois podem disputar o mesmo bloqueio interno da atualização da sessão.
        const userId = currentSession.user.id;
        window.setTimeout(() => {
          if (mounted) void fetchProfile(userId);
        }, 0);
      } else {
        setSession(null);
        setUser(null);
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      if (timeoutId) clearTimeout(timeoutId);
      subscription.unsubscribe();
    };
  }, []);

  const refreshProfile = async () => {
    if (user) await fetchProfile(user.id);
  };

  const setScope = (s: PersonScope) => {
    setScopeState(s);
    localStorage.setItem("dagrana:scope", s);
  };

  const getPersonLabel = (person: string) => {
    if (profile?.account_type === "individual") return "Eu";
    if (person === "pessoa_a") return profile?.person_a_name || "Pessoa A";
    if (person === "pessoa_b") return profile?.person_b_name || "Pessoa B";
    return "Casal";
  };

  const signOut = async () => {
    try {
      console.log("Iniciando processo de logout completo...");
      setLoading(true);
      
      // 1. Chamar signOut do Supabase para invalidar sessão no servidor
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error("Erro ao encerrar sessão no Supabase:", error);
      }
      
      // 2. Limpar todos os estados locais IMEDIATAMENTE
      setSession(null);
      setUser(null);
      setProfile(null);
      
      // 3. Limpar armazenamentos persistentes
      localStorage.clear(); // Limpa escopo, temas e tokens residuais
      sessionStorage.clear();
      
      // 4. Feedback ao usuário
      toast.success("Você saiu da sua conta com segurança.");
      
      console.log("Logout concluído. Redirecionando para login...");
      
      // 5. Redirecionamento RADICAL para limpar qualquer cache de memória/JS
      // Isso interrompe qualquer loop ou requisição pendente reiniciando o estado do navegador
      window.location.href = '/auth';
      
    } catch (error: any) {
      console.error("Erro crítico no SignOut:", error);
      // Mesmo com erro, tentamos o redirecionamento forçado
      window.location.href = '/auth';
    } finally {
      // O location.href já recarrega, mas por precaução:
      setLoading(false);
    }
  };

  return (
    <Ctx.Provider value={{ user, session, profile, loading, scope, setScope, signOut, refreshProfile, getPersonLabel }}>
      {children}
    </Ctx.Provider>
  );
};

export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) {
    // Fallback seguro: durante HMR ou montagem inicial, evitar crash da árvore.
    console.warn("useAuth sem AuthProvider — retornando estado padrão (não autenticado).");
    return {
      user: null,
      session: null,
      profile: null,
      loading: false,
      scope: "casal" as const,
      setScope: () => {},
      signOut: async () => {},
      refreshProfile: async () => {},
      getPersonLabel: () => "",
    } as AuthCtx;
  }
  return c;
};