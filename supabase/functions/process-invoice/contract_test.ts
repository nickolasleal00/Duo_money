import { BodySchema, matchCategory, normalizeExtraction, validImage } from './contract.ts';
const assert = (value: boolean) => { if (!value) throw new Error('Assertion failed'); };
const item = { date: '2026-11-01', description: 'Compra teste', amount: 125.5, installments: 10, installment_number: 3, category: 'Outros' };
Deno.test('installment amount stays the statement line amount', () => {
  const result = normalizeExtraction({ items: [item], total_invoice_amount: null, due_date: '2026-11-20', closing_date: null });
  assert(result.items[0].amount === 125.5);
  assert(result.items[0].installment_number === 3);
  assert(result.total_invoice_amount === 125.5);
});
Deno.test('missing dates and invalid installments are rejected instead of invented', () => {
  for (const bad of [{ ...item, date: null }, { ...item, installments: 2 }, { ...item, date: '2026-02-30' }]) {
    let failed = false;
    try { normalizeExtraction({ items: [bad], total_invoice_amount: null, due_date: null, closing_date: null }); } catch { failed = true; }
    assert(failed);
  }
});
Deno.test('invalid upload identifiers and oversized page collections rejected', () => {
  assert(!BodySchema.safeParse({ uploadId: 'not-a-uuid', pages: [] }).success);
  assert(!BodySchema.safeParse({ uploadId: crypto.randomUUID(), pages: Array(31).fill({ mimeType: 'image/jpeg', data: 'a'.repeat(20) }) }).success);
  assert(!validImage(btoa('not an image file'), 'image/jpeg'));
});
Deno.test('categoria sugerida é trocada pelo nome exato cadastrado pelo usuário', () => {
  const result = normalizeExtraction({ items: [{ ...item, category: 'alimentação' }], total_invoice_amount: null, due_date: null, closing_date: null }, ['Alimentação', 'Lazer']);
  assert(result.items[0].category === 'Alimentação');
  assert(matchCategory('Restaurantes', ['Alimentação']) === null);
  assert(matchCategory(null, ['Alimentação']) === null);
});
Deno.test('sem correspondência mantém a sugestão da IA para revisão manual', () => {
  const result = normalizeExtraction({ items: [{ ...item, category: 'Restaurantes' }], total_invoice_amount: null, due_date: null, closing_date: null }, ['Alimentação']);
  assert(result.items[0].category === 'Restaurantes');
});
Deno.test('corpo sem categorias continua aceito e categorias demais são recusadas', () => {
  const page = { mimeType: 'image/jpeg', data: 'a'.repeat(20) };
  assert(BodySchema.safeParse({ uploadId: crypto.randomUUID(), pages: [page] }).success);
  assert(!BodySchema.safeParse({ uploadId: crypto.randomUUID(), pages: [page], categories: Array(101).fill('x') }).success);
});
