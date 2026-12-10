export const RECEIPTS_BUCKET = "receipts";
export const RECEIPT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const RECEIPT_SIGNED_URL_SECONDS = 60 * 60;

// Transações antigas guardam o link público inteiro; as novas guardam só o caminho no bucket.
const STORAGE_URL = /\/storage\/v1\/object\/(?:public|sign|authenticated)\/receipts\/([^?#]+)/;

/** Converte o valor salvo em `transactions.receipt_url` no caminho do arquivo no bucket privado. */
export function receiptPathFromValue(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = value.match(STORAGE_URL);
  if (match) return decodeURIComponent(match[1]);
  if (/^[a-z]+:/i.test(value)) return null; // link externo ou data URL: não é um arquivo do bucket
  return value;
}

export function validateReceiptFile(file: Pick<File, "size" | "type">) {
  if (!file.size) throw new Error("A imagem está vazia.");
  if (!RECEIPT_IMAGE_TYPES.includes(file.type)) throw new Error("Envie uma foto JPG, PNG ou WebP da nota.");
}

export function base64ToBlob(data: string, mimeType: string): Blob {
  const bytes = Uint8Array.from(atob(data), char => char.charCodeAt(0));
  return new Blob([bytes], { type: mimeType });
}
