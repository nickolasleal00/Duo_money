DROP POLICY IF EXISTS "Admins can do everything on system_logs" ON public.system_logs;
CREATE POLICY "Admins can do everything on system_logs" ON public.system_logs FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins can do everything on global_settings" ON public.global_settings;
CREATE POLICY "Admins can do everything on global_settings" ON public.global_settings FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins can do everything on notifications" ON public.notifications;
CREATE POLICY "Admins can do everything on notifications" ON public.notifications FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Users can view active notifications" ON public.notifications;
CREATE POLICY "Users can view active notifications" ON public.notifications FOR SELECT TO authenticated USING (is_active = true AND (target_role IN ('all','user','owner') OR (target_role = 'admin' AND public.is_admin(auth.uid()))));
DROP POLICY IF EXISTS "Admins can view all logs" ON public.admin_audit_logs;
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admins can view audit logs" ON public.admin_audit_logs FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins can insert logs" ON public.admin_audit_logs;
CREATE POLICY "Admins can insert logs" ON public.admin_audit_logs FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins have full access to system_health" ON public.system_health;
CREATE POLICY "Admins have full access to system_health" ON public.system_health FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins have full access to security_alerts" ON public.security_alerts;
CREATE POLICY "Admins have full access to security_alerts" ON public.security_alerts FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins can view email logs" ON public.email_logs;
CREATE POLICY "Admins can view email logs" ON public.email_logs FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins can view backups" ON public.system_backups;
CREATE POLICY "Admins can view backups" ON public.system_backups FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Owners can update their household" ON public.households;
CREATE POLICY "Owners can update their household" ON public.households FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.household_id = households.id))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.household_id = households.id));
DROP POLICY IF EXISTS "Owners can manage connections to their household" ON public.educator_connections;
CREATE POLICY "Owners can manage connections to their household" ON public.educator_connections FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.household_id = educator_connections.household_id))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.household_id = educator_connections.household_id));