import { useQuery } from "@tanstack/react-query";
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  PieChart, 
  ArrowUpRight, 
  ArrowDownRight,
  Target
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";

export default function AdminFinancial() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ["admin-financial-stats"],
    queryFn: async () => {
      const { data: transactions } = await supabase
        .from("transactions")
        .select("amount, type, category_id, categories(name)");

      const totalIncome = transactions?.filter(t => t.type === 'income').reduce((acc, curr) => acc + Number(curr.amount), 0) || 0;
      const totalExpense = transactions?.filter(t => t.type === 'expense').reduce((acc, curr) => acc + Number(curr.amount), 0) || 0;
      
      const categoryMap: Record<string, number> = {};
      transactions?.forEach(t => {
        const catName = (t.categories as any)?.name || "Sem categoria";
        if (t.type === 'expense') {
          categoryMap[catName] = (categoryMap[catName] || 0) + Number(t.amount);
        }
      });

      const topCategories = Object.entries(categoryMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      return {
        totalIncome,
        totalExpense,
        balance: totalIncome - totalExpense,
        topCategories
      };
    }
  });

  if (isLoading) return <div>Carregando estatísticas financeiras...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <BarChart3 className="w-8 h-8 text-primary" />
          Monitoramento Financeiro Global
        </h1>
        <p className="text-muted-foreground">Visão geral do fluxo de caixa e categorias de todos os usuários.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-green-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-700">Total de Receitas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-700 flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(stats?.totalIncome || 0)}
            </div>
          </CardContent>
        </Card>
        
        <Card className="bg-red-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-red-700">Total de Despesas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-700 flex items-center gap-2">
              <TrendingDown className="w-5 h-5" />
              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(stats?.totalExpense || 0)}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-50 border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-700">Saldo Global</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-700">
              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(stats?.balance || 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" />
              Categorias Mais Usadas (Despesas)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-right">Volume Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats?.topCategories.map(([name, amount], i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{name}</TableCell>
                    <TableCell className="text-right font-mono">
                      {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieChart className="w-5 h-5 text-primary" />
              Médias de Gasto
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center h-[200px] text-muted-foreground">
            <p>Análise comportamental em processamento...</p>
            <div className="mt-4 flex gap-4">
              <div className="flex flex-col items-center">
                <span className="text-xs">Média por Usuário</span>
                <span className="font-bold text-foreground">R$ 0,00</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-xs">Média por Conta</span>
                <span className="font-bold text-foreground">R$ 0,00</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
