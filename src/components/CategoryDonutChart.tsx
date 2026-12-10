import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";

interface CategoryData {
  name: string;
  value: number;
  color: string;
}

interface CategoryDonutChartProps {
  title: string;
  data: CategoryData[];
  total: number;
}

// Espaço útil dentro do furo do donut (diâmetro interno 136px, com margem).
const CENTER_LABEL_MAX_WIDTH = 112;
const CENTER_LABEL_MAX_FONT = 20;
const CENTER_LABEL_MIN_FONT = 11;

// Reduz a fonte conforme o valor cresce, para nunca encostar no anel.
// Em fonte bold, cada caractere ocupa ~0,6em.
const centerLabelFontSize = (text: string) =>
  Math.max(
    CENTER_LABEL_MIN_FONT,
    Math.min(CENTER_LABEL_MAX_FONT, CENTER_LABEL_MAX_WIDTH / (text.length * 0.6)),
  );

export const CategoryDonutChart = ({ title, data, total }: CategoryDonutChartProps) => {
  const totalLabel = formatCurrency(total);

  return (
    <Card className="p-6 border-0 bg-card shadow-soft h-full">
      <h3 className="text-lg font-bold mb-6">{title}</h3>
      
      {data.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
          Sem dados para exibir
        </div>
      ) : (
        <div className="flex flex-col md:flex-row items-center gap-8">
          <div className="relative w-52 h-52 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={68}
                  outerRadius={90}
                  paddingAngle={5}
                  dataKey="value"
                  animationBegin={0}
                  animationDuration={1500}
                >
                  {data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(value: number) => formatCurrency(value)}
                  contentStyle={{ 
                    backgroundColor: "hsl(var(--card))", 
                    borderColor: "hsl(var(--border))",
                    borderRadius: "12px",
                    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.3)"
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Total</span>
              <span
                className="font-bold leading-tight whitespace-nowrap tabular-nums"
                style={{ fontSize: `${centerLabelFontSize(totalLabel)}px` }}
                title={totalLabel}
              >
                {totalLabel}
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-3">
            {data.slice(0, 5).map((item, index) => (
              <div key={index} className="flex items-center justify-between group">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                    {item.name}
                  </span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-sm font-bold">{formatCurrency(item.value)}</span>
                  <span className="text-[10px] text-muted-foreground font-medium">
                    {((item.value / total) * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
};
