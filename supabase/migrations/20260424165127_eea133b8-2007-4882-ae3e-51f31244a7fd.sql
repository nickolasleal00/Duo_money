-- Habilitar RLS na tabela global_notifications
ALTER TABLE public.global_notifications ENABLE ROW LEVEL SECURITY;

-- Remover políticas antigas se existirem para evitar conflitos
DROP POLICY IF EXISTS "Public notifications are viewable by everyone" ON public.global_notifications;
DROP POLICY IF EXISTS "Admins can manage global notifications" ON public.global_notifications;

-- Política de leitura: Qualquer usuário autenticado pode ver notificações globais
CREATE POLICY "Public notifications are viewable by everyone" 
ON public.global_notifications 
FOR SELECT 
USING (auth.role() = 'authenticated');

-- Política de escrita: Apenas usuários com role 'admin' podem criar/atualizar/deletar
CREATE POLICY "Admins can manage global notifications" 
ON public.global_notifications 
FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = auth.uid() AND role = 'admin'
    )
);
