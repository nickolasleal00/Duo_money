-- Fix search_path for security
ALTER FUNCTION public.handle_new_user_setup() SET search_path = public;

-- Add policies for educator_connections
CREATE POLICY "Educators can view their own connections" ON public.educator_connections
  FOR SELECT USING (educator_id = auth.uid());

CREATE POLICY "Owners can manage connections to their household" ON public.educator_connections
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.household_id = educator_connections.household_id AND profiles.role = 'owner')
  );
