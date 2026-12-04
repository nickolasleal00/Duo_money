import { supabase } from "@/integrations/supabase/client";

/**
 * Registra uma ação administrativa no log de auditoria.
 */
export const logAdminAction = async (
  action: string, 
  targetTable?: string, 
  targetId?: string, 
  details?: any
) => {
  try {
    const { error } = await supabase.rpc('log_admin_action' as any, {
      p_action: action,
      p_target_type: targetTable, // A função no banco usa p_target_type mas a coluna é target_table
      p_target_id: targetId,
      p_details: details || {}
    });

    if (error) {
      console.warn("RPC log_admin_action falhou, tentando inserção direta", error);
      // @ts-ignore - Supabase types might be outdated
      await supabase.from('admin_audit_logs').insert({
        action,
        target_table: targetTable,
        target_id: targetId,
        details: details || {}
      });
    }
  } catch (err) {
    console.error("Erro ao registrar log administrativo:", err);
  }
};
