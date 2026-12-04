import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { 
  Database, 
  Search, 
  ChevronLeft, 
  ChevronRight,
  Filter,
  Download,
  RefreshCw
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const TABLES = [
  "profiles",
  "bank_accounts",
  "transactions",
  "categories",
  "credit_cards",
  "admin_audit_logs",
  "global_notifications"
];

export default function AdminDatabase() {
  const [selectedTable, setSelectedTable] = useState(TABLES[0]);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 15;

  const { data: tableResponse, isLoading, refetch } = useQuery({
    queryKey: ["admin-db", selectedTable, page, searchTerm],
    queryFn: async () => {
      let query = supabase.from(selectedTable as any).select("*", { count: "exact" });
      
      // Busca simplificada (filtros específicos por tabela)
      if (searchTerm) {
        if (selectedTable === 'profiles') query = query.ilike('full_name', `%${searchTerm}%`);
        else if (selectedTable === 'bank_accounts') query = query.ilike('name', `%${searchTerm}%`);
        else if (selectedTable === 'transactions') query = query.ilike('description', `%${searchTerm}%`);
      }

      const { data, count, error } = await query
        .range(page * pageSize, (page + 1) * pageSize - 1)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return { data, count };
    }
  });

  const tableData = tableResponse?.data;
  const count = tableResponse?.count || 0;
  const columns = tableData && tableData.length > 0 ? Object.keys(tableData[0]) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Database className="w-8 h-8 text-primary" />
            Visualização de Dados
          </h1>
          <p className="text-muted-foreground">Exploração direta das tabelas do banco de dados (Apenas Leitura).</p>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Select value={selectedTable} onValueChange={(v) => { setSelectedTable(v); setPage(0); }}>
                <SelectTrigger className="w-[220px]">
                  <SelectValue placeholder="Selecionar Tabela" />
                </SelectTrigger>
                <SelectContent>
                  {TABLES.map(table => (
                    <SelectItem key={table} value={table}>{table}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Pesquisar..."
                  className="pl-8 w-[250px]"
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setPage(0); }}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Atualizar
              </Button>
              <Button variant="outline" size="sm">
                <Download className="w-4 h-4 mr-2" />
                Exportar CSV
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-x-auto min-h-[300px]">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map(col => (
                    <TableHead key={col} className="uppercase text-[10px] font-bold whitespace-nowrap bg-muted/50">
                      {col}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={columns.length || 1} className="text-center py-20">
                      <div className="flex flex-col items-center gap-2">
                        <RefreshCw className="w-6 h-6 animate-spin text-primary" />
                        <span>Carregando dados da tabela...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : tableData?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={columns.length || 1} className="text-center py-20 text-muted-foreground italic">
                      Nenhum dado encontrado nesta tabela.
                    </TableCell>
                  </TableRow>
                ) : (
                  tableData?.map((row, i) => (
                    <TableRow key={i}>
                      {columns.map(col => (
                        <TableCell key={col} className="text-xs truncate max-w-[200px] font-mono">
                          {typeof row[col] === 'object' ? JSON.stringify(row[col]) : String(row[col] ?? "-")}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between mt-4">
            <p className="text-xs text-muted-foreground">
              Total de registros: <strong>{count}</strong>
            </p>
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setPage(p => p - 1)} 
                disabled={page === 0}
              >
                <ChevronLeft className="w-4 h-4 mr-1" /> Anterior
              </Button>
              <Badge variant="secondary" className="px-3">Página {page + 1}</Badge>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setPage(p => p + 1)} 
                disabled={(page + 1) * pageSize >= count}
              >
                Próximo <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}