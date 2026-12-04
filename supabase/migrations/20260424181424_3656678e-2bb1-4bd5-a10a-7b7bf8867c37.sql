-- 1. CLEAN UP REDUNDANT TRIGGERS
DROP TRIGGER IF EXISTS on_auth_user_created_setup ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created_notification_settings ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- 2. CREATE A UNIFIED, ROBUST HANDLE_NEW_USER FUNCTION
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  new_household_id UUID;
  full_name_val TEXT;
BEGIN
  -- Get full name from metadata or email
  full_name_val := COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1));

  -- Create a default household
  INSERT INTO public.households (name)
  VALUES ('Minha Conta')
  RETURNING id INTO new_household_id;

  -- Create the profile
  INSERT INTO public.profiles (
    id, 
    email,
    household_id, 
    role, 
    full_name,
    person_a_name,
    person_b_name,
    account_type,
    status
  )
  VALUES (
    NEW.id, 
    NEW.email,
    new_household_id, 
    'owner', 
    full_name_val,
    'Pessoa A',
    'Pessoa B',
    'individual',
    'active'
  )
  ON CONFLICT (id) DO UPDATE
  SET 
    email = EXCLUDED.email,
    household_id = COALESCE(profiles.household_id, EXCLUDED.household_id),
    full_name = COALESCE(profiles.full_name, EXCLUDED.full_name),
    status = 'active';

  -- Create default finance profiles
  INSERT INTO public.finance_profiles (household_id, name, type)
  VALUES 
    (new_household_id, 'Pessoa A', 'person_a'),
    (new_household_id, 'Pessoa B', 'person_b'),
    (new_household_id, 'Casal', 'couple')
  ON CONFLICT DO NOTHING;

  -- Create default categories
  INSERT INTO public.categories (user_id, household_id, name, icon, color, type)
  VALUES
    (NEW.id, new_household_id, 'Alimentação', 'UtensilsCrossed', '#f59e0b', 'expense'),
    (NEW.id, new_household_id, 'Transporte', 'Car', '#3b82f6', 'expense'),
    (NEW.id, new_household_id, 'Moradia', 'Home', '#8b5cf6', 'expense'),
    (NEW.id, new_household_id, 'Salário', 'TrendingUp', '#22c55e', 'income')
  ON CONFLICT DO NOTHING;

  -- Create initial notification settings
  INSERT INTO public.user_notification_settings (user_id, email_enabled, push_enabled)
  VALUES (NEW.id, true, true)
  ON CONFLICT (user_id) DO NOTHING;

  -- Also create initial bank accounts for new users
  INSERT INTO public.bank_accounts (user_id, household_id, name, kind, color) VALUES
    (NEW.id, new_household_id, 'Carteira', 'wallet', '#10b981'),
    (NEW.id, new_household_id, 'Conta principal', 'bank', '#3b82f6')
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3. RE-ATTACH THE UNIFIED TRIGGER
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. IMPLEMENT IS_ADMIN SECURITY DEFINER FUNCTION
CREATE OR REPLACE FUNCTION public.is_admin(user_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = user_id AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 5. UPDATE RLS POLICIES TO USE IS_ADMIN FUNCTION
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles" ON public.profiles
FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can view all accounts" ON public.bank_accounts;
CREATE POLICY "Admins can view all accounts" ON public.bank_accounts
FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can view all transactions" ON public.transactions;
CREATE POLICY "Admins can view all transactions" ON public.transactions
FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

-- 6. FINAL CLEANUP OF NULLS IN AUTH.USERS
UPDATE auth.users
SET
  email_change = COALESCE(email_change, ''),
  email_change_token_new = COALESCE(email_change_token_new, ''),
  email_change_token_current = COALESCE(email_change_token_current, ''),
  confirmation_token = COALESCE(confirmation_token, ''),
  recovery_token = COALESCE(recovery_token, ''),
  reauthentication_token = COALESCE(reauthentication_token, ''),
  phone_change = COALESCE(phone_change, ''),
  phone_change_token = COALESCE(phone_change_token, '');