import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { LucideIcon, ArrowUpRight, ArrowDownRight } from "lucide-react";

interface MetricCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    positive: boolean;
  };
  colorClass: string;
  onClick?: () => void;
}

export const MetricCard = ({ title, value, icon: Icon, trend, colorClass, onClick }: MetricCardProps) => {
  return (
    <Card 
      onClick={onClick}
      className={cn(
        "p-4 sm:p-6 border-0 bg-card shadow-soft hover:shadow-lg transition-all duration-300 cursor-pointer group",
        onClick && "active:scale-[0.98]"
      )}
    >
      <div className="flex items-start justify-between mb-3 sm:mb-4">
        <div className={cn("p-2 sm:p-3 rounded-2xl group-hover:scale-110 transition-transform duration-300", colorClass)}>
          <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        {trend && (
          <div className={cn(
            "flex items-center gap-1 text-[10px] sm:text-xs font-bold px-2 py-0.5 sm:py-1 rounded-full",
            trend.positive ? "text-income bg-income/10" : "text-expense bg-expense/10"
          )}>
            {trend.positive ? <ArrowUpRight className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> : <ArrowDownRight className="w-2.5 h-2.5 sm:w-3 sm:h-3" />}
            {trend.value}
          </div>
        )}
      </div>
      
      <div>
        <p className="text-xs sm:text-sm font-medium text-muted-foreground">{title}</p>
        <h3 className="text-xl sm:text-2xl font-bold mt-0.5 sm:mt-1 tracking-tight truncate">{value}</h3>
      </div>
    </Card>
  );
};
