-- Secure functions with correct signatures
ALTER FUNCTION public.handle_new_user() SET search_path = public;
ALTER FUNCTION public.handle_new_user_setup() SET search_path = public;
ALTER FUNCTION public.handle_new_user_notification_settings() SET search_path = public;
ALTER FUNCTION public.log_system_event(uuid, text, text, text, jsonb) SET search_path = public;
ALTER FUNCTION public.log_admin_action(text, text, text, jsonb) SET search_path = public;
ALTER FUNCTION public.promote_to_admin(text) SET search_path = public;
ALTER FUNCTION public.admin_get_system_stats() SET search_path = public;
ALTER FUNCTION public.update_bank_account_balance() SET search_path = public;
ALTER FUNCTION public.check_budget_limits() SET search_path = public;
ALTER FUNCTION public.handle_updated_at() SET search_path = public;
ALTER FUNCTION public.set_household_id_from_profile() SET search_path = public;
