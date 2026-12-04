-- Function to get credit card spent for current cycle
CREATE OR REPLACE FUNCTION public.get_card_spent_for_cycle(p_card_id UUID)
RETURNS NUMERIC AS $$
DECLARE
    v_closing_day INTEGER;
    v_start_date DATE;
    v_spent NUMERIC;
BEGIN
    SELECT closing_day INTO v_closing_day FROM public.credit_cards WHERE id = p_card_id;
    
    -- Current cycle start is the closing day of last month or this month
    IF EXTRACT(DAY FROM now()) >= v_closing_day THEN
        v_start_date := make_date(EXTRACT(YEAR FROM now())::int, EXTRACT(MONTH FROM now())::int, v_closing_day);
    ELSE
        v_start_date := make_date(EXTRACT(YEAR FROM now())::int, EXTRACT(MONTH FROM now())::int, v_closing_day) - INTERVAL '1 month';
    END IF;

    SELECT COALESCE(SUM(amount), 0) INTO v_spent
    FROM public.transactions
    WHERE credit_card_id = p_card_id
      AND date >= v_start_date;

    RETURN v_spent;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Function to get total spent for a month
CREATE OR REPLACE FUNCTION public.get_user_monthly_spent(p_user_id UUID, p_month INTEGER, p_year INTEGER)
RETURNS NUMERIC AS $$
DECLARE
    v_spent NUMERIC;
BEGIN
    SELECT COALESCE(SUM(amount), 0) INTO v_spent
    FROM public.transactions
    WHERE user_id = p_user_id
      AND type = 'expense'
      AND EXTRACT(MONTH FROM date) = p_month
      AND EXTRACT(YEAR FROM date) = p_year;

    RETURN v_spent;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Function to get average spent over last X months
CREATE OR REPLACE FUNCTION public.get_user_avg_spent(p_user_id UUID, p_months INTEGER)
RETURNS NUMERIC AS $$
DECLARE
    v_avg NUMERIC;
BEGIN
    SELECT COALESCE(SUM(amount) / p_months, 0) INTO v_avg
    FROM public.transactions
    WHERE user_id = p_user_id
      AND type = 'expense'
      AND date >= now() - (p_months || ' months')::interval
      AND date < make_date(EXTRACT(YEAR FROM now())::int, EXTRACT(MONTH FROM now())::int, 1); -- exclude current month

    RETURN v_avg;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
