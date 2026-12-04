-- Set search_path for the trigger function to improve security
ALTER FUNCTION public.handle_new_user_setup() SET search_path = public;
