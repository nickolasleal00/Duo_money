import { z } from "npm:zod@3";

export const MAX_PAYLOAD_CHARS = 2_000_000;
export const BodySchema = z.object({
  uploadId: z.string().uuid(),
  pages: z.array(z.object({
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    data: z.string().min(16).max(MAX_PAYLOAD_CHARS).regex(/^[A-Za-z0-9+/]+={0,2}$/),
  }).strict()).min(1).max(30),
  // Categorias de despesa do usuário; opcional para clientes antigos.
  categories: z.array(z.string().trim().min(1).max(60)).max(100).default([]),
}).strict().refine(body => body.pages.reduce((sum, page) => sum + page.data.length, 0) <= MAX_PAYLOAD_CHARS, "Arquivo preparado muito grande");

export function validImage(data: string, mimeType: string) {
  const bytes = atob(data.slice(0, 16));
  if (mimeType === "image/jpeg") return bytes.charCodeAt(0) === 255 && bytes.charCodeAt(1) === 216;
  if (mimeType === "image/png") return bytes.charCodeAt(0) === 137 && bytes.slice(1, 4) === "PNG";
  return bytes.slice(0, 4) === "RIFF" && bytes.slice(8, 12) === "WEBP";
}

// Wire schema stays strict and unconstrained; financial validation runs afterward.
export const ExtractionSchema = z.object({
  items: z.array(z.object({
    date: z.string().nullable(), description: z.string(), amount: z.number(),
    installment_number: z.number().nullable(), installments: z.number().nullable(),
    category: z.string().nullable(),
  }).strict()),
  total_invoice_amount: z.number().nullable(),
  due_date: z.string().nullable(), closing_date: z.string().nullable(),
}).strict();

export function validDate(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value);
}

/** Devolve o nome exato da categoria do usuário que corresponde à sugestão da IA, ignorando maiúsculas. */
export function matchCategory(suggestion: string | null, categories: string[]): string | null {
  const wanted = suggestion?.trim().toLocaleLowerCase("pt-BR");
  if (!wanted) return null;
  return categories.find(name => name.toLocaleLowerCase("pt-BR") === wanted) ?? null;
}

export function normalizeExtraction(result: z.infer<typeof ExtractionSchema>, categories: string[] = []) {
  if (!result.items.length) throw new Error("Não foi possível identificar compras. Envie uma fatura legível com os lançamentos.");
  const items = result.items.map(item => {
    const installment = item.installment_number ?? 1;
    const total = item.installments ?? 1;
    if (!validDate(item.date) || !item.description.trim() || !Number.isFinite(item.amount) || item.amount <= 0 || !Number.isInteger(installment) || !Number.isInteger(total) || installment < 1 || total < installment || total > 120) {
      throw new Error("A fatura contém um lançamento incompleto. Envie um arquivo mais legível; nenhum lançamento foi salvo.");
    }
    return { ...item, id: crypto.randomUUID(), date: item.date, category: matchCategory(item.category, categories) ?? (item.category?.trim() || "Outros"), installment_number: installment, installments: total };
  });
  return { items, total_invoice_amount: result.total_invoice_amount ?? items.reduce((sum, item) => sum + item.amount, 0), due_date: validDate(result.due_date) ? result.due_date : null, closing_date: validDate(result.closing_date) ? result.closing_date : null };
}