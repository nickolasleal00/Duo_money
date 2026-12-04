import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useActiveScope } from "@/hooks/useActiveScope";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  FileText, 
  RefreshCcw, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  CreditCard as CardIcon,
  ChevronRight,
  Plus
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/format";
import { useState } from "react";
import { InvoiceReviewDialog } from "@/components/InvoiceReviewDialog";
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";

export default function InvoiceHistory() {
  const { businessId, ready } = useActiveScope();
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const [reprocessingInvoice, setReprocessingInvoice] = useState<any>(null);
  const [deletingInvoiceId, setDeletingInvoiceId] = useState<string | null>(null);

  const { data: uploads, isLoading } = useQuery({
    queryKey: ["invoice_uploads", user?.id, profile?.household_id, businessId],
    queryFn: async () => {
      let query = supabase
        .from("invoice_uploads")
        .select(`
          *,
          credit_cards (
            name
          )
        `)
        .order("created_at", { ascending: false }).eq("household_id", profile?.household_id ?? "");
      query = businessId ? query.eq("business_id", businessId) : query.is("business_id", null);
      const { data, error } = await query;

      if (error) throw error;
      return data;
    },
    enabled: ready,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      // 1. Delete associated transactions
      const { error: txError } = await supabase
        .from("transactions")
        .delete()
        .eq("invoice_id", id);
      
      if (txError) throw txError;

      // 2. Delete the upload record
      const { error: uploadError } = await supabase
        .from("invoice_uploads")
        .delete()
        .eq("id", id);

      if (uploadError) throw uploadError;
    },
    onSuccess: () => {
      toast.success("Importação excluída com sucesso");
      queryClient.invalidateQueries({ queryKey: ["invoice_uploads"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      setDeletingInvoiceId(null);
    },
    onError: (error: any) => {
      toast.error("Erro ao excluir importação: " + error.message);
    }
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case "processing":
        return <Clock className="w-5 h-5 text-amber-500 animate-pulse" />;
      case "error":
        return <AlertCircle className="w-5 h-5 text-destructive" />;
      default:
        return <Clock className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "completed":
        return "Concluída";
      case "processing":
        return "Processando";
      case "error":
        return "Erro";
      default:
        return status;
    }
  };

  if (isLoading) {
    return (
      <div className="container py-8 space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container py-8 space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Histórico de Faturas</h1>
          <p className="text-muted-foreground">
            Gerencie e revise todas as importações de faturas de cartão de crédito realizadas.
          </p>
        </div>
      </div>

      {!uploads || uploads.length === 0 ? (
        <Card className="border-dashed flex flex-col items-center justify-center p-12 text-center bg-muted/20">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <FileText className="w-8 h-8 text-muted-foreground" />
          </div>
          <CardTitle className="mb-2">Nenhuma fatura importada</CardTitle>
          <CardDescription className="max-w-xs mx-auto mb-6">
            Você ainda não importou nenhuma fatura. Use o scanner na tela de Cartões para começar.
          </CardDescription>
          <Button onClick={() => window.location.href = '/cartoes'} className="gap-2">
            Ir para Cartões <ChevronRight className="w-4 h-4" />
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4">
          {uploads.map((upload) => (
            <Card key={upload.id} className="overflow-hidden group hover:border-primary/50 transition-all duration-300">
              <div className="p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-2xl ${upload.status === 'error' ? 'bg-destructive/10' : 'bg-primary/10'}`}>
                    <FileText className={`w-6 h-6 ${upload.status === 'error' ? 'text-destructive' : 'text-primary'}`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-lg leading-none">
                        {upload.credit_cards?.name || "Cartão não identificado"}
                      </h3>
                      <Badge variant={upload.status === 'completed' ? 'secondary' : upload.status === 'error' ? 'destructive' : 'outline'} className="text-[10px] uppercase font-bold tracking-wider">
                        {getStatusLabel(upload.status)}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground flex items-center gap-2">
                      <Clock className="w-3 h-3" />
                      {format(new Date(upload.created_at), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-8 w-full sm:w-auto">
                  <div className="grid grid-cols-2 sm:flex sm:items-center gap-4 sm:gap-8 flex-1 sm:flex-none">
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-0.5">Itens</p>
                      <p className="font-medium">{upload.items_count || 0}</p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-0.5">Total</p>
                      <p className="font-bold text-primary">{formatCurrency(upload.total_amount || 0)}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button 
                      variant="outline" 
                      size="icon" 
                      title="Reprocessar"
                      className="h-9 w-9 rounded-xl hover:bg-primary/10 hover:text-primary border-primary/20"
                      onClick={() => setReprocessingInvoice(upload)}
                      disabled={upload.status === 'processing'}
                    >
                      <RefreshCcw className="w-4 h-4" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="icon" 
                      title="Excluir"
                      className="h-9 w-9 rounded-xl hover:bg-destructive/10 hover:text-destructive border-destructive/20 text-destructive/70"
                      onClick={() => setDeletingInvoiceId(upload.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
              
              {upload.error_message && (
                <div className="px-6 pb-4">
                  <div className="bg-destructive/10 text-destructive text-xs p-3 rounded-lg flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    {upload.error_message}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Dialog para reprocessar (Review) */}
      {reprocessingInvoice && (
        <InvoiceReviewDialog
          open={!!reprocessingInvoice}
          onOpenChange={(open) => !open && setReprocessingInvoice(null)}
          items={reprocessingInvoice.raw_data || []}
          invoiceId={reprocessingInvoice.id}
          initialCardId={reprocessingInvoice.credit_card_id}
          totalInvoiceAmount={reprocessingInvoice.total_amount}
          dueDate={reprocessingInvoice.due_date}
          closingDate={reprocessingInvoice.closing_date}
          onComplete={() => {
            setReprocessingInvoice(null);
            queryClient.invalidateQueries({ queryKey: ["invoice_uploads"] });
            queryClient.invalidateQueries({ queryKey: ["transactions"] });
          }}
        />
      )}

      {/* Confirmação de exclusão */}
      <AlertDialog open={!!deletingInvoiceId} onOpenChange={(open) => !open && setDeletingInvoiceId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir importação?</AlertDialogTitle>
            <AlertDialogDescription>
              Iso irá remover este registro de histórico e **todas as transações** que foram criadas a partir desta fatura. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => deletingInvoiceId && deleteMutation.mutate(deletingInvoiceId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Confirmar Exclusão
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
