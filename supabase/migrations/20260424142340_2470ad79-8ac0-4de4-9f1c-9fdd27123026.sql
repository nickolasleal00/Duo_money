-- Ensure the profiles table has the correct structure for roles
-- (Assuming it already does based on previous tool outputs)

-- Create a function to promote a specific email to admin
CREATE OR REPLACE FUNCTION public.promote_to_admin(target_email TEXT)
RETURNS VOID AS $$
DECLARE
    target_user_id UUID;
BEGIN
    SELECT id INTO target_user_id FROM auth.users WHERE email = target_email;
    
    IF target_user_id IS NOT NULL THEN
        UPDATE public.profiles 
        SET role = 'admin' 
        WHERE id = target_user_id;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Note: The user admin@admin needs to be created via the Auth UI first 
-- or via an Edge Function because we can't safely hash passwords in raw SQL 
-- without extensions like pgcrypto being enabled and configured correctly.
