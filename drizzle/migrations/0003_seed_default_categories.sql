CREATE OR REPLACE FUNCTION public.seed_default_categories(p_user uuid, p_household uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_user IS NULL OR p_household IS NULL THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM public.categories WHERE household_id = p_household AND business_id IS NULL) THEN RETURN; END IF;
  INSERT INTO public.categories (user_id, household_id, name, icon, color, type) VALUES
    (p_user, p_household, 'Alimentação', 'UtensilsCrossed', '#f59e0b', 'expense'),
    (p_user, p_household, 'Transporte', 'Car', '#3b82f6', 'expense'),
    (p_user, p_household, 'Moradia', 'Home', '#8b5cf6', 'expense'),
    (p_user, p_household, 'Lazer', 'PartyPopper', '#ec4899', 'expense'),
    (p_user, p_household, 'Saúde', 'HeartPulse', '#ef4444', 'expense'),
    (p_user, p_household, 'Educação', 'GraduationCap', '#06b6d4', 'expense'),
    (p_user, p_household, 'Contas & Boletos', 'Receipt', '#64748b', 'expense'),
    (p_user, p_household, 'Outros', 'Tag', '#94a3b8', 'expense'),
    (p_user, p_household, 'Salário', 'TrendingUp', '#22c55e', 'income'),
    (p_user, p_household, 'Rendimentos', 'PiggyBank', '#10b981', 'income'),
    (p_user, p_household, 'Outras receitas', 'Plus', '#14b8a6', 'income');
END $$;
REVOKE EXECUTE ON FUNCTION public.seed_default_categories(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.seed_categories_on_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.household_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.household_id IS DISTINCT FROM OLD.household_id) THEN
    BEGIN
      PERFORM public.seed_default_categories(NEW.id, NEW.household_id);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'seed categories failed: %', SQLERRM;
    END;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.seed_categories_on_profile() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS zz_seed_categories_on_profile ON public.profiles;
CREATE TRIGGER zz_seed_categories_on_profile AFTER INSERT OR UPDATE OF household_id ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.seed_categories_on_profile();

DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT DISTINCT ON (household_id) id, household_id FROM public.profiles WHERE household_id IS NOT NULL ORDER BY household_id, created_at LOOP
    PERFORM public.seed_default_categories(p.id, p.household_id);
  END LOOP;
END $$;