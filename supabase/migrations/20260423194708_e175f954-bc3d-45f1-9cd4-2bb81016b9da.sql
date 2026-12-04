-- Create notification settings table
CREATE TABLE public.user_notification_settings (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    bills_enabled BOOLEAN DEFAULT true,
    bills_advance_days INTEGER DEFAULT 3,
    credit_card_enabled BOOLEAN DEFAULT true,
    budget_enabled BOOLEAN DEFAULT true,
    behavior_enabled BOOLEAN DEFAULT true,
    income_enabled BOOLEAN DEFAULT true,
    push_enabled BOOLEAN DEFAULT true,
    email_enabled BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create user notifications table
CREATE TYPE public.notification_priority AS ENUM ('low', 'medium', 'high');
CREATE TYPE public.notification_category AS ENUM ('bills', 'credit_card', 'budget', 'behavior', 'income', 'system');

CREATE TABLE public.user_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    category public.notification_category NOT NULL,
    priority public.notification_priority DEFAULT 'medium',
    read BOOLEAN DEFAULT false,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own settings" ON public.user_notification_settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update their own settings" ON public.user_notification_settings FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own settings" ON public.user_notification_settings FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own notifications" ON public.user_notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update their own notifications" ON public.user_notifications FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own notifications" ON public.user_notifications FOR DELETE USING (auth.uid() = user_id);

-- Function to create notification settings on user signup (trigger)
CREATE OR REPLACE FUNCTION public.handle_new_user_notification_settings()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.user_notification_settings (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created_notification_settings
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_notification_settings();

-- Pre-fill for existing users
INSERT INTO public.user_notification_settings (user_id)
SELECT id FROM auth.users
ON CONFLICT (user_id) DO NOTHING;

-- Trigger Function for Budget Notifications
CREATE OR REPLACE FUNCTION public.check_budget_limits()
RETURNS TRIGGER AS $$
DECLARE
    v_budget RECORD;
    v_total_spent NUMERIC;
    v_category_name TEXT;
    v_pct NUMERIC;
    v_notif_exists BOOLEAN;
BEGIN
    -- Only check if it's an expense
    IF NEW.type != 'expense' OR NEW.category_id IS NULL THEN
        RETURN NEW;
    END IF;

    -- Get budget for this category, month and year
    SELECT * INTO v_budget 
    FROM public.budgets 
    WHERE category_id = NEW.category_id 
      AND month = EXTRACT(MONTH FROM NEW.date)
      AND year = EXTRACT(YEAR FROM NEW.date);

    IF FOUND THEN
        -- Calculate total spent for this budget
        SELECT COALESCE(SUM(amount), 0) INTO v_total_spent
        FROM public.transactions
        WHERE category_id = NEW.category_id
          AND type = 'expense'
          AND EXTRACT(MONTH FROM date) = v_budget.month
          AND EXTRACT(YEAR FROM date) = v_budget.year;

        v_pct := (v_total_spent / v_budget.amount) * 100;
        
        SELECT name INTO v_category_name FROM public.categories WHERE id = NEW.category_id;

        -- Check 100% threshold
        IF v_pct >= 100 THEN
            -- Check if we already notified for 100% this month
            SELECT EXISTS (
                SELECT 1 FROM public.user_notifications 
                WHERE user_id = NEW.user_id 
                  AND category = 'budget'
                  AND metadata->>'budget_id' = v_budget.id::text
                  AND metadata->>'threshold' = '100'
            ) INTO v_notif_exists;

            IF NOT v_notif_exists THEN
                INSERT INTO public.user_notifications (user_id, title, message, category, priority, metadata)
                VALUES (
                    NEW.user_id,
                    'Orçamento atingido!',
                    'Você ultrapassou o orçamento de ' || v_category_name || '.',
                    'budget',
                    'high',
                    jsonb_build_object('budget_id', v_budget.id, 'threshold', 100)
                );
            END IF;
        -- Check 80% threshold
        ELSIF v_pct >= 80 THEN
            -- Check if we already notified for 80% or 100% this month
            SELECT EXISTS (
                SELECT 1 FROM public.user_notifications 
                WHERE user_id = NEW.user_id 
                  AND category = 'budget'
                  AND metadata->>'budget_id' = v_budget.id::text
                  AND (metadata->>'threshold' = '80' OR metadata->>'threshold' = '100')
            ) INTO v_notif_exists;

            IF NOT v_notif_exists THEN
                INSERT INTO public.user_notifications (user_id, title, message, category, priority, metadata)
                VALUES (
                    NEW.user_id,
                    'Limite próximo',
                    'Você atingiu 80% do seu orçamento em ' || v_category_name || '.',
                    'budget',
                    'medium',
                    jsonb_build_object('budget_id', v_budget.id, 'threshold', 80)
                );
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_transaction_inserted_budget_check
    AFTER INSERT OR UPDATE ON public.transactions
    FOR EACH ROW EXECUTE FUNCTION public.check_budget_limits();
