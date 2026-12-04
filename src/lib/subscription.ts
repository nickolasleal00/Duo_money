export type AccessInfo = {
  allowed: boolean;
  paid: boolean;
  planLabel: string;
  usageLabel: string;
  daysOnPlatform: number;
};

type Sub = {
  created_at: string;
  plan_type?: string | null;
  subscription_status?: string | null;
  trial_ends_at?: string | null;
  current_period_end?: string | null;
  access_override?: string | null;
};

const DAY = 86400000;

export function getAccessInfo(p: Sub, now: Date = new Date()): AccessInfo {
  const created = new Date(p.created_at);
  const daysOnPlatform = Math.max(0, Math.floor((now.getTime() - created.getTime()) / DAY));
  const plan = p.plan_type || "free_trial";
  const paid = plan === "monthly" || plan === "annual";
  const trialEnd = p.trial_ends_at ? new Date(p.trial_ends_at) : new Date(created.getTime() + 15 * DAY);
  const periodEnd = p.current_period_end ? new Date(p.current_period_end) : null;

  let allowed: boolean;
  if (p.access_override === "allowed") allowed = true;
  else if (p.access_override === "blocked" || p.subscription_status === "blocked") allowed = false;
  else if (plan === "courtesy") allowed = true;
  else if (paid) allowed = !!periodEnd && periodEnd >= now;
  else allowed = trialEnd >= now;

  const planLabel =
    plan === "monthly" ? "Mensal (R$ 9,90)" :
    plan === "annual" ? "Anual (R$ 99,90)" :
    plan === "courtesy" ? "Cortesia" : "Gratuito (teste)";

  let usageLabel: string;
  if (plan === "courtesy") usageLabel = "Sem vencimento";
  else if (paid) {
    usageLabel = periodEnd
      ? periodEnd >= now ? `Válido até ${periodEnd.toLocaleDateString("pt-BR")}` : `Venceu em ${periodEnd.toLocaleDateString("pt-BR")}`
      : "Sem pagamento registrado";
  } else {
    const left = Math.ceil((trialEnd.getTime() - now.getTime()) / DAY);
    usageLabel = left > 0 ? `Teste: restam ${left} dia(s)` : "Teste expirado";
  }

  return { allowed, paid, planLabel, usageLabel, daysOnPlatform };
}
