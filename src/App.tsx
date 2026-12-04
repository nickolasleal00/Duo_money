import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AdminRoute } from "@/components/AdminRoute";
import { AppLayout } from "@/components/AppLayout";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import Index from "./pages/Index";
import Transactions from "./pages/Transactions";
import Calendar from "./pages/Calendar";
import Planning from "./pages/Planning";
import Accounts from "./pages/Accounts";
import Profile from "./pages/Profile";
import Reports from "./pages/Reports";
import Auth from "./pages/Auth";
import Recurrences from "./pages/Recurrences";
import Notifications from "./pages/Notifications";
import NotFound from "./pages/NotFound";
import Cards from "./pages/Cards";
import Settings from "./pages/Settings";
import Onboarding from "./pages/Onboarding";
import InvoiceHistory from "./pages/InvoiceHistory";
import Businesses from "./pages/Businesses";
import Import from "./pages/Import";

// Admin Pages
import AdminDashboard from "./pages/admin/Dashboard";
import AdminUsers from "./pages/admin/Users";
import AdminAccounts from "./pages/admin/Accounts";
import AdminFinancial from "./pages/admin/Financial";
import AdminLogs from "./pages/admin/Logs";
import AdminNotifications from "./pages/admin/Notifications";
import AdminSettings from "./pages/admin/Settings";
import AdminDatabase from "./pages/admin/Database";
import AdminLogin from "./pages/admin/Login";
import AuthDebug from "./pages/AuthDebug";
import AuthCallback from "./pages/AuthCallback";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ErrorBoundary>
      <ThemeProvider defaultTheme="system" enableSystem attribute="class">
        <TooltipProvider>
        <Sonner position="top-center" />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              {/* Auth Routes */}
              <Route path="/auth" element={<Auth />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/auth/debug" element={<AuthDebug />} />
              <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
              <Route path="/login" element={<Navigate to="/auth" replace />} />

              {/* User Protected Routes */}
              <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<Index />} />
                <Route path="/transacoes" element={<Transactions />} />
                <Route path="/calendario" element={<Calendar />} />
                <Route path="/contas" element={<Accounts />} />
                <Route path="/planejamento" element={<Planning />} />
                <Route path="/relatorios" element={<Reports />} />
                <Route path="/cartoes" element={<Cards />} />
                <Route path="/cartoes/historico" element={<InvoiceHistory />} />
                <Route path="/perfil" element={<Profile />} />
                <Route path="/recorrencias" element={<Recurrences />} />
                <Route path="/notificacoes" element={<Notifications />} />
                <Route path="/configuracoes" element={<Settings />} />
                <Route path="/empresas" element={<Businesses />} />
                <Route path="/importar" element={<Import />} />
              </Route>

              {/* Admin Protected Routes */}
              <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
                <Route index element={<AdminDashboard />} />
                <Route path="usuarios" element={<AdminUsers />} />
                <Route path="contas" element={<AdminAccounts />} />
                <Route path="financeiro" element={<AdminFinancial />} />
                <Route path="dados" element={<AdminDatabase />} />
                <Route path="logs" element={<AdminLogs />} />
                <Route path="notificacoes" element={<AdminNotifications />} />
                <Route path="configuracoes" element={<AdminSettings />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
    </ErrorBoundary>
  </QueryClientProvider>
);

export default App;
