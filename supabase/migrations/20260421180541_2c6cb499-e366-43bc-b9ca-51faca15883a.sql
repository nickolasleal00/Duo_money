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
  INSERT INTO public.categories (user_id, household_id, name, icon, color, type)
  VALUES
    (NEW.id, new_household_id, 'Alimentação', 'Utensils', '#ef4444', 'expense'),
    (NEW.id, new_household_id, 'Transporte', 'Car', '#3b82f6', 'expense'),
    (NEW.id, new_household_id, 'Moradia', 'Home', '#10b981', 'expense'),
    (NEW.id, new_household_id, 'Salário', 'TrendingUp', '#22c55e', 'income');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
