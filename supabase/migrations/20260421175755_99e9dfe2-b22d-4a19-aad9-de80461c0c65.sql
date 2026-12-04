-- Function to automatically set household_id based on user's profile
CREATE OR REPLACE FUNCTION public.set_household_id_from_profile()
RETURNS TRIGGER AS $$
DECLARE
  u_household_id UUID;
BEGIN
  -- Find the user's household_id
  SELECT household_id INTO u_household_id FROM public.profiles WHERE id = NEW.user_id;
  
  -- Set it on the new record
  NEW.household_id := u_household_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Apply trigger to all relevant tables
CREATE TRIGGER set_bank_accounts_household_id BEFORE INSERT ON public.bank_accounts
FOR EACH ROW EXECUTE FUNCTION public.set_household_id_from_profile();

CREATE TRIGGER set_transactions_household_id BEFORE INSERT ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.set_household_id_from_profile();

CREATE TRIGGER set_budgets_household_id BEFORE INSERT ON public.budgets
FOR EACH ROW EXECUTE FUNCTION public.set_household_id_from_profile();

CREATE TRIGGER set_credit_cards_household_id BEFORE INSERT ON public.credit_cards
FOR EACH ROW EXECUTE FUNCTION public.set_household_id_from_profile();

CREATE TRIGGER set_categories_household_id BEFORE INSERT ON public.categories
FOR EACH ROW EXECUTE FUNCTION public.set_household_id_from_profile();
