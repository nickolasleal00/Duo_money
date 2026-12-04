-- 1. Update the role constraint to include all necessary roles
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check 
CHECK (role = ANY (ARRAY['owner'::text, 'member'::text, 'educator'::text, 'admin'::text, 'user'::text]));

-- 2. Fix existing profiles without a household
DO $$
DECLARE
    p RECORD;
    new_h_id UUID;
BEGIN
    FOR p IN SELECT id FROM public.profiles WHERE household_id IS NULL LOOP
        -- Create a new household for this user
        INSERT INTO public.households (name) 
        VALUES ('Minha Conta') 
        RETURNING id INTO new_h_id;
        
        -- Update the profile
        UPDATE public.profiles 
        SET household_id = new_h_id, 
            role = 'owner' 
        WHERE id = p.id;
        
        RAISE NOTICE 'Created household % for profile %', new_h_id, p.id;
    END LOOP;
END $$;

-- 3. Function to handle new user profile initialization
CREATE OR REPLACE FUNCTION public.initialize_new_profile()
RETURNS TRIGGER AS $$
DECLARE
    new_h_id UUID;
BEGIN
    -- Only act if household_id is NULL
    IF NEW.household_id IS NULL THEN
        -- Create a new household
        INSERT INTO public.households (name) 
        VALUES ('Minha Conta') 
        RETURNING id INTO new_h_id;
        
        -- Assign the new household to the profile
        NEW.household_id := new_h_id;
        
        -- Default role is owner for their own household
        IF NEW.role IS NULL OR NEW.role = 'user' THEN
            NEW.role := 'owner';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to initialize profile on creation
DROP TRIGGER IF EXISTS on_profile_created_init ON public.profiles;
CREATE TRIGGER on_profile_created_init
BEFORE INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.initialize_new_profile();

-- 4. Safety net trigger for updates
CREATE OR REPLACE FUNCTION public.ensure_profile_has_household()
RETURNS TRIGGER AS $$
DECLARE
    new_h_id UUID;
BEGIN
    IF NEW.household_id IS NULL THEN
        INSERT INTO public.households (name) VALUES ('Minha Conta') RETURNING id INTO new_h_id;
        NEW.household_id := new_h_id;
        IF NEW.role IS NULL OR NEW.role = 'user' THEN
            NEW.role := 'owner';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS ensure_household_on_update ON public.profiles;
CREATE TRIGGER ensure_household_on_update
BEFORE UPDATE ON public.profiles
FOR EACH ROW
WHEN (NEW.household_id IS NULL)
EXECUTE FUNCTION public.ensure_profile_has_household();
