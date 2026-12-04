import { supabase } from "@/integrations/supabase/client";

/**
 * Update overdue transactions status
 * This function updates all 'pendente' transactions whose date is in the past to 'atrasado'.
 */
export const updateOverdueTransactions = async () => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const { error } = await supabase
      .from("transactions")
      .update({ status: "atrasado" })
      .eq("status", "pendente")
      .lt("date", today);
    
    if (error) {
      console.error("Error updating overdue transactions:", error);
    }
  } catch (error) {
    console.error("Failed to run updateOverdueTransactions:", error);
  }
};
