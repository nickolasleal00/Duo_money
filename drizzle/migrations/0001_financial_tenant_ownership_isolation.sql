CREATE TABLE IF NOT EXISTS public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, role text NOT NULL, UNIQUE(user_id,role));
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
INSERT INTO public.user_roles(user_id,role) SELECT id,'admin' FROM public.profiles WHERE role='admin' ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION public.is_admin(user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=$1 AND r.role='admin') $$;
REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated,service_role;
CREATE POLICY own_roles_read ON public.user_roles FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.has_business_access(_business_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.business_members WHERE business_id=$1 AND user_id=auth.uid()) $$;
CREATE OR REPLACE FUNCTION public.is_business_admin(_business_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.business_members WHERE business_id=$1 AND user_id=auth.uid() AND role='admin') $$;
REVOKE ALL ON FUNCTION public.has_business_access(uuid),public.is_business_admin(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_business_access(uuid),public.is_business_admin(uuid) TO authenticated,service_role;
DROP POLICY IF EXISTS "Admins can manage members" ON public.business_members;
CREATE POLICY business_admin_members ON public.business_members FOR ALL TO authenticated USING(public.is_business_admin(business_id)) WITH CHECK(public.is_business_admin(business_id));
CREATE OR REPLACE FUNCTION public.protect_profile_identity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
  IF TG_OP='UPDATE' THEN NEW.household_id:=OLD.household_id; NEW.role:=OLD.role;
  ELSE NEW.household_id:=NULL; NEW.role:='owner'; END IF;
 END IF; RETURN NEW; END $$;
CREATE TRIGGER aa_protect_profile_identity BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_profile_identity();
DROP POLICY IF EXISTS "Profiles are viewable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY admins_manage_profiles ON public.profiles FOR ALL TO authenticated USING(public.is_admin(auth.uid())) WITH CHECK(public.is_admin(auth.uid()));
ALTER TABLE public.bank_accounts ADD COLUMN owner_type text NOT NULL DEFAULT 'pessoa_a', ADD COLUMN holder_user_id uuid REFERENCES public.profiles(id);
ALTER TABLE public.credit_cards ADD COLUMN owner_type text NOT NULL DEFAULT 'pessoa_a', ADD COLUMN holder_user_id uuid REFERENCES public.profiles(id);
ALTER TABLE public.invoice_uploads ADD COLUMN household_id uuid;
ALTER TABLE public.recurring_transactions ADD COLUMN household_id uuid;
UPDATE public.invoice_uploads x SET household_id=p.household_id FROM public.profiles p WHERE p.id=x.user_id;
UPDATE public.recurring_transactions x SET household_id=p.household_id FROM public.profiles p WHERE p.id=x.user_id;
UPDATE public.bank_accounts a SET owner_type=CASE WHEN a.business_id IS NOT NULL THEN 'business' WHEN a.kind='shared' THEN 'conjunta' ELSE COALESCE((SELECT CASE min(t.owner_type::text) WHEN 'casal' THEN 'conjunta' ELSE min(t.owner_type::text) END FROM public.transactions t WHERE t.bank_account_id=a.id HAVING count(DISTINCT t.owner_type)=1),'pessoa_a') END;
UPDATE public.credit_cards a SET owner_type=CASE WHEN a.business_id IS NOT NULL THEN 'business' ELSE COALESCE((SELECT CASE min(t.owner_type::text) WHEN 'casal' THEN 'conjunta' ELSE min(t.owner_type::text) END FROM public.transactions t WHERE t.credit_card_id=a.id HAVING count(DISTINCT t.owner_type)=1),'pessoa_a') END;
UPDATE public.bank_accounts SET holder_user_id=user_id WHERE owner_type='pessoa_a';
UPDATE public.credit_cards SET holder_user_id=user_id WHERE owner_type='pessoa_a';
ALTER TABLE public.bank_accounts ADD CONSTRAINT account_owner_values CHECK(owner_type IN ('pessoa_a','pessoa_b','conjunta','business'));
ALTER TABLE public.credit_cards ADD CONSTRAINT card_owner_values CHECK(owner_type IN ('pessoa_a','pessoa_b','conjunta','business'));
CREATE OR REPLACE FUNCTION public.finance_scope_access(p_user uuid,p_household uuid,p_business uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT p_household IS NOT NULL AND EXISTS(SELECT 1 FROM public.profiles owner WHERE owner.id=p_user AND owner.household_id=p_household) AND CASE WHEN p_business IS NULL THEN EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.household_id=p_household) ELSE EXISTS(SELECT 1 FROM public.businesses b JOIN public.business_members m ON m.business_id=b.id WHERE b.id=p_business AND b.household_id=p_household AND m.user_id=auth.uid()) END
$$;
REVOKE ALL ON FUNCTION public.finance_scope_access(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.finance_scope_access(uuid,uuid,uuid) TO authenticated,service_role;
DO $$ DECLARE t text; p record; BEGIN FOREACH t IN ARRAY ARRAY['bank_accounts','credit_cards','transactions','categories','budgets','invoice_uploads','recurring_transactions'] LOOP
 FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=t LOOP EXECUTE format('DROP POLICY %I ON public.%I',p.policyname,t); END LOOP;
 EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO authenticated',t);
 EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
 EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY finance_read ON public.%I FOR SELECT TO authenticated USING(public.finance_scope_access(user_id,household_id,business_id))',t);
 EXECUTE format('CREATE POLICY finance_insert ON public.%I FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid() AND public.finance_scope_access(user_id,household_id,business_id))',t);
 EXECUTE format('CREATE POLICY finance_update ON public.%I FOR UPDATE TO authenticated USING(public.finance_scope_access(user_id,household_id,business_id)) WITH CHECK(public.finance_scope_access(user_id,household_id,business_id))',t);
 EXECUTE format('CREATE POLICY finance_delete ON public.%I FOR DELETE TO authenticated USING(public.finance_scope_access(user_id,household_id,business_id))',t);
 EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I(household_id,user_id)',t||'_tenant_user_idx',t);
 END LOOP; END $$;
CREATE INDEX bank_accounts_tenant_owner_idx ON public.bank_accounts(household_id,owner_type);
CREATE INDEX credit_cards_tenant_owner_idx ON public.credit_cards(household_id,owner_type);
CREATE OR REPLACE FUNCTION public.validate_finance_links() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j jsonb; oldj jsonb; h uuid; linked record; field text; target text; resource_owner text;
BEGIN
 SELECT household_id INTO h FROM public.profiles WHERE id=NEW.user_id;
 IF h IS NULL THEN RAISE EXCEPTION 'Perfil financeiro indisponível'; END IF;
 IF TG_OP='INSERT' THEN NEW.household_id:=h;
 ELSE IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.household_id IS DISTINCT FROM OLD.household_id OR NEW.business_id IS DISTINCT FROM OLD.business_id THEN RAISE EXCEPTION 'Não é permitido transferir dados entre perfis'; END IF; END IF;
 IF NEW.household_id IS DISTINCT FROM h THEN RAISE EXCEPTION 'Grupo financeiro inválido'; END IF;
 IF NEW.business_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.businesses WHERE id=NEW.business_id AND household_id=h) THEN RAISE EXCEPTION 'Empresa de outro perfil'; END IF;
 j:=to_jsonb(NEW); IF TG_OP='UPDATE' THEN oldj:=to_jsonb(OLD); END IF;
 IF TG_TABLE_NAME IN ('bank_accounts','credit_cards') THEN
  IF NEW.business_id IS NOT NULL THEN NEW.owner_type:='business'; NEW.holder_user_id:=NULL;
  ELSIF NEW.owner_type='business' THEN RAISE EXCEPTION 'Titular empresarial exige empresa'; END IF;
  IF NEW.holder_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=NEW.holder_user_id AND household_id=h) THEN RAISE EXCEPTION 'Titular de outro perfil'; END IF;
  IF TG_OP='UPDATE' AND NEW.owner_type IS DISTINCT FROM OLD.owner_type AND EXISTS(SELECT 1 FROM public.transactions WHERE (TG_TABLE_NAME='bank_accounts' AND bank_account_id=NEW.id) OR (TG_TABLE_NAME='credit_cards' AND credit_card_id=NEW.id)) THEN RAISE EXCEPTION 'Conta com lançamentos: mantenha o titular ou crie outra conta'; END IF;
 END IF;
 FOREACH field IN ARRAY ARRAY['bank_account_id','credit_card_id','category_id','recurring_id','invoice_id'] LOOP
  IF j->>field IS NOT NULL THEN
   target:=CASE field WHEN 'bank_account_id' THEN 'bank_accounts' WHEN 'credit_card_id' THEN 'credit_cards' WHEN 'category_id' THEN 'categories' WHEN 'recurring_id' THEN 'recurring_transactions' ELSE 'invoice_uploads' END;
   EXECUTE format('SELECT household_id,business_id,to_jsonb(r)->>''owner_type'' AS owner_type FROM public.%I r WHERE id=$1',target) INTO linked USING (j->>field)::uuid;
   IF linked.household_id IS DISTINCT FROM h OR linked.business_id IS DISTINCT FROM NEW.business_id THEN RAISE EXCEPTION 'Vínculo financeiro de outro perfil'; END IF;
   IF field IN ('bank_account_id','credit_card_id') AND TG_TABLE_NAME IN ('transactions','recurring_transactions') AND (TG_OP='INSERT' OR j->>field IS DISTINCT FROM oldj->>field) THEN resource_owner:=linked.owner_type; END IF;
  END IF;
 END LOOP;
 IF TG_TABLE_NAME IN ('transactions','recurring_transactions') THEN
  IF resource_owner IS NOT NULL THEN NEW.owner_type:=(CASE resource_owner WHEN 'conjunta' THEN 'casal' ELSE resource_owner END)::public.owner_type_enum; END IF;
  IF NEW.business_id IS NOT NULL THEN NEW.owner_type:='business'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.validate_finance_links(),public.protect_profile_identity() FROM PUBLIC,anon,authenticated;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['bank_accounts','credit_cards','transactions','categories','budgets','invoice_uploads','recurring_transactions'] LOOP EXECUTE format('CREATE TRIGGER zz_validate_finance_links BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.validate_finance_links()',t); END LOOP; END $$;