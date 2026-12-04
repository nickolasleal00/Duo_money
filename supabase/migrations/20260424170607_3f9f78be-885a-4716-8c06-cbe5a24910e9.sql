-- Update the setup function to be more robust
CREATE OR REPLACE FUNCTION public.handle_new_user_setup()
RETURNS TRIGGER AS $$
DECLARE
  new_household_id UUID;
  full_name_val TEXT;
BEGIN
  -- 1. Get full name from metadata or email
  full_name_val := COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1));

  -- 2. Create a default household for the new user
  INSERT INTO public.households (name)
  VALUES ('Minha Conta')
  RETURNING id INTO new_household_id;

  -- 3. Create or Update the profile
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

  -- 4. Create default finance profiles
  INSERT INTO public.finance_profiles (household_id, name, type)
  VALUES 
    (new_household_id, 'Pessoa A', 'person_a'),
    (new_household_id, 'Pessoa B', 'person_b'),
    (new_household_id, 'Casal', 'couple')
  ON CONFLICT DO NOTHING;

  -- 5. Create default categories
  INSERT INTO public.categories (user_id, household_id, name, icon, color, type)
  VALUES
    (NEW.id, new_household_id, 'Alimentação', 'UtensilsCrossed', '#f59e0b', 'expense'),
    (NEW.id, new_household_id, 'Transporte', 'Car', '#3b82f6', 'expense'),
    (NEW.id, new_household_id, 'Moradia', 'Home', '#8b5cf6', 'expense'),
    (NEW.id, new_household_id, 'Salário', 'TrendingUp', '#22c55e', 'income')
  ON CONFLICT DO NOTHING;

  -- 6. Create initial notification settings
  INSERT INTO public.user_notification_settings (user_id, email_enabled, push_enabled)
  VALUES (NEW.id, true, true)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
