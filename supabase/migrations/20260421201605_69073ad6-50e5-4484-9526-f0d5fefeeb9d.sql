-- 1. Drop the existing constraint first
ALTER TABLE public.profiles 
  DROP CONSTRAINT IF EXISTS profiles_account_type_check;

-- 2. Update the values
UPDATE public.profiles SET account_type = 'casal' WHERE account_type = 'couple';

-- 3. Add the new constraint
ALTER TABLE public.profiles 
  ADD CONSTRAINT profiles_account_type_check 
  CHECK (account_type IN ('individual', 'casal'));
