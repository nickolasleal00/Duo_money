import { z } from "zod";

export const HEADERS = [
  "data", "descricao", "valor", "tipo", "categoria", "conta",
  "metodo_pagamento", "cartao", "parcelas", "status",
  "escopo", "empresa", "tags", "observacoes",
] as const;

export type ImportHeader = typeof HEADERS[number];

export const TIPO = ["receita", "despesa"] as const;
export const METODO = ["pix", "dinheiro", "debito", "credito", "boleto", "transferencia"] as const;
export const STATUS = ["pago", "pendente", "agendado"] as const;
export const ESCOPO = ["individual", "casal", "empresa"] as const;

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const rowSchema = z
  .object({
    data: z
      .string()
      .trim()
      .nonempty("data é obrigatória")
      .regex(dateRegex, "data deve estar no formato AAAA-MM-DD")
      .refine((v) => !Number.isNaN(new Date(v + "T00:00:00").getTime()), "data inválida"),
    descricao: z.string().trim().nonempty("descricao é obrigatória").max(200, "descricao máx 200 caracteres"),
    valor: z
      .union([z.number(), z.string()])
      .transform((v) => (typeof v === "number" ? v : Number(String(v).replace(",", "."))))
      .refine((n) => !Number.isNaN(n), "valor não é numérico")
      .refine((n) => n > 0, "valor deve ser maior que zero")
      .refine((n) => n <= 1_000_000_000, "valor excede o limite"),
    tipo: z.enum(TIPO, { errorMap: () => ({ message: `tipo deve ser ${TIPO.join(" ou ")}` }) }),
    categoria: z.string().trim().max(80).optional().or(z.literal("")),
    conta: z.string().trim().nonempty("conta é obrigatória").max(80),
    metodo_pagamento: z
      .enum(METODO, { errorMap: () => ({ message: `metodo_pagamento inválido` }) })
      .optional()
      .or(z.literal("").transform(() => undefined as any)),
    cartao: z.string().trim().max(80).optional().or(z.literal("")),
    parcelas: z
      .union([z.number(), z.string()])
      .transform((v) => {
        const s = typeof v === "number" ? v : Number(v ?? 1);
        return Number.isFinite(s) && s > 0 ? Math.trunc(s) : 1;
      })
      .pipe(z.number().int().min(1, "parcelas mínimo 1").max(360, "parcelas máximo 360")),
    status: z.enum(STATUS).optional().or(z.literal("").transform(() => undefined as any)),
    escopo: z.enum(ESCOPO, { errorMap: () => ({ message: `escopo deve ser ${ESCOPO.join(", ")}` }) }),
    empresa: z.string().trim().max(120).optional().or(z.literal("")),
    tags: z.string().trim().max(200).optional().or(z.literal("")),
    observacoes: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .superRefine((row, ctx) => {
    if (row.metodo_pagamento === "credito" && !row.cartao) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["cartao"], message: "cartao é obrigatório quando metodo_pagamento = credito" });
    }
    if (row.escopo === "empresa" && !row.empresa) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["empresa"], message: "empresa é obrigatória quando escopo = empresa" });
    }
    if (row.parcelas > 1 && row.metodo_pagamento !== "credito") {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["parcelas"], message: "parcelas > 1 só é permitido em metodo_pagamento = credito" });
    }
  });

export type ParsedRow = z.infer<typeof rowSchema>;

export interface RowError {
  field: string;
  message: string;
}

export interface ImportRowResult {
  line: number;
  raw: Record<string, any>;
  parsed?: ParsedRow;
  errors: RowError[];
}

export function validateRows(rows: Record<string, any>[]): ImportRowResult[] {
  return rows.map((raw, idx) => {
    const result = rowSchema.safeParse(raw);
    if (result.success) return { line: idx + 2, raw, parsed: result.data, errors: [] };
    return {
      line: idx + 2,
      raw,
      errors: result.error.issues.map((i) => ({
        field: String(i.path[0] ?? ""),
        message: i.message,
      })),
    };
  });
}

/** Parse simple CSV with comma or semicolon detection. Handles quoted fields. */
export function parseCSV(text: string): Record<string, any>[] {
  // Strip BOM
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";

  const rows: string[][] = [];
  let cur: string[] = [];
  let val = "";
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (inQuotes) {
      if (c === '"' && clean[i + 1] === '"') { val += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else val += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === sep) { cur.push(val); val = ""; }
      else if (c === "\n") { cur.push(val); rows.push(cur); cur = []; val = ""; }
      else if (c === "\r") { /* skip */ }
      else val += c;
    }
  }
  if (val.length > 0 || cur.length > 0) { cur.push(val); rows.push(cur); }
  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  return rows.slice(1)
    .filter((r) => r.some((c) => c.trim() !== ""))
    .map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? "").trim()])));
}

export async function parseXLSX(file: File): Promise<Record<string, any>[]> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const out: Record<string, any>[] = [];
  let header: string[] = [];
  ws.eachRow((row, idx) => {
    const values = (row.values as any[]).slice(1).map((v) => {
      if (v == null) return "";
      if (v instanceof Date) {
        const y = v.getFullYear();
        const m = String(v.getMonth() + 1).padStart(2, "0");
        const d = String(v.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      }
      if (typeof v === "object" && "result" in v) return (v as any).result ?? "";
      if (typeof v === "object" && "text" in v) return (v as any).text ?? "";
      return v;
    });
    if (idx === 1) {
      header = values.map((v) => String(v).trim().toLowerCase());
    } else if (values.some((v) => String(v ?? "").trim() !== "")) {
      out.push(Object.fromEntries(header.map((h, i) => [h, values[i] ?? ""])));
    }
  });
  return out;
}
