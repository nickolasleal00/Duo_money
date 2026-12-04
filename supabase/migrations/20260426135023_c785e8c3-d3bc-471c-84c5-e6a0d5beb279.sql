ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS onboarding_step INTEGER DEFAULT 0;

COMMENT ON COLUMN public.profiles.onboarding_completed IS 'Indica se o usuário concluiu o fluxo de onboarding gamificado';
COMMENT ON COLUMN public.profiles.onboarding_step IS 'Progresso atual no checklist de onboarding (0-4)';