-- 1) Fix mutable search_path on remaining SECURITY DEFINER functions
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = public;
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = public;
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = public;
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = public;
ALTER FUNCTION public.check_transaction_overdue() SET search_path = public;

-- 2) Revoke EXECUTE from anon/authenticated for internal-only SECURITY DEFINER functions
-- Triggers
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_setup() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_notification_settings() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_updated_at() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_budget_limits() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_bank_account_balance() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_household_id_from_profile() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.add_business_creator_as_admin() FROM anon, authenticated;

-- Cron / service
REVOKE EXECUTE ON FUNCTION public.check_transaction_overdue() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.cleanup_expired_password_resets() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_reset_attempts(text) FROM anon, authenticated;

-- Admin-only
REVOKE EXECUTE ON FUNCTION public.promote_to_admin(text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_admin_action(text, text, text, jsonb) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_get_system_stats() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_failed_login(uuid, text, text, jsonb) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_system_event(uuid, text, text, text, jsonb) FROM anon, authenticated;

-- Email queue (service role only)
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM anon, authenticated;

-- RLS-only helpers (used inside policies; do not need direct invocation)
REVOKE EXECUTE ON FUNCTION public.has_business_access(uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_admin(uuid) FROM anon, authenticated;

-- 3) password_resets: explicit deny-all policy (service_role bypasses RLS)
DROP POLICY IF EXISTS "Deny all client access" ON public.password_resets;
CREATE POLICY "Deny all client access"
ON public.password_resets
AS RESTRICTIVE
FOR ALL
TO anon, authenticated
USING (false)
WITH CHECK (false);