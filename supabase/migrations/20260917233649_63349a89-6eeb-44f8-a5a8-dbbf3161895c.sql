CREATE OR REPLACE FUNCTION public.has_household_access(_household_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND household_id = _household_id
  ) OR EXISTS (
    SELECT 1
    FROM public.educator_connections
    WHERE educator_id = auth.uid()
      AND household_id = _household_id
  );
$$;

REVOKE ALL ON FUNCTION public.has_household_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_household_access(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS bank_accounts_household_access ON public.bank_accounts;
CREATE POLICY bank_accounts_household_access
ON public.bank_accounts
FOR ALL
TO authenticated
USING (
  auth.uid() = user_id
  OR (household_id IS NOT NULL AND public.has_household_access(household_id))
)
WITH CHECK (
  auth.uid() = user_id
  AND household_id IS NOT NULL
  AND public.has_household_access(household_id)
);

DROP POLICY IF EXISTS credit_cards_household_access ON public.credit_cards;
CREATE POLICY credit_cards_household_access
ON public.credit_cards
FOR ALL
TO authenticated
USING (
  auth.uid() = user_id
  OR (household_id IS NOT NULL AND public.has_household_access(household_id))
)
WITH CHECK (
  auth.uid() = user_id
  AND household_id IS NOT NULL
  AND public.has_household_access(household_id)
);