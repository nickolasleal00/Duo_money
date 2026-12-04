# Onboarding de primeiro acesso

## Objetivo
Criar uma experiência inicial clara e rápida para novos usuários do Da Grana, salvando o progresso e levando cada pessoa ao app já com a estrutura financeira básica configurada.

## Experiência
- Exibir uma recepção personalizada com o nome do usuário e uma visão simples das etapas.
- Perguntar se o uso será individual, em casal ou empresarial.
- Configurar a primeira conta com nome e saldo inicial opcional.
- Permitir registrar a primeira receita e a primeira despesa, com opção de pular essas etapas.
- Mostrar uma conclusão com resumo do que foi configurado e acesso direto ao app.
- Adaptar toda a experiência para celular, desktop, tema claro e escuro, mantendo o estilo visual atual do Da Grana.

## Comportamento
- Abrir automaticamente o onboarding apenas para perfis que ainda não o concluíram.
- Retomar na última etapa salva quando o usuário sair e voltar.
- Evitar duplicar conta ou lançamentos em cliques repetidos.
- Validar valores, nomes e vínculo familiar antes de salvar.
- Para uso empresarial, concluir a base pessoal primeiro e encaminhar à criação da empresa.
- Marcar o onboarding como concluído somente após a confirmação final.

## Detalhes técnicos
- Refatorar a tela existente de onboarding em etapas reutilizáveis e acessíveis.
- Manter `profiles.onboarding_step` e `profiles.onboarding_completed` como fonte de progresso.
- Criar conta e transações com `user_id`, `household_id` e escopo coerentes com o tipo escolhido.
- Atualizar os dados do perfil antes do redirecionamento final.
- Adicionar proteção contra envios simultâneos e mensagens de erro compreensíveis.

## Verificação
- Testar retomada, avanço, voltar, pular e conclusão em desktop e celular.
- Confirmar que conta, receita e despesa aparecem no app após a conclusão.
- Executar verificação de vulnerabilidades e auditoria das regras de acesso aos dados após a modificação.
