import { useState, useEffect, useRef } from "react";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";
import { Upload, Loader2, FileText, Sparkles, X, AlertCircle, RefreshCw, AlertTriangle, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { prepareInvoiceFile, validateInvoiceFile, friendlyInvoiceError } from "@/lib/invoice-file";
import { useActiveScope } from "@/hooks/useActiveScope";
import { useAuth } from "@/contexts/AuthContext";
import { useCategories } from "@/hooks/useFinanceData";
import { InvoiceReviewDialog } from "./InvoiceReviewDialog";

export const InvoiceScanner = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [stepMessage, setStepMessage] = useState("");
  const [eta, setEta] = useState<number | null>(null);
  const [currentUploadId, setCurrentUploadId] = useState<string | null>(null);
  const [reviewData, setReviewData] = useState<{
    id?: string;
    items: any[];
    total_invoice_amount?: number;
    due_date?: string;
    closing_date?: string;
  } | null>(null);
  
  const { businessId, ready } = useActiveScope();
  const { user, profile } = useAuth();
  const { data: categories = [] } = useCategories();

  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const runRef = useRef(0);
  const qc = useQueryClient();

  useEffect(() => () => { runRef.current++; abortRef.current?.abort(); }, []);
  useEffect(() => {
    if (!isProcessing) return;
    const interval = setInterval(() => setEta(value => value === null ? null : Math.max(0, value - 1)), 1000);
    return () => clearInterval(interval);
  }, [isProcessing]);

  const resetState = () => {
    setIsProcessing(false); setProgress(0); setStepMessage("");
    setEta(null); setCurrentUploadId(null); setError(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file || busyRef.current) return;
    if (!user || !profile?.household_id || !ready) return toast.error("Aguarde o carregamento do seu perfil.");
    try { validateInvoiceFile(file); } catch (error) { setError(friendlyInvoiceError(error)); return; }
    busyRef.current = true;
    const run = ++runRef.current;
    const abort = new AbortController();
    abortRef.current = abort;
    let uploadId: string | null = null;
    const toastId = "invoice-processing";
    setIsProcessing(true); setError(null); setProgress(5);
    setStepMessage("Preparando arquivo..."); setEta(35);
    toast.loading("Preparando a leitura da fatura...", { id: toastId });
    try {
      const pages = await prepareInvoiceFile(file, abort.signal, setStepMessage);
      abort.signal.throwIfAborted();
      const { data: record, error: initError } = await supabase.from("invoice_uploads").insert({
        user_id: user.id, household_id: profile.household_id, business_id: businessId,
        status: "processing", progress: 15, step_message: "Enviando arquivo...",
      }).select("id").single();
      if (initError || !record) throw new Error("Não foi possível iniciar a leitura neste perfil.");
      uploadId = record.id;
      abort.signal.throwIfAborted();
      setCurrentUploadId(record.id); setProgress(15); setStepMessage("Enviando arquivo...");
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) throw new Error("Sua sessão expirou. Entre novamente.");
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/process-invoice`, {
        method: "POST", signal: abort.signal,
        headers: { "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${sessionData.session.access_token}` },
        body: JSON.stringify({ pages, uploadId: record.id, categories: categories.filter(c => c.type === "expense").map(c => c.name).slice(0, 100) }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || body?.message || "Não foi possível iniciar a leitura. Tente novamente mais tarde.");
      }
      if (!response.body) throw new Error("A leitura não retornou um resultado.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let result: any = null;
      const consume = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line);
        if (event.type === "error") throw new Error(event.error);
        if (event.type === "progress" && run === runRef.current) {
          setProgress(event.progress); setStepMessage(event.message);
          setEta(event.progress >= 85 ? 5 : 25);
        }
        if (event.type === "result") result = event.data;
      };
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n"); buffer = lines.pop() ?? "";
          lines.forEach(consume);
        }
        buffer += decoder.decode(); consume(buffer);
      } finally { reader.releaseLock(); }
      abort.signal.throwIfAborted();
      if (!result?.items?.length) throw new Error("Não foi possível identificar compras na fatura.");
      if (run !== runRef.current) return;
      setProgress(100); setStepMessage("Pronto!"); setEta(0);
      setReviewData({ id: record.id, items: result.items, total_invoice_amount: result.total_invoice_amount, due_date: result.due_date ?? undefined, closing_date: result.closing_date ?? undefined });
      qc.invalidateQueries({ queryKey: ["invoice_uploads"] });
      toast.success("Fatura lida com sucesso! Confira os lançamentos.", { id: toastId });
    } catch (error) {
      const cancelled = abort.signal.aborted;
      const message = cancelled ? "Leitura cancelada." : friendlyInvoiceError(error);
      if (uploadId) {
        await supabase.from("invoice_uploads").update({ status: "error", error_message: message, step_message: message }).eq("id", uploadId).eq("user_id", user.id).eq("status", "processing");
        qc.invalidateQueries({ queryKey: ["invoice_uploads"] });
      }
      if (run === runRef.current) {
        if (!cancelled) { setError(message); toast.error(message, { id: toastId }); }
        else toast.dismiss(toastId);
      }
    } finally {
      if (run === runRef.current) { busyRef.current = false; setIsProcessing(false); abortRef.current = null; }
    }
  };

  const cancelProcessing = () => {
    abortRef.current?.abort();
    setStepMessage("Cancelando leitura...");
  };

  return (
    <>
      <div className="flex flex-col gap-4">
        <input
          type="file"
          id="invoice-upload"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="hidden"
          onChange={handleFileChange}
          disabled={isProcessing}
        />

        {!isProcessing && !error ? (
          <Button
            type="button"
            variant="outline"
            className="w-full h-20 flex items-center justify-center gap-3 border-primary/30 bg-primary/5 hover:bg-primary/10 hover:border-primary text-primary font-semibold transition-all group rounded-2xl relative overflow-hidden"
            onClick={() => document.getElementById("invoice-upload")?.click()}
          >
            <div className="p-2 rounded-full bg-primary/20 group-hover:scale-110 transition-transform">
              <Upload className="w-6 h-6" />
            </div>
            <div className="flex flex-col items-start text-left">
              <span className="text-base font-bold flex items-center gap-1.5">
                Importar Fatura <Sparkles className="w-4 h-4 text-amber-400" />
              </span>
              <span className="text-[11px] font-normal text-muted-foreground">PDF ou Imagem lidos por Inteligência Artificial</span>
            </div>
          </Button>
        ) : isProcessing ? (
          <div className="w-full p-4 rounded-2xl border border-primary/20 bg-primary/5 space-y-4 animate-in fade-in zoom-in duration-300">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Loader2 className="w-8 h-8 text-primary animate-spin" />
                  <Sparkles className="w-4 h-4 text-amber-400 absolute -top-1 -right-1 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-primary">IA Analisando sua Fatura...</h3>
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                    {stepMessage || "Extraindo dados..."}
                  </p>
                </div>
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-8 w-8 rounded-full hover:bg-destructive/10 hover:text-destructive"
                onClick={cancelProcessing}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                <span>Progresso</span>
                <div className="flex items-center gap-2">
                  {eta !== null && eta > 0 && (
                    <span className="text-primary flex items-center gap-1 animate-pulse">
                      <Clock className="w-3 h-3" /> Estimativa: {eta}s
                    </span>
                  )}
                  {eta === 0 && <span>Leitura em andamento</span>}
                  <span>{progress}%</span>
                </div>
              </div>
              <Progress value={progress} className="h-2" />
            </div>

            <p className="text-[10px] text-center text-muted-foreground italic">
              Não feche esta página. A IA está identificando estabelecimentos e valores.
            </p>
          </div>
        ) : (
          <div className="w-full p-4 rounded-2xl border border-destructive/20 bg-destructive/5 space-y-4 animate-in fade-in zoom-in duration-300">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-destructive/10 text-destructive">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-sm text-destructive">Falha na Importação</h3>
                <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                  {error}
                </p>
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-8 w-8 rounded-full"
                onClick={resetState}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1 h-8 text-xs font-bold gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10"
                onClick={resetState}
              >
                <RefreshCw className="w-3 h-3" /> Tentar Novamente
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                className="flex-1 h-8 text-xs font-bold"
                onClick={() => document.getElementById("invoice-upload")?.click()}
              >
                Trocar Arquivo
              </Button>
            </div>
          </div>
        )}
      </div>

      {reviewData && (
        <InvoiceReviewDialog
          open={!!reviewData}
          onOpenChange={(open) => {
            if (!open) {
              setReviewData(null);
              resetState();
            }
          }}
          items={reviewData.items}
          invoiceId={reviewData.id}
          totalInvoiceAmount={reviewData.total_invoice_amount}
          dueDate={reviewData.due_date}
          closingDate={reviewData.closing_date}
          onComplete={() => {
            setReviewData(null);
            resetState();
          }}
        />
      )}
    </>
  );
};