# Corrigir inclusão de contas e cartões no perfil

## Objetivo
Restaurar o carregamento do perfil e garantir que contas e cartões sejam salvos e apareçam imediatamente.

## Alterações
- Remover o bloqueio entre a atualização da sessão e a busca do perfil, evitando a tela presa em “Aguardando resposta do servidor”.
- Usar o perfil autenticado já carregado como fonte única para o grupo familiar.
- Validar nome, valores e dias antes de salvar.
- Enviar usuário e grupo familiar em ambos os cadastros e manter o saldo atual alinhado ao saldo inicial.
- Exibir carregamento no botão, impedir envios duplicados e apresentar mensagens claras de erro.

## Validação
- Testar a tela de perfil com sessão autenticada.
- Criar e remover uma conta e um cartão de teste, conferindo os registros salvos e a atualização da lista.
- Executar verificação de vulnerabilidades e auditoria das regras de acesso aos dados financeiros.
