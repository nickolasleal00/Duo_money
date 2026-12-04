-- Criar tipo de status se não existir (ou usar check constraint se preferir simplicidade)
DO $$ BEGIN
    CREATE TYPE transaction_status AS ENUM ('pendente', 'pago', 'atrasado');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Adicionar colunas na tabela de transações
ALTER TABLE public.transactions 
ADD COLUMN IF NOT EXISTS status transaction_status DEFAULT 'pago',
ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP WITH TIME ZONE;

-- Garantir que transações antigas sejam marcadas como 'pago'
UPDATE public.transactions SET status = 'pago' WHERE status IS NULL;

-- Adicionar coluna na tabela de recorrências para configurar comportamento
ALTER TABLE public.recurring_transactions
ADD COLUMN IF NOT EXISTS auto_confirm BOOLEAN DEFAULT true;

-- Função para atualizar o status de 'pendente' para 'atrasado' se a data passou
CREATE OR REPLACE FUNCTION public.check_transaction_overdue()
RETURNS void AS $$
BEGIN
    UPDATE public.transactions
    SET status = 'atrasado'
    WHERE status = 'pendente'
      AND date < CURRENT_DATE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
