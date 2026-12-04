-- Create invoice_uploads table
CREATE TABLE public.invoice_uploads (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    credit_card_id UUID REFERENCES public.credit_cards(id) ON DELETE SET NULL,
    file_url TEXT,
    status TEXT NOT NULL DEFAULT 'processing',
    total_amount NUMERIC(12, 2),
    items_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.invoice_uploads ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own invoice uploads" 
ON public.invoice_uploads FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own invoice uploads" 
ON public.invoice_uploads FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own invoice uploads" 
ON public.invoice_uploads FOR UPDATE 
USING (auth.uid() = user_id);

-- Add invoice_id to transactions
ALTER TABLE public.transactions 
ADD COLUMN invoice_id UUID REFERENCES public.invoice_uploads(id) ON DELETE SET NULL;

-- Index for performance
CREATE INDEX idx_transactions_invoice_id ON public.transactions(invoice_id);
CREATE INDEX idx_invoice_uploads_user_id ON public.invoice_uploads(user_id);
