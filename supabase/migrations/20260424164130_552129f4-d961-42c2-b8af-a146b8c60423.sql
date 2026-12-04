-- 1. Garantir que a estrutura de perfis suporta roles
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='role') THEN
        ALTER TABLE public.profiles ADD COLUMN role TEXT DEFAULT 'user';
    END IF;
END $$;

-- 2. Criar tabela de auditoria se não existir
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID REFERENCES auth.users(id),
    action TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    details JSONB,
    ip_address TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- 3. Habilitar RLS
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- 4. Políticas para Auditoria
DROP POLICY IF EXISTS "Admins can view all logs" ON public.admin_audit_logs;
CREATE POLICY "Admins can view all logs" 
ON public.admin_audit_logs FOR SELECT 
USING (
    EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = auth.uid() AND role = 'admin'
    )
);

-- 5. Função para registrar logs via RPC se necessário
CREATE OR REPLACE FUNCTION public.log_admin_action(
    p_action TEXT,
    p_target_type TEXT DEFAULT NULL,
    p_target_id TEXT DEFAULT NULL,
    p_details JSONB DEFAULT NULL
) RETURNS VOID AS $$
BEGIN
    INSERT INTO public.admin_audit_logs (admin_id, action, target_type, target_id, details)
    VALUES (auth.uid(), p_action, p_target_type, p_target_id, p_details);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Garantir que o usuário admin@admin.com existe e é admin
-- Nota: O usuário auth já deve existir, vamos apenas garantir o perfil
DO $$
DECLARE
    v_user_id UUID;
BEGIN
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'admin@admin.com';
    
    IF v_user_id IS NOT NULL THEN
        -- Atualizar metadados do auth.users
        UPDATE auth.users 
        SET raw_app_meta_data = raw_app_meta_data || '{"role": "admin"}'::jsonb
        WHERE id = v_user_id;

        -- Garantir perfil
        INSERT INTO public.profiles (id, role, full_name)
        VALUES (v_user_id, 'admin', 'Administrador Principal')
        ON CONFLICT (id) DO UPDATE SET role = 'admin';
    END IF;
END $$;
