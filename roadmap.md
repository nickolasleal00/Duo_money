# Dashboard: saldo real e previsão
- [x] Excluir valores não confirmados do saldo, gráficos e resumos; separar previsão do próximo mês.
- [x] Validar com testes, dashboard autenticado e auditoria de segurança/RLS.

# Account isolation
- [x] Enforce household and business isolation, protected membership, and linked-record integrity.
- [x] Add account/card ownership, filters, summaries, and consistent transaction ownership.
- [x] Isolate frontend queries and caches by signed-in user and selected scope.
- [x] Test authenticated account creation, ownership inheritance, forbidden writes, desktop/mobile views, vulnerabilities, and RLS.

# Invoice processing repair
- [x] Replace unavailable direct AI integration with authenticated Lovable AI extraction and streamed progress.
- [x] Compress images and render complete PDFs safely; fix cancellation, failures and scoped persistence.
- [x] Verify real PDF/image extraction, review, database persistence, tests and security/RLS; remove disposable test invoices. Existing unrelated dependency/database warnings remain; deep scan runs separately.