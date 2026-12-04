DROP POLICY IF EXISTS "Public notifications are viewable by everyone" ON public.global_notifications;
DROP POLICY IF EXISTS "Admins can manage global notifications" ON public.global_notifications;
CREATE POLICY "Users view active notifications for everyone" ON public.global_notifications
  FOR SELECT TO authenticated
  USING (is_active = true AND (expires_at IS NULL OR expires_at > now()) AND (target_role IS NULL OR target_role IN ('all','user')));
CREATE POLICY "Admins manage global notifications" ON public.global_notifications
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin'));