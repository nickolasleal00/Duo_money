-- 1. Estrutura de Auditoria
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID REFERENCES auth.users(id),
    action TEXT NOT NULL,
    target_table TEXT,
    target_id TEXT,
    details JSONB,
    ip_address TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Notificações Globais
CREATE TABLE IF NOT EXISTS public.global_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by UUID REFERENCES auth.users(id),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    target_role TEXT DEFAULT 'all', -- 'all', 'owner', 'member', etc
    is_active BOOLEAN DEFAULT true,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Habilitar RLS e configurar políticas para Admin Global
-- Vamos garantir que o admin possa ver TUDO sem depender de household_id

-- Permitir que ADMIN veja todas as transações
DROP POLICY IF EXISTS "Admins can view all transactions" ON public.transactions;
CREATE POLICY "Admins can view all transactions" 
ON public.transactions FOR SELECT 
USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Permitir que ADMIN veja todas as contas
DROP POLICY IF EXISTS "Admins can view all accounts" ON public.bank_accounts;
CREATE POLICY "Admins can view all accounts" 
ON public.bank_accounts FOR SELECT 
USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Permitir que ADMIN veja todos os perfis
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles" 
ON public.profiles FOR ALL 
USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- 4. Funções Administrativas
CREATE OR REPLACE FUNCTION public.admin_get_system_stats()
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT json_build_object(
        'total_users', (SELECT count(*) FROM public.profiles),
        'total_accounts', (SELECT count(*) FROM public.bank_accounts),
        'total_transactions', (SELECT count(*) FROM public.transactions),
        'total_volume', (SELECT coalesce(sum(amount), 0) FROM public.transactions)
    ) INTO result;
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
