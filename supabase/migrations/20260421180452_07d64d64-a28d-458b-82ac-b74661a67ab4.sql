CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)), 'owner');

  INSERT INTO public.categories (user_id, name, icon, color, type) VALUES
    (NEW.id, 'Alimentação', 'UtensilsCrossed', '#f59e0b', 'expense'),
    (NEW.id, 'Transporte', 'Car', '#3b82f6', 'expense'),
    (NEW.id, 'Moradia', 'Home', '#8b5cf6', 'expense'),
    (NEW.id, 'Lazer', 'PartyPopper', '#ec4899', 'expense'),
    (NEW.id, 'Saúde', 'HeartPulse', '#ef4444', 'expense'),
    (NEW.id, 'Educação', 'GraduationCap', '#06b6d4', 'expense'),
    (NEW.id, 'Outros', 'Tag', '#64748b', 'expense'),
    (NEW.id, 'Salário', 'Wallet', '#10b981', 'income'),
    (NEW.id, 'Outras receitas', 'TrendingUp', '#22c55e', 'income');

  -- Fix table name to bank_accounts
  -- Also assuming 'kind' was meant to be 'type' or similar
  INSERT INTO public.bank_accounts (user_id, name, type, color) VALUES
    (NEW.id, 'Carteira', 'wallet', '#10b981'),
    (NEW.id, 'Conta principal', 'bank', '#3b82f6');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
