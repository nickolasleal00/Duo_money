-- Add columns to invoice_uploads
ALTER TABLE public.invoice_uploads 
ADD COLUMN IF NOT EXISTS raw_data JSONB,
ADD COLUMN IF NOT EXISTS due_date DATE,
ADD COLUMN IF NOT EXISTS closing_date DATE,
ADD COLUMN IF NOT EXISTS error_message TEXT;

-- Refresh RLS (should already be enabled but let's be sure)
ALTER TABLE public.invoice_uploads ENABLE ROW LEVEL SECURITY;

-- Ensure users can only see their own uploads
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'invoice_uploads' AND policyname = 'Users can view their own invoice uploads'
    ) THEN
        CREATE POLICY "Users can view their own invoice uploads" 
        ON public.invoice_uploads FOR SELECT 
        USING (auth.uid() = user_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'invoice_uploads' AND policyname = 'Users can insert their own invoice uploads'
    ) THEN
        CREATE POLICY "Users can insert their own invoice uploads" 
        ON public.invoice_uploads FOR INSERT 
        WITH CHECK (auth.uid() = user_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'invoice_uploads' AND policyname = 'Users can update their own invoice uploads'
    ) THEN
        CREATE POLICY "Users can update their own invoice uploads" 
        ON public.invoice_uploads FOR UPDATE 
        USING (auth.uid() = user_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'invoice_uploads' AND policyname = 'Users can delete their own invoice uploads'
    ) THEN
        CREATE POLICY "Users can delete their own invoice uploads" 
        ON public.invoice_uploads FOR DELETE 
        USING (auth.uid() = user_id);
    END IF;
END $$;
