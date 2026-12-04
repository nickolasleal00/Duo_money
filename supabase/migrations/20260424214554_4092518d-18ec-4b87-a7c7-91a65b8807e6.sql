-- 1. Ajustar a estrutura da tabela profiles para garantir compatibilidade
-- Verificamos se as colunas necessárias existem ou precisam ser ajustadas
DO $$ 
BEGIN 
    -- Se display_name existe mas full_name não, vamos usar display_name ou criar full_name
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'full_name') THEN
        ALTER TABLE public.profiles ADD COLUMN full_name TEXT;
    END IF;

    -- Garantir que role tenha a constraint correta
    ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('user', 'admin'));
END $$;

-- 2. Corrigir search_path das funções
ALTER FUNCTION public.handle_new_user() SET search_path = public;
ALTER FUNCTION public.update_updated_at_column() SET search_path = public;

-- 3. Atualizar a função handle_new_user para lidar com a estrutura existente
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER AS $$
DECLARE
    name_to_use TEXT;
BEGIN
    name_to_use := COALESCE(
        NEW.raw_user_meta_data->>'full_name', 
        NEW.raw_user_meta_data->>'display_name', 
        SPLIT_PART(NEW.email, '@', 1)
    );

    INSERT INTO public.profiles (id, email, full_name, display_name, role, status)
    VALUES (
        NEW.id, 
        NEW.email, 
        name_to_use,
        name_to_use,
        'user',
        'active'
    )
    ON CONFLICT (id) DO UPDATE 
    SET 
        email = EXCLUDED.email,
        full_name = COALESCE(profiles.full_name, EXCLUDED.full_name),
        display_name = COALESCE(profiles.display_name, EXCLUDED.display_name);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 4. Sincronizar dados faltantes em usuários existentes
UPDATE public.profiles
SET full_name = COALESCE(full_name, display_name, SPLIT_PART(email, '@', 1))
WHERE full_name IS NULL;

-- 5. Garantir que todos os usuários em auth.users tenham um perfil
INSERT INTO public.profiles (id, email, full_name, display_name, role, status)
SELECT 
    id, 
    email, 
    COALESCE(raw_user_meta_data->>'full_name', raw_user_meta_data->>'display_name', SPLIT_PART(email, '@', 1)),
    COALESCE(raw_user_meta_data->>'display_name', SPLIT_PART(email, '@', 1)),
    'user',
    'active'
FROM auth.users
ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;