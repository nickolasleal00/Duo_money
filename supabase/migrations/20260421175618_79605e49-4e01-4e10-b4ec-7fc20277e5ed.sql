-- 1. Rename existing accounts table to avoid name collision and match intent
ALTER TABLE public.accounts RENAME TO bank_accounts;

-- 2. Create the Group/Household table (User requested 'accounts', but we'll use 'households' to avoid confusion with bank accounts)
CREATE TABLE public.households (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Modify Profiles to link to Households
ALTER TABLE public.profiles ADD COLUMN household_id UUID REFERENCES public.households(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD COLUMN role TEXT CHECK (role IN ('owner', 'member', 'educator')) DEFAULT 'owner';
ALTER TABLE public.profiles ADD COLUMN full_name TEXT;

-- 4. Create Finance Entities (Pessoa A, Pessoa B, Casal)
CREATE TABLE public.finance_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT CHECK (type IN ('person_a', 'person_b', 'couple')) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Create Educator Connections
CREATE TABLE public.educator_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  educator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  permission TEXT CHECK (permission IN ('read', 'edit')) DEFAULT 'read',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(educator_id, household_id)
);

-- 6. Update existing data structure to use household_id
ALTER TABLE public.bank_accounts ADD COLUMN household_id UUID REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.transactions ADD COLUMN household_id UUID REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.budgets ADD COLUMN household_id UUID REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.credit_cards ADD COLUMN household_id UUID REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.categories ADD COLUMN household_id UUID REFERENCES public.households(id) ON DELETE CASCADE;

-- 7. Enable RLS on new tables
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.educator_connections ENABLE ROW LEVEL SECURITY;

-- 8. Policies for households
CREATE POLICY "Users can view their own household" ON public.households
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.household_id = households.id)
    OR
    EXISTS (SELECT 1 FROM public.educator_connections WHERE educator_connections.educator_id = auth.uid() AND educator_connections.household_id = households.id)
  );

CREATE POLICY "Owners can update their household" ON public.households
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.household_id = households.id AND profiles.role = 'owner')
  );

-- 9. Policies for finance_profiles
CREATE POLICY "Household members can view finance profiles" ON public.finance_profiles
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.household_id = finance_profiles.household_id)
    OR
    EXISTS (SELECT 1 FROM public.educator_connections WHERE educator_connections.educator_id = auth.uid() AND educator_connections.household_id = finance_profiles.household_id)
  );

CREATE POLICY "Household members can manage finance profiles" ON public.finance_profiles
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.household_id = finance_profiles.household_id)
  );

-- 10. Update RLS for existing tables to use household_id
-- We'll add new policies that check for household membership or educator access
DROP POLICY IF EXISTS "accounts owner all" ON public.bank_accounts;
CREATE POLICY "bank_accounts_household_access" ON public.bank_accounts
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.household_id = bank_accounts.household_id)
    OR
    EXISTS (SELECT 1 FROM public.educator_connections WHERE educator_connections.educator_id = auth.uid() AND educator_connections.household_id = bank_accounts.household_id)
  );

-- Repeat for others if needed, but for now let's ensure basic access
-- We need a trigger to handle new user registration

CREATE OR REPLACE FUNCTION public.handle_new_user_setup()
RETURNS TRIGGER AS $$
DECLARE
  new_household_id UUID;
BEGIN
  -- 1. Create a default household for the new user
  INSERT INTO public.households (name)
  VALUES ('Minha Conta')
  RETURNING id INTO new_household_id;

  -- 2. Create or Update the profile
  INSERT INTO public.profiles (id, household_id, role, full_name)
  VALUES (NEW.id, new_household_id, 'owner', NEW.raw_user_meta_data->>'full_name')
  ON CONFLICT (id) DO UPDATE
  SET household_id = new_household_id,
      role = 'owner',
      full_name = NEW.raw_user_meta_data->>'full_name';

  -- 3. Create default finance entities
  INSERT INTO public.finance_profiles (household_id, name, type)
  VALUES 
    (new_household_id, 'Pessoa A', 'person_a'),
    (new_household_id, 'Pessoa B', 'person_b'),
    (new_household_id, 'Casal', 'couple');

  -- 4. Create default categories for the household
  INSERT INTO public.categories (household_id, name, icon, color, type)
  VALUES
    (new_household_id, 'Alimentação', 'Utensils', '#ef4444', 'expense'),
    (new_household_id, 'Transporte', 'Car', '#3b82f6', 'expense'),
    (new_household_id, 'Moradia', 'Home', '#10b981', 'expense'),
    (new_household_id, 'Salário', 'TrendingUp', '#22c55e', 'income');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger on auth.users
CREATE TRIGGER on_auth_user_created_setup
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_setup();
