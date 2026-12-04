import { useAuth } from "@/contexts/AuthContext";
import { useActiveScope } from "@/hooks/useActiveScope";
import { AccountOwner } from "@/lib/finance-isolation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function useOwnerLabels() {
  const { getPersonLabel } = useAuth();
  return { pessoa_a: getPersonLabel("pessoa_a"), pessoa_b: getPersonLabel("pessoa_b"), conjunta: "Conjunta", business: "Empresa" };
}

export function OwnerSelect({ value, onChange }: { value: AccountOwner; onChange: (value: AccountOwner) => void }) {
  const { profile } = useAuth();
  const { isBusiness } = useActiveScope();
  const labels = useOwnerLabels();
  const options: AccountOwner[] = isBusiness ? ["business"] : profile?.account_type === "casal" ? ["pessoa_a", "pessoa_b", "conjunta"] : ["pessoa_a"];
  return <div className="space-y-2"><Label>Titular</Label><Select value={isBusiness ? "business" : value} onValueChange={(v) => onChange(v as AccountOwner)}><SelectTrigger aria-label="Titular"><SelectValue /></SelectTrigger><SelectContent>{options.map((v) => <SelectItem key={v} value={v}>{labels[v]}</SelectItem>)}</SelectContent></Select></div>;
}

export function OwnerBadge({ owner }: { owner: AccountOwner }) {
  const labels = useOwnerLabels();
  const colors = { pessoa_a: "bg-income-soft text-income", pessoa_b: "bg-warning-soft text-warning", conjunta: "bg-accent text-accent-foreground", business: "bg-primary/10 text-primary" };
  return <Badge variant="secondary" className={colors[owner]}>{labels[owner]}</Badge>;
}

export function OwnerFilters({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { profile } = useAuth();
  const { isBusiness } = useActiveScope();
  const labels = useOwnerLabels();
  if (isBusiness || profile?.account_type !== "casal") return null;
  return <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por titular">{(["all", "pessoa_a", "pessoa_b", "conjunta"] as const).map((owner) => <Button key={owner} size="sm" variant={owner === value ? "default" : "outline"} aria-pressed={owner === value} onClick={() => onChange(owner)}>{owner === "all" ? "Todas" : labels[owner]}</Button>)}</div>;
}