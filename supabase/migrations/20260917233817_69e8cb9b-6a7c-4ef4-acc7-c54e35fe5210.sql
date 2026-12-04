DROP POLICY IF EXISTS "Admins can view all accounts" ON public.bank_accounts;

DROP POLICY IF EXISTS bank_accounts_household_access ON public.bank_accounts;
CREATE POLICY bank_accounts_household_access
ON public.bank_accounts
FOR ALL
TO authenticated
USING (
  auth.uid() = user_id
  OR (
    household_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.household_id = bank_accounts.household_id
    )
  )
)
WITH CHECK (
  auth.uid() = user_id
  AND household_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.household_id = bank_accounts.household_id
  )
);

DROP POLICY IF EXISTS credit_cards_household_access ON public.credit_cards;
CREATE POLICY credit_cards_household_access
ON public.credit_cards
FOR ALL
TO authenticated
USING (
  auth.uid() = user_id
  OR (
    household_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.household_id = credit_cards.household_id
    )
  )
)
WITH CHECK (
  auth.uid() = user_id
  AND household_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.household_id = credit_cards.household_id
  )
);

REVOKE ALL ON FUNCTION public.has_household_access(uuid) FROM PUBLIC, anon, authenticated;