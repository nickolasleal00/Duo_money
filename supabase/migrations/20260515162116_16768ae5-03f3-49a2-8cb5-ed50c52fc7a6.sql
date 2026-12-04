ALTER TABLE public.invoice_uploads 
ADD COLUMN IF NOT EXISTS progress INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS step_message TEXT;

-- Update RLS if needed (already seems to have standard policies)
