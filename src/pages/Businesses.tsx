import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useBusinesses, useActiveScope, type Business } from "@/hooks/useActiveScope";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Building2, Plus, CheckCircle2 } from "lucide-react";

const Businesses = () => {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const { data: businesses = [], isLoading } = useBusinesses();
  const { scope, setScope } = useActiveScope();

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [tradeName, setTradeName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [segment, setSegment] = useState("");
  const [color, setColor] = useState("#0ea5e9");

  const reset = () => {
    setName(""); setTradeName(""); setCnpj(""); setSegment(""); setColor("#0ea5e9");
  };

  const handleCreate = async () => {
    if (!name.trim()) return toast.error("Informe o nome da empresa");
    
    if (!profile?.household_id) {
      toast.info("Aguardando sincronização de perfil...");
      await useAuth().refreshProfile();
      if (!profile?.household_id) {
        return toast.error("Não foi possível localizar seu grupo familiar. Tente recarregar.");
      }
    }

    setSaving(true);
    try {
      const { error } = await supabase.from("businesses" as any).insert({
        name: name.trim(),
        trade_name: tradeName.trim() || null,
        cnpj: cnpj.trim() || null,
        segment: segment.trim() || null,
        color,
        household_id: profile.household_id,
        created_by: profile.id,
      });
      if (error) throw error;
      toast.success("Empresa PJ criada com sucesso!");
      reset();
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["businesses"] });
    } catch (e: any) {
      console.error("Erro ao criar empresa:", e);
      toast.error(e.message || "Falha ao criar empresa");
    } finally {
      setSaving(false);
    }
  };

  const isActiveBusiness = (b: Business) =>
    scope.kind === "business" && scope.businessId === b.id;

  return (
    <div className="container mx-auto p-4 sm:p-6 max-w-5xl space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Building2 className="w-6 h-6 text-primary" /> Empresas
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gerencie suas pessoas jurídicas e alterne o escopo financeiro.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="w-4 h-4" /> Nova Empresa</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nova Empresa</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nome / Razão Social *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Da Grana LTDA" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Nome Fantasia</Label>
                  <Input value={tradeName} onChange={(e) => setTradeName(e.target.value)} placeholder="Da Grana" />
                </div>
                <div className="space-y-2">
                  <Label>CNPJ</Label>
                  <Input value={cnpj} onChange={(e) => setCnpj(e.target.value)} placeholder="00.000.000/0001-00" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Segmento</Label>
                  <Input value={segment} onChange={(e) => setSegment(e.target.value)} placeholder="Tecnologia, Comércio…" />
                </div>
                <div className="space-y-2">
                  <Label>Cor</Label>
                  <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 p-1" />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button onClick={handleCreate} disabled={saving}>{saving ? "Criando…" : "Criar Empresa"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : businesses.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Building2 className="w-10 h-10 mx-auto text-muted-foreground/40" />
            <h3 className="font-bold">Nenhuma empresa cadastrada</h3>
            <p className="text-sm text-muted-foreground">Crie sua primeira PJ para separar finanças pessoais e empresariais.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {businesses.map((b) => (
            <Card key={b.id} className="border-2" style={{ borderColor: isActiveBusiness(b) ? b.color || undefined : undefined }}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold" style={{ background: b.color || "#0ea5e9" }}>
                      {b.name.charAt(0)}
                    </div>
                    <div>
                      <CardTitle className="text-base leading-tight">{b.trade_name || b.name}</CardTitle>
                      {b.cnpj && <p className="text-xs text-muted-foreground mt-0.5">{b.cnpj}</p>}
                    </div>
                  </div>
                  {isActiveBusiness(b) && <Badge variant="default" className="gap-1"><CheckCircle2 className="w-3 h-3" /> Ativa</Badge>}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {b.segment && <p className="text-xs text-muted-foreground">{b.segment}</p>}
                <Button
                  variant={isActiveBusiness(b) ? "secondary" : "default"}
                  size="sm"
                  className="w-full"
                  onClick={() => setScope({ kind: "business", businessId: b.id })}
                >
                  {isActiveBusiness(b) ? "Selecionada" : "Usar esta empresa"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default Businesses;
