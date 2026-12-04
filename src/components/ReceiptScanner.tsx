import { useState } from "react";
import { Button } from "./ui/button";
import { Camera, Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCategories } from "@/hooks/useFinanceData";
import { useAuth } from "@/contexts/AuthContext";

interface ReceiptScannerProps {
  onDataExtracted: (data: {
    amount: number;
    date: string;
    description: string;
    category_id: string;
    confidence: number;
    receipt_url?: string;
  }) => void;
}

export const ReceiptScanner = ({ onDataExtracted }: ReceiptScannerProps) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const { data: categories = [] } = useCategories();
  const { user } = useAuth();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Imagem muito grande. Tente uma foto com menos de 5MB.");
      return;
    }

    setIsProcessing(true);
    const toastId = toast.loading("A IA está lendo sua nota...");

    try {
      // 1. Upload to Storage (Optional but good for record keeping)
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${crypto.randomUUID()}.${fileExt}`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('receipts')
        .upload(fileName, file);

      if (uploadError) console.error("Upload error:", uploadError);
      
      const { data: { publicUrl } } = supabase.storage
        .from('receipts')
        .getPublicUrl(fileName);

      // 2. Convert to base64 for Edge Function (GPT-4o requirement)
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const result = reader.result as string;
          const base64 = result.split(",")[1];
          resolve(base64);
        };
        reader.onerror = reject;
      });
      reader.readAsDataURL(file);
      const base64 = await base64Promise;

      // 3. Call Edge Function
      const expenseCats = categories.filter(c => c.type === 'expense').map(c => c.name);
      
      const { data, error } = await supabase.functions.invoke("process-receipt", {
        body: { image: base64, categories: expenseCats },
      });

      if (error) {
        if (error.message?.includes('OPENAI_API_KEY')) {
          throw new Error("Configuração necessária: Adicione a OPENAI_API_KEY nas Secrets do Supabase.");
        }
        throw error;
      }

      if (!data) throw new Error("Não foi possível extrair dados da imagem.");

      const matchedCat = categories.find(c => 
        c.name.toLowerCase() === data.category?.toLowerCase() && c.type === 'expense'
      );
      
      onDataExtracted({
        amount: data.amount || 0,
        date: data.date || new Date().toISOString().slice(0, 10),
        description: data.vendor || "",
        category_id: matchedCat?.id || categories.find(c => c.type === 'expense')?.id || "",
        confidence: data.confidence || 0,
        receipt_url: publicUrl,
      });

      toast.success("Pronto! Verifique os dados abaixo.", { id: toastId });
    } catch (err: any) {
      console.error("Scanner Error:", err);
      toast.error(err.message || "Erro ao processar imagem.", { id: toastId });
    } finally {
      setIsProcessing(false);
      e.target.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-2 mb-4">
      <input
        type="file"
        id="receipt-upload"
        accept="image/*"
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
