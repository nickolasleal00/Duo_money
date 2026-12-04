-- System health indicators table
CREATE TABLE IF NOT EXISTS public.system_health (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  indicator_name TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'healthy', -- healthy, warning, critical
  value TEXT,
  last_checked_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  details JSONB
);

-- Security alerts table for suspicious activities
CREATE TABLE IF NOT EXISTS public.security_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL, -- failed_login, multiple_failures_ip, invalid_token
  severity TEXT NOT NULL DEFAULT 'medium', -- low, medium, high, critical
  target_user_id UUID,
  ip_address TEXT,
  details JSONB,
  is_resolved BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolved_by UUID REFERENCES public.profiles(id)
);

-- Enable RLS
ALTER TABLE public.system_health ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_alerts ENABLE ROW LEVEL SECURITY;

-- Admins can do everything
CREATE POLICY "Admins have full access to system_health"
  ON public.system_health
  FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins have full access to security_alerts"
  ON public.security_alerts
  FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Function to record failed login attempts and trigger alerts
CREATE OR REPLACE FUNCTION public.log_failed_login(
  p_user_id UUID DEFAULT NULL,
  p_email TEXT DEFAULT NULL,
  p_ip TEXT DEFAULT NULL,
  p_details JSONB DEFAULT '{}'::jsonb
)
RETURNS VOID AS $$
DECLARE
  v_fail_count INTEGER;
BEGIN
  -- Log the event in system_logs (existing table)
  INSERT INTO public.system_logs (user_id, action, entity_type, details, ip_address)
  VALUES (p_user_id, 'failed_login', 'auth', jsonb_build_object('email', p_email) || p_details, p_ip);

  -- Count recent failures for this IP
  SELECT count(*) INTO v_fail_count
  FROM public.system_logs
  WHERE action = 'failed_login'
    AND ip_address = p_ip
    AND created_at > now() - interval '1 hour';

  -- Create alert if threshold exceeded
  IF v_fail_count >= 5 THEN
    INSERT INTO public.security_alerts (type, severity, ip_address, details)
    VALUES (
      'multiple_failures_ip', 
      'high', 
      p_ip, 
      jsonb_build_object('count', v_fail_count, 'last_email', p_email)
    );
  END IF;

  -- Create individual failed login alert
  INSERT INTO public.security_alerts (type, severity, target_user_id, ip_address, details)
  VALUES (
    'failed_login', 
    'low', 
    p_user_id, 
    p_ip, 
    jsonb_build_object('email', p_email)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Initial health indicators
INSERT INTO public.system_health (indicator_name, status, value)
VALUES 
  ('Database Connectivity', 'healthy', 'Active'),
  ('Auth Service', 'healthy', 'Operational'),
  ('Edge Functions', 'healthy', 'Operational'),
  ('Storage Service', 'healthy', 'Operational')
ON CONFLICT (indicator_name) DO NOTHING;
