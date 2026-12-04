-- Create password_resets table
CREATE TABLE IF NOT EXISTS public.password_resets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN DEFAULT FALSE,
    attempts INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for faster lookups
CREATE INDEX idx_password_resets_email_code ON public.password_resets(email, code);

-- Enable RLS but don't allow public access (Edge Functions will use service_role)
ALTER TABLE public.password_resets ENABLE ROW LEVEL SECURITY;

-- No public policies needed as we'll use Edge Functions with service_role for security.
-- However, we can add a policy for the service role if needed, but service role bypasses RLS anyway.

-- Function to clean up expired resets (can be called via cron if needed)
CREATE OR REPLACE FUNCTION public.cleanup_expired_password_resets()
RETURNS void AS $$
BEGIN
    DELETE FROM public.password_resets 
    WHERE expires_at < NOW() OR used = TRUE OR created_at < NOW() - INTERVAL '1 day';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
