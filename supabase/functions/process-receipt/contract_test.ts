import { BodySchema, normalizeReceipt } from './contract.ts';
const assert = (value: boolean) => { if (!value) throw new Error('Assertion failed'); };
const base = { is_receipt: true, amount: 42.9, date: '2026-11-30', vendor: ' Padaria Central ', category: 'alimentação', confidence: 0.9 };
const categories = ['Alimentação', 'Transporte'];

Deno.test('normaliza valor, estabelecimento e categoria do usuário', () => {
  const result = normalizeReceipt(base, categories);
  assert(result.amount === 42.9);
  assert(result.vendor === 'Padaria Central');
  assert(result.category === 'Alimentação');
  assert(result.date === '2026-11-30');
});

Deno.test('categoria fora da lista do usuário vira null', () => {
  assert(normalizeReceipt({ ...base, category: 'Restaurantes' }, categories).category === null);
});

Deno.test('data inválida vira null em vez de ser inventada', () => {
  assert(normalizeReceipt({ ...base, date: '2026-02-30' }, categories).date === null);
  assert(normalizeReceipt({ ...base, date: '30/11/2026' }, categories).date === null);
});

Deno.test('confiança fica entre 0 e 1', () => {
  assert(normalizeReceipt({ ...base, confidence: 7 }, categories).confidence === 1);
  assert(normalizeReceipt({ ...base, confidence: -1 }, categories).confidence === 0);
});

Deno.test('rejeita imagem que não é nota e valor ausente ou inválido', () => {
  for (const bad of [{ ...base, is_receipt: false }, { ...base, amount: null }, { ...base, amount: 0 }, { ...base, amount: -10 }]) {
    let failed = false;
    try { normalizeReceipt(bad, categories); } catch { failed = true; }
    assert(failed);
  }
});

Deno.test('rejeita corpo com campos extras, tipo errado ou categorias demais', () => {
  const image = { mimeType: 'image/jpeg', data: 'a'.repeat(20) };
  assert(BodySchema.safeParse({ image, categories }).success);
  assert(!BodySchema.safeParse({ image, categories, extra: 1 }).success);
  assert(!BodySchema.safeParse({ image: { ...image, mimeType: 'image/gif' }, categories }).success);
  assert(!BodySchema.safeParse({ image, categories: Array(101).fill('x') }).success);
});
