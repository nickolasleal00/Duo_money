-- Insert admin user if not exists
DO $$
DECLARE
    new_user_id UUID := gen_random_uuid();
BEGIN
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'admin@admin') THEN
        INSERT INTO auth.users (
            id,
            instance_id,
            email,
            encrypted_password,
            email_confirmed_at,
            raw_app_meta_data,
            raw_user_meta_data,
            aud,
            role,
            created_at,
            updated_at,
            confirmation_token,
            recovery_token,
            email_change_token_new,
            confirmation_sent_at
        ) VALUES (
            new_user_id,
            '00000000-0000-0000-0000-000000000000',
            'admin@admin',
            crypt('admin123456', gen_salt('bf')),
            now(),
            '{"provider":"email","providers":["email"]}',
            '{"full_name":"Sistema Admin"}',
            'authenticated',
            'authenticated',
            now(),
            now(),
            '',
            '',
            '',
            now()
        );

        -- Profile is created by trigger, update its role
        UPDATE public.profiles SET role = 'admin' WHERE id = new_user_id;
    END IF;
END $$;
