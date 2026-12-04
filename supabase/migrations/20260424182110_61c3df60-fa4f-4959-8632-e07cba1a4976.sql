-- Function to increment attempts
CREATE OR REPLACE FUNCTION public.increment_reset_attempts(p_email TEXT)
RETURNS void AS $$
BEGIN
    UPDATE public.password_resets
    SET attempts = attempts + 1
    WHERE email = p_email AND used = FALSE AND expires_at > NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
