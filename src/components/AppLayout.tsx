import { Outlet } from "react-router-dom";
import { useState, useEffect } from "react";
import { Sidebar } from "./Sidebar";
import { DashboardHeader } from "./DashboardHeader";
import { TransactionDialog } from "./TransactionDialog";
import { useAuth } from "@/contexts/AuthContext";
import { updateOverdueTransactions } from "@/lib/transaction-utils";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Plus } from "lucide-react";

export const AppLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    const saved = localStorage.getItem("sidebarCollapsed");
    if (saved !== null) return saved === "true";
    return false;
  });
  const [isTransactionDialogOpen, setIsTransactionDialogOpen] = useState(false);
  const { profile } = useAuth();

  useEffect(() => {
    localStorage.setItem("sidebarCollapsed", String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  useEffect(() => {
    if (profile) {
      updateOverdueTransactions();
    }
  }, [profile]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#020617] flex overflow-hidden">
      {/* Sidebar */}
      <Sidebar 
        isOpen={isSidebarOpen} 
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        onClose={() => setIsSidebarOpen(false)} 
        onAddTransaction={() => setIsTransactionDialogOpen(true)}
      />

      {/* Main Content */}
      <div className={cn(
        "flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out h-screen overflow-hidden",
        isSidebarCollapsed ? "lg:ml-20" : "lg:ml-64"
      )}>
        <DashboardHeader onOpenSidebar={() => setIsSidebarOpen(true)} />
        
        <main className="flex-1 p-4 lg:p-8 overflow-y-auto no-scrollbar animate-fade-in w-full">
          <div className="max-w-[1600px] mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      {/* FAB for Mobile - Redesigned */}
      <Button
        onClick={() => setIsTransactionDialogOpen(true)}
        className="fixed bottom-8 right-6 w-14 h-14 rounded-2xl shadow-2xl lg:hidden z-40 p-0 flex items-center justify-center bg-primary text-primary-foreground hover:scale-110 active:scale-95 transition-all duration-200"
        size="icon"
      >
        <Plus className="w-8 h-8" />
      </Button>

      <TransactionDialog 
        open={isTransactionDialogOpen} 
        onOpenChange={setIsTransactionDialogOpen} 
      />
    </div>
  );
};
