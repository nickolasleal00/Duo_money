-- 1. Update Profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS account_type TEXT DEFAULT 'individual' CHECK (account_type IN ('individual', 'couple'));

-- 2. Update Bank Accounts table
ALTER TABLE public.bank_accounts ADD COLUMN IF NOT EXISTS current_balance NUMERIC DEFAULT 0;

-- Initialize current_balance with initial_balance for existing accounts
UPDATE public.bank_accounts SET current_balance = initial_balance WHERE current_balance = 0;

-- 3. Update Transactions table
-- First, rename account_id to bank_account_id if it exists
DO $$ 
BEGIN 
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='transactions' AND column_name='account_id') THEN
        ALTER TABLE public.transactions RENAME COLUMN account_id TO bank_account_id;
    END IF;
END $$;

-- Add constraint to ensure either bank_account_id or credit_card_id is present
ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_account_or_card_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_account_or_card_check 
  CHECK ((bank_account_id IS NOT NULL) OR (credit_card_id IS NOT NULL));

-- 4. Function and Trigger for automatic balance update
CREATE OR REPLACE FUNCTION public.update_bank_account_balance()
RETURNS TRIGGER AS $$
BEGIN
    -- For INSERT
    IF (TG_OP = 'INSERT') THEN
        IF NEW.bank_account_id IS NOT NULL THEN
            IF NEW.type = 'income' THEN
                UPDATE public.bank_accounts 
                SET current_balance = current_balance + NEW.amount 
                WHERE id = NEW.bank_account_id;
            ELSE
                UPDATE public.bank_accounts 
                SET current_balance = current_balance - NEW.amount 
                WHERE id = NEW.bank_account_id;
            END IF;
        END IF;
    
    -- For UPDATE
    ELSIF (TG_OP = 'UPDATE') THEN
        -- Handle old account
        IF OLD.bank_account_id IS NOT NULL THEN
            IF OLD.type = 'income' THEN
                UPDATE public.bank_accounts 
                SET current_balance = current_balance - OLD.amount 
                WHERE id = OLD.bank_account_id;
            ELSE
                UPDATE public.bank_accounts 
                SET current_balance = current_balance + OLD.amount 
                WHERE id = OLD.bank_account_id;
            END IF;
        END IF;
        
        -- Handle new account
        IF NEW.bank_account_id IS NOT NULL THEN
            IF NEW.type = 'income' THEN
                UPDATE public.bank_accounts 
                SET current_balance = current_balance + NEW.amount 
                WHERE id = NEW.bank_account_id;
            ELSE
                UPDATE public.bank_accounts 
                SET current_balance = current_balance - NEW.amount 
                WHERE id = NEW.bank_account_id;
            END IF;
        END IF;
        
    -- For DELETE
    ELSIF (TG_OP = 'DELETE') THEN
        IF OLD.bank_account_id IS NOT NULL THEN
            IF OLD.type = 'income' THEN
                UPDATE public.bank_accounts 
                SET current_balance = current_balance - OLD.amount 
                WHERE id = OLD.bank_account_id;
            ELSE
                UPDATE public.bank_accounts 
                SET current_balance = current_balance + OLD.amount 
                WHERE id = OLD.bank_account_id;
            END IF;
        END IF;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_bank_account_balance ON public.transactions;
CREATE TRIGGER trg_update_bank_account_balance
AFTER INSERT OR UPDATE OR DELETE ON public.transactions
FOR EACH ROW
EXECUTE FUNCTION public.update_bank_account_balance();

-- 5. Recalculate balances for all bank accounts based on existing transactions
DO $$
DECLARE
    acc RECORD;
    tx_sum NUMERIC;
BEGIN
    FOR acc IN SELECT id, initial_balance FROM public.bank_accounts LOOP
        -- Start with initial balance
        UPDATE public.bank_accounts SET current_balance = initial_balance WHERE id = acc.id;
        
        -- Add incomes
        SELECT COALESCE(SUM(amount), 0) INTO tx_sum 
        FROM public.transactions 
        WHERE bank_account_id = acc.id AND type = 'income';
        
        UPDATE public.bank_accounts SET current_balance = current_balance + tx_sum WHERE id = acc.id;
        
        -- Subtract expenses
        SELECT COALESCE(SUM(amount), 0) INTO tx_sum 
        FROM public.transactions 
        WHERE bank_account_id = acc.id AND type = 'expense';
        
        UPDATE public.bank_accounts SET current_balance = current_balance - tx_sum WHERE id = acc.id;
    END LOOP;
END $$;
