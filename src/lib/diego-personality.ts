import { formatCurrency } from "./format";

export type DiegoMessageType = "alert" | "insight" | "suggestion" | "casal";
export type DiegoLevel = "info" | "warning" | "critical";

interface DiegoMessage {
  type: DiegoMessageType;
  level: DiegoLevel;
  title: string;
  body: string;
  action?: string;
}

export const getBudgetAlert = (categoryName: string, pct: number, spent: number, limit: number): DiegoMessage => {
  if (pct >= 100) {
    return {
      type: "alert",
      level: "critical",
      title: "Orçamento estourado",
      body: `Você já passou do limite de ${categoryName} este mês. Gastou ${formatCurrency(spent)} de um teto de ${formatCurrency(limit)}.`,
      action: "Dá pra ajustar isso agora."
    };
  }
  
  if (pct >= 85) {
    return {
      type: "alert",
      level: "warning",
      title: "Limite próximo",
      body: `Você já gastou ${pct.toFixed(0)}% do seu orçamento de ${categoryName}. Se continuar assim, vai ultrapassar o limite.`,
      action: "Melhor segurar os gastos aqui."
    };
  }

  return {
    type: "alert",
    level: "info",
    title: "Atenção ao orçamento",
    body: `Você está chegando no limite de ${categoryName}.`,
    action: "Fique de olho."
  };
};

export const getInsightMessage = (type: string, data: any): DiegoMessage | null => {
  switch (type) {
    case "high_delivery":
      return {
        type: "insight",
        level: "warning",
        title: "Gasto alto com delivery",
        body: `Seus gastos com delivery subiram ${data.percent}%. Vale revisar isso.`,
        action: "Pode reduzir para equilibrar."
      };
    case "credit_card_limit":
      return {
        type: "insight",
        level: "critical",
        title: "Cartão de crédito",
        body: `Sua fatura já compromete ${data.percent}% do limite. Cuidado com novas compras.`,
        action: "Tente concentrar gastos no débito."
      };
    case "negative_month":
      return {
        type: "alert",
        level: "critical",
        title: "Mês no negativo",
        body: "Se continuar assim, seu mês fecha no negativo.",
        action: "Hora de cortar o que não é essencial."
      };
    case "casal_imbalance":
      return {
        type: "casal",
        level: "info",
        title: "Desequilíbrio no casal",
        body: `Os gastos estão concentrados em ${data.personName}. Vale alinhar isso.`,
        action: "Conversem sobre o orçamento."
      };
    case "casal_pacing":
      return {
        type: "casal",
        level: "warning",
        title: "Ritmos diferentes",
        body: "Vocês estão gastando em ritmos diferentes. Talvez seja hora de revisar o planejamento juntos.",
        action: "Alinhamento hoje?"
      };
    case "casal_success":
      return {
        type: "casal",
        level: "info",
        title: "No caminho certo",
        body: "Boa! Vocês estão dentro do planejado esse mês.",
        action: "Continuem assim."
      };
    default:
      return null;
  }
};
