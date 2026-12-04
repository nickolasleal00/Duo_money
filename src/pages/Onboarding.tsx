import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Landmark,
  Loader2,
  PartyPopper,
  ReceiptText,
  TrendingUp,
  User,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type AccountType = "individual" | "casal" | "empresa";
type TransactionKind = "receita" | "despesa";

const STEPS = ["Boas-vindas", "Seu perfil", "Primeira conta", "Receita", "Despesa", "Tudo pronto"];

const accountSchema = z.object({
  name: z.string().trim().min(2, "Informe um nome com pelo menos 2 caracteres.").max(80, "Use até 80 caracteres."),
  balance: z.coerce.number().finite("Informe um saldo válido.").min(-999999999, "Saldo inválido.").max(999999999, "Saldo inválido."),
});

const transactionSchema = z.object({
  description: z.string().trim().min(2, "Informe uma descrição com pelo menos 2 caracteres.").max(120, "Use até 120 caracteres."),
  amount: z.coerce.number().finite("Informe um valor válido.").positive("O valor deve ser maior que zero.").max(999999999, "Valor inválido."),
});

const Onboarding = () => {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(() => Math.min(profile?.onboarding_step ?? 0, STEPS.length - 1));
  const [loading, setLoading] = useState(false);
  const [accountType, setAccountType] = useState<AccountType>(() => {
    const savedType = profile?.account_type as string | undefined;
    return savedType === "casal" || savedType === "empresa" ? savedType : "individual";
  });
  const [accountName, setAccountName] = useState("");
  const [initialBalance, setInitialBalance] = useState("0");
  const [accountId, setAccountId] = useState<string | null>(null);
  const [incomeTitle, setIncomeTitle] = useState("");
  const [incomeAmount, setIncomeAmount] = useState("");
  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [completed, setCompleted] = useState({ account: false, income: false, expense: false });

  const displayName = useMemo(() => {
    const name = profile?.full_name || user?.user_metadata?.full_name;
    return typeof name === "string" && name.trim() ? name.trim().split(" ")[0] : "você";
  }, [profile, user]);

  const progress = Math.round((step / (STEPS.length - 1)) * 100);

  useEffect(() => {
    if (profile?.onboarding_completed) navigate("/dashboard", { replace: true });
  }, [navigate, profile?.onboarding_completed]);

  useEffect(() => {
    if (profile?.onboarding_step !== undefined) {
      setStep(Math.min(profile.onboarding_step, STEPS.length - 1));
    }
  }, [profile?.onboarding_step]);

  const saveStep = async (nextStep: number) => {
    if (!profile?.id) throw new Error("Não foi possível identificar seu perfil. Entre novamente.");
    const { error } = await supabase
      .from("profiles")
      .update({ onboarding_step: nextStep, account_type: accountType })
      .eq("id", profile.id);
    if (error) throw error;
    setStep(nextStep);
  };

  const goToStep = async (nextStep: number) => {
    if (loading || nextStep < 0 || nextStep >= STEPS.length) return;
    setLoading(true);
    try {
      await saveStep(nextStep);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar seu progresso.");
    } finally {
      setLoading(false);
    }
  };

  const findAccountId = async () => {
    if (accountId) return accountId;
    const { data, error } = await supabase
      .from("bank_accounts")
      .select("id")
      .eq("user_id", profile?.id ?? "")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Crie uma conta antes de adicionar lançamentos.");
    setAccountId(data.id);
    return data.id;
  };

  const createAccount = async () => {
    if (loading) return;
    const validation = accountSchema.safeParse({ name: accountName, balance: initialBalance.replace(",", ".") });
    if (!validation.success) return toast.error(validation.error.errors[0].message);
    if (!profile?.id || !profile.household_id) return toast.error("Seu perfil ainda está sendo preparado. Aguarde um instante e tente novamente.");

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("bank_accounts")
        .insert({
          name: validation.data.name,
          kind: "bank",
          initial_balance: validation.data.balance,
          current_balance: validation.data.balance,
          user_id: profile.id,
          household_id: profile.household_id,
        })
        .select("id")
        .single();
      if (error) throw error;
      setAccountId(data.id);
      setCompleted((current) => ({ ...current, account: true }));
      await saveStep(3);
      toast.success("Sua primeira conta foi criada.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível criar a conta.");
    } finally {
      setLoading(false);
    }
  };

  const addTransaction = async (kind: TransactionKind) => {
    if (loading) return;
    const description = kind === "receita" ? incomeTitle : expenseTitle;
    const rawAmount = kind === "receita" ? incomeAmount : expenseAmount;
    const validation = transactionSchema.safeParse({ description, amount: rawAmount.replace(",", ".") });
    if (!validation.success) return toast.error(validation.error.errors[0].message);
    if (!profile?.id || !profile.household_id) return toast.error("Seu perfil ainda está sendo preparado. Aguarde um instante e tente novamente.");

    setLoading(true);
    try {
      const bankAccountId = await findAccountId();
      const { error } = await supabase.from("transactions").insert({
        amount: validation.data.amount,
        type: kind === "receita" ? "income" : "expense",
        date: new Date().toISOString().slice(0, 10),
        description: validation.data.description,
        bank_account_id: bankAccountId,
        user_id: profile.id,
        household_id: profile.household_id,
        status: "pago",
        payment_method: "pix",
        owner_type: accountType === "casal" ? "casal" : "pessoa_a",
      });
      if (error) throw error;
      setCompleted((current) => ({ ...current, [kind === "receita" ? "income" : "expense"]: true }));
      await saveStep(kind === "receita" ? 4 : 5);
      toast.success(kind === "receita" ? "Receita registrada." : "Despesa registrada.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar o lançamento.");
    } finally {
      setLoading(false);
    }
  };

  const finish = async () => {
    if (loading || !profile?.id) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ onboarding_step: STEPS.length - 1, onboarding_completed: true, account_type: accountType })
        .eq("id", profile.id);
      if (error) throw error;
      await refreshProfile();
      toast.success("Tudo pronto. Bem-vindo ao Da Grana!");
      navigate(accountType === "empresa" ? "/empresas" : "/dashboard", { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível concluir o primeiro acesso.");
    } finally {
      setLoading(false);
    }
  };

  const skipTransaction = (nextStep: number) => void goToStep(nextStep);

  const stepContent = [
    <div className="space-y-7" key="welcome">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-fab">
        <Wallet className="h-8 w-8" />
      </div>
      <div className="space-y-3">
        <p className="text-sm font-semibold text-primary">Olá, {displayName}</p>
        <h1 className="text-3xl font-bold leading-tight text-foreground sm:text-4xl">Sua vida financeira começa organizada.</h1>
        <p className="max-w-lg text-base leading-relaxed text-muted-foreground">Em poucos passos, vamos preparar o Da Grana para mostrar seu saldo e seus primeiros movimentos.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          [Landmark, "Uma conta"],
          [TrendingUp, "Uma receita"],
          [ReceiptText, "Uma despesa"],
        ].map(([Icon, label]) => {
          const StepIcon = Icon as typeof Landmark;
          return <div key={label as string} className="flex items-center gap-3 rounded-md border bg-muted/50 p-3 text-sm font-medium"><StepIcon className="text-primary" />{label as string}</div>;
        })}
      </div>
      <Button size="lg" className="w-full sm:w-auto" onClick={() => void goToStep(1)} disabled={loading}>Começar <ArrowRight /></Button>
    </div>,
    <div className="space-y-6" key="profile">
      <div><p className="text-sm font-semibold text-primary">Seu perfil</p><h2 className="mt-2 text-2xl font-bold">Como você vai usar o Da Grana?</h2><p className="mt-2 text-muted-foreground">Isso organiza a visão dos seus lançamentos. Você poderá mudar depois.</p></div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { value: "individual" as const, icon: User, title: "Individual", detail: "Só minhas finanças" },
          { value: "casal" as const, icon: Users, title: "Em casal", detail: "Uma visão compartilhada" },
          { value: "empresa" as const, icon: Building2, title: "Empresa", detail: "Pessoal e negócio" },
        ].map(({ value, icon: Icon, title, detail }) => (
          <Button key={value} type="button" variant="outline" className={cn("h-auto min-h-28 flex-col items-start whitespace-normal p-4 text-left", accountType === value && "border-primary bg-primary/5 ring-2 ring-primary/20")} onClick={() => setAccountType(value)} aria-pressed={accountType === value}>
            <span className="flex w-full items-center justify-between"><Icon className="text-primary" />{accountType === value && <CheckCircle2 className="text-primary" />}</span>
            <span className="mt-2 font-semibold text-foreground">{title}</span><span className="text-xs font-normal text-muted-foreground">{detail}</span>
          </Button>
        ))}
      </div>
      <Button size="lg" className="w-full sm:w-auto" onClick={() => void goToStep(2)} disabled={loading}>Continuar <ArrowRight /></Button>
    </div>,
    <div className="space-y-6" key="account">
      <div><p className="text-sm font-semibold text-primary">Sua base</p><h2 className="mt-2 text-2xl font-bold">Adicione sua primeira conta</h2><p className="mt-2 text-muted-foreground">Pode ser o banco que você mais usa, uma carteira ou dinheiro em espécie.</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="account-name">Nome da conta</Label><Input id="account-name" maxLength={80} autoComplete="off" placeholder="Ex.: Conta principal" value={accountName} onChange={(event) => setAccountName(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="initial-balance">Saldo atual (opcional)</Label><Input id="initial-balance" inputMode="decimal" placeholder="0,00" value={initialBalance} onChange={(event) => setInitialBalance(event.target.value)} /></div>
      </div>
      <p className="text-xs text-muted-foreground">O saldo informado será o ponto de partida da conta.</p>
      <Button size="lg" className="w-full sm:w-auto" onClick={() => void createAccount()} disabled={loading}>{loading && <Loader2 className="animate-spin" />}Criar conta <ArrowRight /></Button>
    </div>,
    <div className="space-y-6" key="income">
      <div><p className="text-sm font-semibold text-income">Primeiro movimento</p><h2 className="mt-2 text-2xl font-bold">Registre uma receita</h2><p className="mt-2 text-muted-foreground">Use seu salário, uma venda ou qualquer entrada recente.</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="income-description">Descrição</Label><Input id="income-description" maxLength={120} placeholder="Ex.: Salário" value={incomeTitle} onChange={(event) => setIncomeTitle(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="income-value">Valor</Label><Input id="income-value" inputMode="decimal" placeholder="0,00" value={incomeAmount} onChange={(event) => setIncomeAmount(event.target.value)} /></div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row"><Button size="lg" onClick={() => void addTransaction("receita")} disabled={loading}>{loading && <Loader2 className="animate-spin" />}Salvar receita <ArrowRight /></Button><Button size="lg" variant="ghost" onClick={() => skipTransaction(4)} disabled={loading}>Fazer isso depois</Button></div>
    </div>,
    <div className="space-y-6" key="expense">
      <div><p className="text-sm font-semibold text-expense">Seu controle</p><h2 className="mt-2 text-2xl font-bold">Agora, uma despesa</h2><p className="mt-2 text-muted-foreground">Inclua uma compra ou conta recente para começar a enxergar seu resultado.</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="expense-description">Descrição</Label><Input id="expense-description" maxLength={120} placeholder="Ex.: Supermercado" value={expenseTitle} onChange={(event) => setExpenseTitle(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="expense-value">Valor</Label><Input id="expense-value" inputMode="decimal" placeholder="0,00" value={expenseAmount} onChange={(event) => setExpenseAmount(event.target.value)} /></div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row"><Button size="lg" onClick={() => void addTransaction("despesa")} disabled={loading}>{loading && <Loader2 className="animate-spin" />}Salvar despesa <ArrowRight /></Button><Button size="lg" variant="ghost" onClick={() => skipTransaction(5)} disabled={loading}>Fazer isso depois</Button></div>
    </div>,
    <div className="space-y-7" key="done">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-income-soft text-income"><PartyPopper className="h-8 w-8" /></div>
      <div><p className="text-sm font-semibold text-primary">Configuração concluída</p><h2 className="mt-2 text-3xl font-bold">Tudo pronto, {displayName}.</h2><p className="mt-2 text-muted-foreground">Seu espaço está preparado. A partir de agora, cada registro deixa sua visão financeira mais clara.</p></div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Conta", completed.account || step >= 3],
          ["Receita", completed.income],
          ["Despesa", completed.expense],
        ].map(([label, done]) => <div key={label as string} className="flex items-center gap-2 rounded-md border p-3 text-sm"><span className={cn("flex h-6 w-6 items-center justify-center rounded-full", done ? "bg-income-soft text-income" : "bg-muted text-muted-foreground")}>{done ? <Check /> : "—"}</span><span>{label as string}</span></div>)}
      </div>
      {accountType === "empresa" && <div className="rounded-md border border-primary/20 bg-primary/5 p-4 text-sm text-foreground">No próximo passo, você poderá cadastrar os dados da sua empresa e separar os movimentos pessoais dos empresariais.</div>}
      <Button size="lg" className="w-full sm:w-auto" onClick={() => void finish()} disabled={loading}>{loading && <Loader2 className="animate-spin" />}{accountType === "empresa" ? "Cadastrar minha empresa" : "Entrar no Da Grana"} <ArrowRight /></Button>
    </div>,
  ];

  return (
    <main className="min-h-screen bg-background px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-5xl flex-col">
        <header className="flex items-center justify-between border-b pb-5">
          <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground"><Wallet /></div><div><p className="font-bold">Da Grana</p><p className="text-xs text-muted-foreground">Primeiros passos</p></div></div>
          <span className="text-sm font-medium text-muted-foreground">{step + 1} de {STEPS.length}</span>
        </header>

        <div className="py-6">
          <div className="mb-2 flex items-center justify-between text-xs font-medium text-muted-foreground"><span>{STEPS[step]}</span><span>{progress}%</span></div>
          <Progress value={progress} className="h-1.5" aria-label={`Progresso: ${progress}%`} />
        </div>

        <div className="grid flex-1 items-center gap-8 pb-8 lg:grid-cols-[220px_1fr]">
          <nav className="hidden lg:block" aria-label="Etapas do primeiro acesso">
            <ol className="space-y-1">
              {STEPS.map((label, index) => <li key={label} className={cn("flex items-center gap-3 rounded-md px-3 py-2.5 text-sm", index === step ? "bg-primary/10 font-semibold text-primary" : index < step ? "text-foreground" : "text-muted-foreground")}><span className={cn("flex h-6 w-6 items-center justify-center rounded-full border text-xs", index <= step && "border-primary bg-primary text-primary-foreground")}>{index < step ? <Check className="h-3.5 w-3.5" /> : index + 1}</span>{label}</li>)}
            </ol>
          </nav>

          <Card className="w-full border shadow-soft">
            <CardContent className="min-h-[430px] p-6 sm:p-10">
              <AnimatePresence mode="wait">
                <motion.section key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }} className="mx-auto max-w-2xl">
                  {stepContent[step]}
                </motion.section>
              </AnimatePresence>
            </CardContent>
          </Card>
        </div>

        <footer className="flex min-h-10 items-center justify-between border-t pt-4">
          {step > 0 && step < STEPS.length - 1 ? <Button variant="ghost" onClick={() => void goToStep(step - 1)} disabled={loading}><ArrowLeft /> Voltar</Button> : <span />}
          <p className="text-xs text-muted-foreground">Seu progresso é salvo automaticamente.</p>
        </footer>
      </div>
    </main>
  );
};

export default Onboarding;