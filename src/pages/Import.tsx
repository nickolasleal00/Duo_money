import { useMemo, useRef, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveScope, useBusinesses } from "@/hooks/useActiveScope";
import { useAccounts, useCreditCards, useCategories } from "@/hooks/useFinanceData";
import { transactionOwner } from "@/lib/finance-isolation";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Upload, X, Download } from "lucide-react";
import {
  HEADERS,
  parseCSV,
  parseXLSX,
  validateRows,
  type ImportRowResult,
} from "@/lib/importTransactions";

export default function Import() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const { scope, businessId } = useActiveScope();
  const { data: businesses = [] } = useBusinesses();

  const [fileName, setFileName] = useState<string | null>(null);
  const [results, setResults] = useState<ImportRowResult[]>([]);
  const [unknownHeaders, setUnknownHeaders] = useState<string[]>([]);
  const [missingHeaders, setMissingHeaders] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: accounts = [] } = useAccounts();
  const { data: cards = [] } = useCreditCards();
  const { data: categories = [] } = useCategories();
  useEffect(() => { setResults([]); setFileName(null); }, [businessId, profile?.id]);

  const lookups = useMemo(() => ({
    accounts: new Map(accounts.map((a) => [a.name.toLowerCase(), a])),
    cards: new Map(cards.map((c) => [c.name.toLowerCase(), c])),
    categories: new Map(categories.map((c) => [`${c.name.toLowerCase()}::${c.type}`, c])),
    businesses: new Map(businesses.map((b) => [b.name.toLowerCase(), b])),
  }), [accounts, cards, categories, businesses]);

  // augment results with reference errors after parse-time
  const enriched = useMemo<ImportRowResult[]>(() => {
    return results.map((r) => {
      if (!r.parsed) return r;
      const refErrors = [...r.errors];
      const p = r.parsed;
      if ((p.escopo === "empresa") !== Boolean(businessId) || (businessId && lookups.businesses.get(p.empresa?.toLowerCase() ?? "")?.id !== businessId)) refErrors.push({ field: "escopo", message: "A linha pertence a outro perfil ou empresa. Selecione o perfil correto antes de importar." });
      if (accounts.filter(a => a.name.toLowerCase() === p.conta.toLowerCase()).length > 1) refErrors.push({ field: "conta", message: "Nome de conta duplicado: use nomes distintos por titular." });
      if (p.cartao && cards.filter(c => c.name.toLowerCase() === p.cartao?.toLowerCase()).length > 1) refErrors.push({ field: "cartao", message: "Nome de cartão duplicado: use nomes distintos por titular." });
      if (!lookups.accounts.has(p.conta.toLowerCase())) {
        refErrors.push({ field: "conta", message: `conta "${p.conta}" não existe — crie em Contas antes de importar` });
      }
      if (p.metodo_pagamento === "credito" && p.cartao && !lookups.cards.has(p.cartao.toLowerCase())) {
        refErrors.push({ field: "cartao", message: `cartao "${p.cartao}" não existe — crie em Cartões antes de importar` });
      }
      if (p.escopo === "empresa" && p.empresa && !lookups.businesses.has(p.empresa.toLowerCase())) {
        refErrors.push({ field: "empresa", message: `empresa "${p.empresa}" não existe — crie em Empresas antes de importar` });
      }
      return { ...r, errors: refErrors };
    });
  }, [results, lookups, businessId, accounts, cards]);

  const totals = useMemo(() => {
    const ok = enriched.filter((r) => r.errors.length === 0).length;
    const err = enriched.length - ok;
    return { total: enriched.length, ok, err };
  }, [enriched]);

  const errorRows = enriched.filter((r) => r.errors.length > 0);
  const validRows = enriched.filter((r) => r.errors.length === 0);

  const reset = () => {
    setFileName(null);
    setResults([]);
    setUnknownHeaders([]);
    setMissingHeaders([]);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onFile = async (file: File) => {
    try {
      setFileName(file.name);
      const isXlsx = /\.xlsx$/i.test(file.name);
      const rows = isXlsx ? await parseXLSX(file) : parseCSV(await file.text());
      if (rows.length === 0) {
        toast.error("Arquivo vazio ou sem linhas de dados");
        return;
      }
      const headers = Object.keys(rows[0]);
      const required = ["data", "descricao", "valor", "tipo", "conta", "escopo"];
      const missing = required.filter((h) => !headers.includes(h));
      const unknown = headers.filter((h) => !HEADERS.includes(h as any));
      setMissingHeaders(missing);
      setUnknownHeaders(unknown);
      if (missing.length > 0) {
        toast.error(`Colunas obrigatórias ausentes: ${missing.join(", ")}`);
      }
      setResults(validateRows(rows));
      if (rows.length > 1000) {
        toast.warning("Mais de 1000 linhas — a importação pode demorar.");
      }
    } catch (e: any) {
      toast.error("Falha ao ler arquivo: " + (e.message || e));
      reset();
    }
  };

  const handleImport = async () => {
    if (!profile || importing) return;
    if (validRows.length === 0) return toast.error("Nenhuma linha válida para importar");

    setImporting(true);
    try {
      const payload = validRows.map((r) => {
        const p = r.parsed;
        if (!p) throw new Error("Linha inválida");
        const account = lookups.accounts.get(p.conta.toLowerCase());
        const card = p.cartao ? lookups.cards.get(p.cartao.toLowerCase()) : null;
        const business = p.empresa ? lookups.businesses.get(p.empresa.toLowerCase()) : null;
        const catKey = p.categoria ? `${p.categoria.toLowerCase()}::${p.tipo === "receita" ? "income" : "expense"}` : null;
        const category = catKey ? lookups.categories.get(catKey) : null;
        const resource = p.metodo_pagamento === "credito" ? card : account;
        if (!resource) throw new Error("Conta ou cartão indisponível neste perfil");
        return {
          date: p.data,
          description: p.descricao,
          amount: Number(p.valor),
          type: p.tipo === "receita" ? "income" : "expense",
          payment_method: ({ dinheiro: "cash", debito: "debit_card", credito: "credit_card", transferencia: "transfer", boleto: "transfer", pix: "pix" } as const)[p.metodo_pagamento ?? "pix"],
          status: p.status === "agendado" ? "pendente" : p.status ?? "pago",
          installments: p.parcelas,
          installment_number: 1,
          owner_type: transactionOwner(resource.owner_type),
          bank_account_id: p.metodo_pagamento === "credito" ? null : account?.id ?? null,
          credit_card_id: p.metodo_pagamento === "credito" ? card?.id ?? null : null,
          category_id: category?.id ?? null,
          business_id: businessId,
          household_id: profile.household_id,
          user_id: profile.id,
        };
      });

      // Insert in batches of 200
      const batchSize = 200;
      let inserted = 0;
      for (let i = 0; i < payload.length; i += batchSize) {
        const slice = payload.slice(i, i + batchSize);
        const { error } = await supabase.from("transactions").insert(slice as any);
        if (error) throw error;
        inserted += slice.length;
      }
      toast.success(`${inserted} lançamento(s) importado(s)!`);
      qc.invalidateQueries({ queryKey: ["transactions"] });
      reset();
    } catch (e: any) {
      toast.error("Erro ao importar: " + (e.message || e));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="container mx-auto p-4 sm:p-6 max-w-6xl space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-primary" /> Importar Lançamentos
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Envie um arquivo CSV ou XLSX no formato do template. Você verá os erros antes de salvar.
          </p>
        </div>
        <a
          href="https://duo-money.lovable.app/dagrana_template_importacao.xlsx"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
        >
          <Download className="w-4 h-4" /> Baixar template
        </a>
      </div>

      <Card>
        <CardContent className="py-8">
          <div className="border-2 border-dashed border-border rounded-2xl p-8 text-center space-y-3">
            <Upload className="w-10 h-10 mx-auto text-muted-foreground/50" />
            <div>
              <Button onClick={() => inputRef.current?.click()} disabled={importing}>
                Selecionar arquivo (CSV ou XLSX)
              </Button>
              <input
                ref={inputRef}
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onFile(f);
                }}
              />
            </div>
            {fileName && (
              <p className="text-sm text-muted-foreground flex items-center justify-center gap-2">
                <FileSpreadsheet className="w-4 h-4" /> {fileName}
                <button onClick={reset} className="text-destructive hover:underline">
                  <X className="w-4 h-4" />
                </button>
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {missingHeaders.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="w-4 h-4" />
          <AlertTitle>Cabeçalho inválido</AlertTitle>
          <AlertDescription>
            Faltam as colunas obrigatórias: <strong>{missingHeaders.join(", ")}</strong>. Use o template oficial.
          </AlertDescription>
        </Alert>
      )}

      {unknownHeaders.length > 0 && (
        <Alert>
          <AlertTriangle className="w-4 h-4" />
          <AlertTitle>Colunas desconhecidas serão ignoradas</AlertTitle>
          <AlertDescription>{unknownHeaders.join(", ")}</AlertDescription>
        </Alert>
      )}

      {enriched.length > 0 && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <StatCard label="Total de linhas" value={totals.total} />
            <StatCard label="Válidas" value={totals.ok} tone="success" />
            <StatCard label="Com erro" value={totals.err} tone="error" />
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Pré-visualização</CardTitle>
              <Button
                onClick={handleImport}
                disabled={importing || validRows.length === 0}
                className="gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {importing ? "Importando…" : `Importar ${validRows.length} válida(s)`}
              </Button>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue={errorRows.length > 0 ? "errors" : "valid"}>
                <TabsList>
                  <TabsTrigger value="errors">
                    Erros <Badge variant="destructive" className="ml-2">{errorRows.length}</Badge>
                  </TabsTrigger>
                  <TabsTrigger value="valid">
                    Válidas <Badge variant="secondary" className="ml-2">{validRows.length}</Badge>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="errors" className="mt-4">
                  {errorRows.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-6 text-center">Nenhum erro 🎉</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-16">Linha</TableHead>
                            <TableHead>Descrição</TableHead>
                            <TableHead>Erros</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {errorRows.map((r) => (
                            <TableRow key={r.line}>
                              <TableCell className="font-mono text-xs">{r.line}</TableCell>
                              <TableCell className="text-xs">
                                <div className="font-medium">{String(r.raw.descricao ?? "—")}</div>
                                <div className="text-muted-foreground">
                                  {String(r.raw.data ?? "")} · {String(r.raw.valor ?? "")} · {String(r.raw.escopo ?? "")}
                                </div>
                              </TableCell>
                              <TableCell>
                                <ul className="space-y-1">
                                  {r.errors.map((e, i) => (
                                    <li key={i} className="text-xs text-destructive flex gap-2">
                                      <Badge variant="outline" className="text-[10px] h-4 px-1.5">{e.field || "linha"}</Badge>
                                      {e.message}
                                    </li>
                                  ))}
                                </ul>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="valid" className="mt-4">
                  <div className="overflow-x-auto max-h-[480px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-16">Linha</TableHead>
                          <TableHead>Data</TableHead>
                          <TableHead>Descrição</TableHead>
                          <TableHead className="text-right">Valor</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead>Conta</TableHead>
                          <TableHead>Escopo</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {validRows.map((r) => (
                          <TableRow key={r.line}>
                            <TableCell className="font-mono text-xs">{r.line}</TableCell>
                            <TableCell className="text-xs">{r.parsed!.data}</TableCell>
                            <TableCell className="text-xs">{r.parsed!.descricao}</TableCell>
                            <TableCell className="text-xs text-right">
                              {Number(r.parsed!.valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                            </TableCell>
                            <TableCell>
                              <Badge variant={r.parsed!.tipo === "receita" ? "default" : "destructive"}>
                                {r.parsed!.tipo}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs">{r.parsed!.conta}</TableCell>
                            <TableCell className="text-xs">{r.parsed!.escopo}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone?: "success" | "error" }) {
  const color =
    tone === "success" ? "text-emerald-600" : tone === "error" ? "text-destructive" : "text-foreground";
  return (
    <Card>
      <CardContent className="py-4 text-center">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground/70 font-bold">{label}</p>
        <p className={`text-3xl font-black mt-1 ${color}`}>{value}</p>
      </CardContent>
    </Card>
  );
}
