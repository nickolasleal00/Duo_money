CREATE OR REPLACE FUNCTION public.get_user_monthly_spent(p_user_id uuid, p_month integer, p_year integer)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_spent NUMERIC;
BEGIN
  IF auth.uid() IS NULL OR (p_user_id <> auth.uid() AND NOT public.is_admin(auth.uid())) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  SELECT COALESCE(SUM(amount), 0) INTO v_spent FROM public.transactions
  WHERE user_id = p_user_id AND type = 'expense'
    AND EXTRACT(MONTH FROM date) = p_month AND EXTRACT(YEAR FROM date) = p_year;
  RETURN v_spent;
END $$;

CREATE OR REPLACE FUNCTION public.get_user_avg_spent(p_user_id uuid, p_months integer)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_avg NUMERIC;
BEGIN
  IF auth.uid() IS NULL OR (p_user_id <> auth.uid() AND NOT public.is_admin(auth.uid())) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF p_months IS NULL OR p_months < 1 OR p_months > 60 THEN RAISE EXCEPTION 'Período inválido'; END IF;
  SELECT COALESCE(SUM(amount) / p_months, 0) INTO v_avg FROM public.transactions
  WHERE user_id = p_user_id AND type = 'expense'
    AND date >= now() - (p_months || ' months')::interval
    AND date < make_date(EXTRACT(YEAR FROM now())::int, EXTRACT(MONTH FROM now())::int, 1);
  RETURN v_avg;
END $$;

REVOKE EXECUTE ON FUNCTION public.get_user_monthly_spent(uuid, integer, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_user_avg_spent(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_monthly_spent(uuid, integer, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_avg_spent(uuid, integer) TO authenticated, service_role;