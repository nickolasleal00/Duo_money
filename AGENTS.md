# Financial isolation
- Dashboard monetary summaries share one realization predicate and use scoped initial balances; this keeps forecasts out of current cash and performance.
- Authorize financial access in database policies using protected household identity and business membership; browser scope is only a view filter.
- Store platform administrator grants in protected user_roles and validate them server-side; legacy profile role is not authority.
- Key finance caches and persisted active scope by authenticated user, household, and business; all finance reads explicitly select personal or one business context.
- Accounts and cards carry explicit ownership; new linked transactions inherit that resource's owner, and triggers reject cross-tenant references.
- Invoice extraction uses request-scoped Lovable AI Responses, authenticated RLS queries, bounded image/PDF preparation and streamed progress; extraction persists before review and never writes transactions automatically.