export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_PAYLOAD_CHARS = 2_000_000;
export interface InvoicePage { mimeType: "image/jpeg"; data: string }

export function validateInvoiceFile(file: Pick<File, "size" | "type">) {
  if (!file.size) throw new Error("O arquivo está vazio.");
  if (file.size > MAX_FILE_BYTES) throw new Error("Arquivo muito grande. Limite de 10 MB.");
  if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Envie um PDF ou uma imagem JPG, PNG ou WebP.");
}

export function validatePreparedPages(pages: InvoicePage[]) {
  if (!pages.length || pages.length > 30) throw new Error("Envie uma fatura com até 30 páginas.");
  if (pages.reduce((sum, page) => sum + page.data.length, 0) > MAX_PAYLOAD_CHARS) throw new Error("A fatura ficou grande demais para uma leitura segura. Divida o PDF em arquivos menores.");
}

function encodedCanvas(canvas: HTMLCanvasElement): InvoicePage {
  return { mimeType: "image/jpeg", data: canvas.toDataURL("image/jpeg", 0.8).split(",")[1] };
}

export async function prepareInvoiceFile(file: File, signal: AbortSignal, onProgress: (message: string) => void): Promise<InvoicePage[]> {
  validateInvoiceFile(file);
  signal.throwIfAborted();
  if (file.type !== "application/pdf") {
    const image = await createImageBitmap(file);
    try {
      signal.throwIfAborted();
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Não foi possível preparar a imagem.");
      context.fillStyle = "white"; context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pages = [encodedCanvas(canvas)];
      validatePreparedPages(pages);
      return pages;
    } finally { image.close(); }
  }
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const abort = () => { void task.destroy(); };
  signal.addEventListener("abort", abort, { once: true });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 30) throw new Error("Envie uma fatura com até 30 páginas. Nenhuma página foi enviada.");
    const pages: InvoicePage[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      signal.throwIfAborted();
      onProgress(`Preparando página ${number} de ${pdf.numPages}...`);
      const page = await pdf.getPage(number);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(2, 1600 / Math.max(base.width, base.height)) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Não foi possível preparar o PDF.");
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      pages.push(encodedCanvas(canvas));
      validatePreparedPages(pages);
      page.cleanup();
    }
    return pages;
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof Error && error.name === "PasswordException") throw new Error("Este PDF está protegido por senha. Envie uma cópia sem senha.");
    throw error;
  } finally {
    signal.removeEventListener("abort", abort);
    await task.destroy();
  }
}

export function friendlyInvoiceError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/failed to fetch|failed to send|network|fetch failed/i.test(message)) return "Não foi possível enviar a fatura. Verifique sua conexão e tente novamente.";
  return message || "Não foi possível ler a fatura. Envie um arquivo legível e tente novamente.";
}