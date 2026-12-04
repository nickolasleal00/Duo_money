-- 1. Drop existing constraint
ALTER TABLE public.finance_profiles 
  DROP CONSTRAINT IF EXISTS finance_profiles_type_check;

-- 2. Update the values
UPDATE public.finance_profiles SET type = 'pessoa_a' WHERE type = 'person_a';
UPDATE public.finance_profiles SET type = 'pessoa_b' WHERE type = 'person_b';
UPDATE public.finance_profiles SET type = 'casal' WHERE type = 'couple';

-- 3. Add new constraint
ALTER TABLE public.finance_profiles 
  ADD CONSTRAINT finance_profiles_type_check 
  CHECK (type IN ('pessoa_a', 'pessoa_b', 'casal'));
