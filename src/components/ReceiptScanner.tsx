import { useState } from "react";
import { Button } from "./ui/button";
import { Camera, Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCategories } from "@/hooks/useFinanceData";
import { useAuth } from "@/contexts/AuthContext";
import { prepareInvoiceFile } from "@/lib/invoice-file";
import { RECEIPTS_BUCKET, RECEIPT_IMAGE_TYPES, base64ToBlob, validateReceiptFile } from "@/lib/receipts";

export interface ExtractedReceipt {
  amount: number;
  date: string;
  description: string;
  category_id: string;
  confidence: number;
  /** Caminho do arquivo no bucket privado (não é um link público). */
  receipt_path?: string;
  /** Prévia local da imagem, para exibir sem novo download. */
  receipt_preview?: string;
}

interface ReceiptScannerProps {
  onDataExtracted: (data: ExtractedReceipt) => void;
}

interface ReceiptResponse {
  amount: number;
  date: string | null;
  vendor: string;
  category: string | null;
  confidence: number;
}

// supabase.functions.invoke esconde o corpo do erro; lemos a mensagem amigável da function.
async function functionErrorMessage(error: unknown): Promise<string> {
  const context = (error as { context?: Response })?.context;
  if (context && typeof context.json === "function") {
    try {
      const body = await context.json();
      if (typeof body?.error === "string") return body.error;
    } catch { /* corpo não é JSON */ }
  }
  const message = error instanceof Error ? error.message : "";
  if (/failed to fetch|failed to send|network/i.test(message)) return "Sem conexão. Verifique a internet e tente de novo.";
  return "Não foi possível ler a nota. Tente uma foto mais nítida.";
}

export const ReceiptScanner = ({ onDataExtracted }: ReceiptScannerProps) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const { data: categories = [] } = useCategories();
  const { user } = useAuth();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;

    setIsProcessing(true);
    const toastId = toast.loading("A IA está lendo sua nota...");

    try {
      validateReceiptFile(file);
      // Redimensiona para JPEG (até 1600px). Isso também remove metadados da foto, como localização GPS.
      const [image] = await prepareInvoiceFile(file, new AbortController().signal, () => {});

      const expenseCategories = categories.filter(c => c.type === "expense");
      const path = `${user.id}/${crypto.randomUUID()}.jpg`;

      const [reading, upload] = await Promise.all([
        supabase.functions.invoke<ReceiptResponse>("process-receipt", {
          body: { image, categories: expenseCategories.map(c => c.name) },
        }),
        supabase.storage.from(RECEIPTS_BUCKET).upload(path, base64ToBlob(image.data, image.mimeType), {
          contentType: image.mimeType,
        }),
      ]);

      if (reading.error || !reading.data) {
        if (!upload.error) void supabase.storage.from(RECEIPTS_BUCKET).remove([path]);
        throw new Error(await functionErrorMessage(reading.error));
      }

      const data = reading.data;
      const matchedCategory = expenseCategories.find(c => c.name === data.category);

      onDataExtracted({
        amount: data.amount,
        date: data.date || new Date().toISOString().slice(0, 10),
        description: data.vendor,
        category_id: matchedCategory?.id || expenseCategories[0]?.id || "",
        confidence: data.confidence,
        receipt_path: upload.error ? undefined : path,
        receipt_preview: `data:${image.mimeType};base64,${image.data}`,
      });

      if (upload.error) {
        toast.warning("Dados lidos, mas não foi possível anexar a foto da nota.", { id: toastId });
      } else {
        toast.success("Pronto! Verifique os dados abaixo.", { id: toastId });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao processar imagem.", { id: toastId });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 mb-4">
      <input
        type="file"
        id="receipt-upload"
        accept={RECEIPT_IMAGE_TYPES.join(",")}
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
        disabled={isProcessing}
      />
      <Button
        type="button"
        variant="outline"
        className="w-full h-16 flex items-center justify-center gap-3 border-primary/30 bg-primary/5 hover:bg-primary/10 hover:border-primary text-primary font-semibold transition-all group rounded-2xl"
        onClick={() => document.getElementById("receipt-upload")?.click()}
        disabled={isProcessing}
      >
        {isProcessing ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <div className="flex flex-col items-start">
              <span className="text-sm">Processando...</span>
              <span className="text-[10px] font-normal text-muted-foreground">Isso leva cerca de 5-10 segundos</span>
            </div>
          </>
        ) : (
          <>
            <div className="p-2 rounded-full bg-primary/20 group-hover:scale-110 transition-transform">
              <Camera className="w-6 h-6" />
            </div>
            <div className="flex flex-col items-start text-left">
              <span className="text-base flex items-center gap-1.5">
                Escanear Nota com IA <Sparkles className="w-4 h-4" />
              </span>
              <span className="text-[11px] font-normal text-muted-foreground">Tire uma foto ou anexe um comprovante</span>
            </div>
          </>
        )}
      </Button>
    </div>
  );
};
