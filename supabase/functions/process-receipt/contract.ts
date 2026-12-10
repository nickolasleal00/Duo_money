import { z } from "npm:zod@3";
import { matchCategory, validDate } from "../process-invoice/contract.ts";

export { validImage } from "../process-invoice/contract.ts";

// Uma foto preparada no navegador (JPEG até 1600px) fica bem abaixo disso.
export const MAX_IMAGE_CHARS = 2_000_000;
export const MAX_CATEGORIES = 100;

export const BodySchema = z.object({
  image: z.object({
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    data: z.string().min(16).max(MAX_IMAGE_CHARS).regex(/^[A-Za-z0-9+/]+={0,2}$/),
  }).strict(),
  categories: z.array(z.string().trim().min(1).max(60)).max(MAX_CATEGORIES).default([]),
}).strict();

// Esquema enviado ao modelo: estrito e sem restrições; a validação financeira vem depois.
export const ExtractionSchema = z.object({
  is_receipt: z.boolean(),
  amount: z.number().nullable(),
  date: z.string().nullable(),
  vendor: z.string().nullable(),
  category: z.string().nullable(),
  confidence: z.number(),
}).strict();

export type Extraction = z.infer<typeof ExtractionSchema>;

export interface ReceiptResult {
  amount: number;
  date: string | null;
  vendor: string;
  category: string | null;
  confidence: number;
}

export function normalizeReceipt(result: Extraction, categories: string[]): ReceiptResult {
  if (!result.is_receipt) {
    throw new Error("Não reconheci um comprovante nesta imagem. Tire uma foto mais nítida da nota.");
  }
  if (result.amount === null || !Number.isFinite(result.amount) || result.amount <= 0 || result.amount > 10_000_000) {
    throw new Error("Não encontrei o valor total na nota. Confira a foto ou preencha manualmente.");
  }
  // Só aceita categoria que o usuário realmente tem cadastrada.
  const category = matchCategory(result.category, categories);
  return {
    amount: Math.round(result.amount * 100) / 100,
    date: validDate(result.date) ? result.date : null,
    vendor: (result.vendor ?? "").trim().slice(0, 120),
    category,
    confidence: Number.isFinite(result.confidence) ? Math.min(1, Math.max(0, result.confidence)) : 0,
  };
}
