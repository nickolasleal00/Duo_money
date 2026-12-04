CREATE TABLE IF NOT EXISTS public.system_backups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    size_mb NUMERIC,
    status TEXT DEFAULT 'completed',
    type TEXT DEFAULT 'automated',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Add some sample backups to the log
INSERT INTO public.system_backups (name, size_mb, status, type) 
VALUES 
('Backup Diário - Automático', 124.5, 'completed', 'automated'),
('Snapshot Pré-Migração Refactor', 118.2, 'completed', 'manual');

-- Integrity Constraints (Ensure FKs are solid)
-- (Some might already exist, but we ensure they are correct)
ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_user_id_fkey;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.bank_accounts DROP CONSTRAINT IF EXISTS bank_accounts_user_id_fkey;
ALTER TABLE public.bank_accounts ADD CONSTRAINT bank_accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.credit_cards DROP CONSTRAINT IF EXISTS credit_cards_user_id_fkey;
ALTER TABLE public.credit_cards ADD CONSTRAINT credit_cards_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Enable RLS for backups
ALTER TABLE public.system_backups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view backups" ON public.system_backups
    FOR SELECT USING (EXISTS (
        SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    ));
