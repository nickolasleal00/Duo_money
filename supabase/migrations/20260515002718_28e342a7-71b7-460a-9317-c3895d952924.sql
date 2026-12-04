
-- 1) Estende owner_type enum
ALTER TYPE owner_type_enum ADD VALUE IF NOT EXISTS 'business';

-- 2) Tabela businesses
CREATE TABLE IF NOT EXISTS public.businesses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID NOT NULL,
  created_by UUID NOT NULL,
  name TEXT NOT NULL,
  trade_name TEXT,
  cnpj TEXT,
  segment TEXT,
  partners JSONB DEFAULT '[]'::jsonb,
  color TEXT DEFAULT '#0ea5e9',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;

-- 3) Tabela business_members
CREATE TABLE IF NOT EXISTS public.business_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin','financeiro','socio')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, user_id)
);

ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;

-- 4) Função de acesso (security definer, evita recursão)
CREATE OR REPLACE FUNCTION public.has_business_access(_business_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.business_members
    WHERE business_id = _business_id AND user_id = auth.uid()
  );
$$;

-- 5) RLS: businesses
CREATE POLICY "Members can view their businesses"
  ON public.businesses FOR SELECT
  USING (public.has_business_access(id));

CREATE POLICY "Household owners can create businesses"
  ON public.businesses FOR INSERT
  WITH CHECK (
    auth.uid() = created_by AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND household_id = businesses.household_id
    )
  );

CREATE POLICY "Admins can update their business"
  ON public.businesses FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.business_members
    WHERE business_id = businesses.id AND user_id = auth.uid() AND role = 'admin'
  ));

CREATE POLICY "Admins can delete their business"
  ON public.businesses FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.business_members
    WHERE business_id = businesses.id AND user_id = auth.uid() AND role = 'admin'
  ));

-- 6) RLS: business_members
CREATE POLICY "Members can view their membership rows"
  ON public.business_members FOR SELECT
  USING (user_id = auth.uid() OR public.has_business_access(business_id));

CREATE POLICY "Admins can manage members"
  ON public.business_members FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.business_members bm
    WHERE bm.business_id = business_members.business_id
      AND bm.user_id = auth.uid()
      AND bm.role = 'admin'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.business_members bm
    WHERE bm.business_id = business_members.business_id
      AND bm.user_id = auth.uid()
      AND bm.role = 'admin'
  ));

-- 7) Trigger: criador vira admin automaticamente
CREATE OR REPLACE FUNCTION public.add_business_creator_as_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.business_members (business_id, user_id, role)
  VALUES (NEW.id, NEW.created_by, 'admin')
  ON CONFLICT (business_id, user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER businesses_add_creator_as_admin
  AFTER INSERT ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.add_business_creator_as_admin();

CREATE TRIGGER businesses_set_updated_at
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 8) Adiciona business_id em tabelas existentes
ALTER TABLE public.bank_accounts          ADD COLUMN IF NOT EXISTS business_id UUID REFERENCES public.businesses(id) ON DELETE SET NULL;
ALTER TABLE public.credit_cards           ADD COLUMN IF NOT EXISTS business_id UUID REFERENCES public.businesses(id) ON DELETE SET NULL;
ALTER TABLE public.transactions           ADD COLUMN IF NOT EXISTS business_id UUID REFERENCES public.businesses(id) ON DELETE SET NULL;
ALTER TABLE public.recurring_transactions ADD COLUMN IF NOT EXISTS business_id UUID REFERENCES public.businesses(id) ON DELETE SET NULL;
ALTER TABLE public.categories             ADD COLUMN IF NOT EXISTS business_id UUID REFERENCES public.businesses(id) ON DELETE SET NULL;
ALTER TABLE public.budgets                ADD COLUMN IF NOT EXISTS business_id UUID REFERENCES public.businesses(id) ON DELETE SET NULL;
ALTER TABLE public.invoice_uploads        ADD COLUMN IF NOT EXISTS business_id UUID REFERENCES public.businesses(id) ON DELETE SET NULL;
ALTER TABLE public.user_reports           ADD COLUMN IF NOT EXISTS business_id UUID REFERENCES public.businesses(id) ON DELETE SET NULL;

-- Índices
CREATE INDEX IF NOT EXISTS idx_bank_accounts_business    ON public.bank_accounts(business_id) WHERE business_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_credit_cards_business     ON public.credit_cards(business_id) WHERE business_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_transactions_business     ON public.transactions(business_id) WHERE business_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_recurring_business        ON public.recurring_transactions(business_id) WHERE business_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_categories_business       ON public.categories(business_id) WHERE business_id IS NOT NULL;

-- 9) Aceita 'business' como account_type
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.check_constraints
    WHERE constraint_name = 'profiles_account_type_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_account_type_check
      CHECK (account_type IN ('individual','couple','business'));
  END IF;
END$$;
