import { useState } from "react";
import { 
  Settings, 
  Save, 
  RefreshCcw, 
  ShieldCheck, 
  Layout, 
  Database,
  Type
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

export default function AdminSettings() {
  const [loading, setLoading] = useState(false);

  const handleSave = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      toast.success("Configurações salvas com sucesso!");
    }, 1000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <Settings className="w-8 h-8 text-primary" />
          Configurações do Sistema
        </h1>
        <p className="text-muted-foreground">Gerencie as regras globais e textos da plataforma.</p>
      </div>

      <Tabs defaultValue="general" className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-8">
          <TabsTrigger value="general" className="gap-2">
            <Layout className="w-4 h-4" /> Geral
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-2">
            <ShieldCheck className="w-4 h-4" /> Segurança
          </TabsTrigger>
          <TabsTrigger value="categories" className="gap-2">
            <Database className="w-4 h-4" /> Categorias
          </TabsTrigger>
          <TabsTrigger value="microcopy" className="gap-2">
            <Type className="w-4 h-4" /> Textos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Limites Padrão</CardTitle>
              <CardDescription>Defina os limites automáticos para novas contas.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Máximo de Contas por Usuário</label>
                  <Input type="number" defaultValue={5} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Máximo de Cartões</label>
                  <Input type="number" defaultValue={3} />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <label className="text-sm font-medium">Permitir novos cadastros</label>
                  <p className="text-xs text-muted-foreground">Habilita ou desabilita o formulário de signup.</p>
                </div>
                <Switch defaultChecked />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Regras de Acesso</CardTitle>
              <CardDescription>Configurações de segurança e auditoria.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <label className="text-sm font-medium">Log de Auditoria Detalhado</label>
                  <p className="text-xs text-muted-foreground">Registra cada leitura de dado por administradores.</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <label className="text-sm font-medium">Autenticação de Dois Fatores (Obrigatório para Admin)</label>
                  <p className="text-xs text-muted-foreground">Exige 2FA para todos os usuários com papel admin.</p>
                </div>
                <Switch />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Categorias Padrão</CardTitle>
              <CardDescription>Categorias que aparecem para todos os novos usuários.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">Em breve: Editor visual de categorias globais.</p>
              <Button variant="outline" size="sm">
                <RefreshCcw className="w-4 h-4 mr-2" />
                Sincronizar Categorias
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="microcopy" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Personalização de Mensagens</CardTitle>
              <CardDescription>Altere textos principais do aplicativo sem mexer no código.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Mensagem de Boas-vindas</label>
                <Input defaultValue="Bem-vindo ao Da Grana!" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Texto do Rodapé</label>
                <Input defaultValue="© 2024 Da Grana - Educação Financeira" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end pt-4">
        <Button onClick={handleSave} disabled={loading} className="px-8">
          {loading ? "Salvando..." : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Salvar Alterações
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
