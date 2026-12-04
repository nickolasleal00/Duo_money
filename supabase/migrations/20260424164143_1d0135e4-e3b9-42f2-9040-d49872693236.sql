-- Corrigir search_path da função de log para evitar ataques de shadowing
ALTER FUNCTION public.log_admin_action(TEXT, TEXT, TEXT, JSONB) SET search_path = public;

-- Garantir que a tabela profiles tem RLS habilitado (caso o linter tenha detectado ela)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Adicionar política de inserção de log (necessária para que a função RPC funcione se chamada pelo admin)
DROP POLICY IF EXISTS "Admins can insert logs" ON public.admin_audit_logs;
CREATE POLICY "Admins can insert logs" 
ON public.admin_audit_logs FOR INSERT 
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = auth.uid() AND role = 'admin'
    )
);
