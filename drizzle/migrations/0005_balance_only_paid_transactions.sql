CREATE OR REPLACE FUNCTION public.update_bank_account_balance()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP IN ('UPDATE','DELETE') AND OLD.bank_account_id IS NOT NULL AND OLD.status = 'pago' THEN
    UPDATE public.bank_accounts SET current_balance = current_balance - (CASE WHEN OLD.type='income' THEN OLD.amount ELSE -OLD.amount END)
    WHERE id = OLD.bank_account_id;
  END IF;
  IF TG_OP IN ('INSERT','UPDATE') AND NEW.bank_account_id IS NOT NULL AND NEW.status = 'pago' THEN
    UPDATE public.bank_accounts SET current_balance = current_balance + (CASE WHEN NEW.type='income' THEN NEW.amount ELSE -NEW.amount END)
    WHERE id = NEW.bank_account_id;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;

ALTER TABLE public.transactions DISABLE TRIGGER zz_validate_finance_links;
ALTER TABLE public.transactions DISABLE TRIGGER trg_update_bank_account_balance;
ALTER TABLE public.bank_accounts DISABLE TRIGGER zz_validate_finance_links;

UPDATE public.transactions SET status = 'pendente', paid_at = NULL
WHERE date > CURRENT_DATE AND status = 'pago' AND credit_card_id IS NULL;
UPDATE public.transactions SET status = 'pago' WHERE status IS NULL;
UPDATE public.bank_accounts b SET current_balance = b.initial_balance + COALESCE((
  SELECT SUM(CASE WHEN t.type='income' THEN t.amount ELSE -t.amount END)
  FROM public.transactions t WHERE t.bank_account_id = b.id AND t.status = 'pago'), 0);

ALTER TABLE public.transactions ENABLE TRIGGER zz_validate_finance_links;
ALTER TABLE public.transactions ENABLE TRIGGER trg_update_bank_account_balance;
ALTER TABLE public.bank_accounts ENABLE TRIGGER zz_validate_finance_links;