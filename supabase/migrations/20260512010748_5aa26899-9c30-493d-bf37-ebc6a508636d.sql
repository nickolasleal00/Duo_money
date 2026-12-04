-- 1. Create missing tables
CREATE TABLE IF NOT EXISTS public.streaks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    current_streak INTEGER DEFAULT 0,
    longest_streak INTEGER DEFAULT 0,
    last_activity_date DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE(user_id)
);

CREATE TABLE IF NOT EXISTS public.user_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    household_id UUID REFERENCES public.households(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_favorite BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- 2. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_household_id ON public.transactions(household_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON public.transactions(date);
CREATE INDEX IF NOT EXISTS idx_transactions_category_id ON public.transactions(category_id);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_user_id ON public.bank_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_household_id ON public.bank_accounts(household_id);
CREATE INDEX IF NOT EXISTS idx_credit_cards_user_id ON public.credit_cards(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_cards_household_id ON public.credit_cards(household_id);
CREATE INDEX IF NOT EXISTS idx_recurring_transactions_user_id ON public.recurring_transactions(user_id);

-- 3. Security & Integrity: Consolidate RLS for Household Sharing
ALTER TABLE public.streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "streaks_owner_access" ON public.streaks
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "user_reports_household_access" ON public.user_reports
    FOR ALL USING (
        auth.uid() = user_id OR 
        (household_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() AND profiles.household_id = user_reports.household_id
        ))
    );

-- 4. Fix Security Definer & Search Path
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Ensure the old one also has search_path set
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- 5. Data Integrity: Triggers
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'tr_streaks_updated_at') THEN
        CREATE TRIGGER tr_streaks_updated_at BEFORE UPDATE ON public.streaks FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'tr_user_reports_updated_at') THEN
        CREATE TRIGGER tr_user_reports_updated_at BEFORE UPDATE ON public.user_reports FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
    END IF;
END $$;

-- 6. Update main table policies for household sharing
DROP POLICY IF EXISTS "tx owner all" ON public.transactions;
DROP POLICY IF EXISTS "transactions_household_access" ON public.transactions;
CREATE POLICY "transactions_household_access" ON public.transactions
FOR ALL USING (
    auth.uid() = user_id OR 
    (household_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM profiles 
        WHERE profiles.id = auth.uid() AND profiles.household_id = transactions.household_id
    ))
);

DROP POLICY IF EXISTS "cards owner all" ON public.credit_cards;
DROP POLICY IF EXISTS "credit_cards_household_access" ON public.credit_cards;
CREATE POLICY "credit_cards_household_access" ON public.credit_cards
FOR ALL USING (
    auth.uid() = user_id OR 
    (household_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM profiles 
        WHERE profiles.id = auth.uid() AND profiles.household_id = credit_cards.household_id
    ))
);

DROP POLICY IF EXISTS "categories owner all" ON public.categories;
DROP POLICY IF EXISTS "categories_household_access" ON public.categories;
CREATE POLICY "categories_household_access" ON public.categories
FOR ALL USING (
    auth.uid() = user_id OR 
    (household_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM profiles 
        WHERE profiles.id = auth.uid() AND profiles.household_id = categories.household_id
    ))
);
