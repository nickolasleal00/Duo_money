-- 1. Garantir tabela e política sem erros
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID REFERENCES auth.users(id),
    action TEXT NOT NULL,
    category TEXT,
    target_id TEXT,
    details JSONB,
    ip_address TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view audit logs" ON public.admin_audit_logs;

CREATE POLICY "Admins can view audit logs" 
ON public.admin_audit_logs 
FOR SELECT 
USING (
    EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = auth.uid() AND role = 'admin'
    )
);

-- 2. Seed idempotente do administrador principal
DO $$
DECLARE
    v_user_id UUID;
    v_encrypted_password TEXT;
BEGIN
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'admin@admin.com';

    IF v_user_id IS NULL THEN
        v_encrypted_password := crypt('@dmin123456', gen_salt('bf'));
        
        INSERT INTO auth.users (
            instance_id, id, aud, role, email, encrypted_password, 
            email_confirmed_at, raw_app_meta_data, raw_user_meta_data, 
            created_at, updated_at, confirmation_token, email_change_confirm_status
        ) VALUES (
            '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 
            'authenticated', 'admin@admin.com', v_encrypted_password, now(), 
            '{"provider": "email", "providers": ["email"], "role": "admin"}', 
            '{"full_name": "Administrador Principal"}', now(), now(), '', 0
        ) RETURNING id INTO v_user_id;

        INSERT INTO auth.identities (
            id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
        ) VALUES (
            v_user_id, v_user_id, format('{"sub": "%s", "email": "%s"}', v_user_id, 'admin@admin.com')::jsonb, 
            'email', now(), now(), now()
        );

        INSERT INTO public.profiles (id, email, full_name, role)
        VALUES (v_user_id, 'admin@admin.com', 'Administrador Principal', 'admin')
        ON CONFLICT (id) DO UPDATE 
        SET role = 'admin', email = 'admin@admin.com'
        WHERE public.profiles.role IS NULL;
    ELSE
        UPDATE public.profiles 
        SET email = 'admin@admin.com' 
        WHERE id = v_user_id AND email IS NULL;
    END IF;
END $$;
