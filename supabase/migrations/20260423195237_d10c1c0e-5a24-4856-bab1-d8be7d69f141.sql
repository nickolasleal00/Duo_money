-- Add scheduled_at and status to user_notifications
ALTER TABLE public.user_notifications 
ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'sent' CHECK (status IN ('pending', 'sent', 'paused', 'cancelled'));

-- Create index for better performance on calendar views
CREATE INDEX IF NOT EXISTS idx_user_notifications_scheduled_at ON public.user_notifications (scheduled_at);

-- Update existing notifications to 'sent' if they don't have a status
UPDATE public.user_notifications SET status = 'sent' WHERE status IS NULL;
