import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export type NotificationPriority = "low" | "medium" | "high";
export type NotificationCategory = "bills" | "credit_card" | "budget" | "behavior" | "income" | "system";

export type UserNotification = {
  id: string;
  user_id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  read: boolean;
  metadata: any;
  created_at: string;
  scheduled_at: string;
  status: 'pending' | 'sent' | 'paused' | 'cancelled';
};

export type NotificationSettings = {
  user_id: string;
  bills_enabled: boolean;
  bills_advance_days: number;
  credit_card_enabled: boolean;
  budget_enabled: boolean;
  behavior_enabled: boolean;
  income_enabled: boolean;
  push_enabled: boolean;
  email_enabled: boolean;
};

export const useNotifications = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: notifications, isLoading } = useQuery({
    queryKey: ["user-notifications", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_notifications")
        .select("*")
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data as UserNotification[];
    },
  });

  const { data: settings } = useQuery({
    queryKey: ["user-notification-settings", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_notification_settings")
        .select("*")
        .maybeSingle();
      
      if (error) throw error;
      return data as NotificationSettings;
    },
  });

  const markAsRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("user_notifications")
        .update({ read: true })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-notifications"] });
    },
  });

  const markAllAsRead = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("user_notifications")
        .update({ read: true })
        .eq("user_id", user?.id)
        .eq("read", false);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-notifications"] });
      toast.success("Todas as notificações marcadas como lidas");
    },
  });

  const updateSettings = useMutation({
    mutationFn: async (newSettings: Partial<NotificationSettings>) => {
      const { error } = await supabase
        .from("user_notification_settings")
        .update(newSettings)
        .eq("user_id", user?.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-notification-settings"] });
      toast.success("Configurações de notificação atualizadas");
    },
  });

  const updateNotification = useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & Partial<UserNotification>) => {
      const { error } = await supabase
        .from("user_notifications")
        .update(updates)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-notifications"] });
      toast.success("Notificação atualizada");
    },
  });

  const unreadCount = notifications?.filter(n => !n.read).length || 0;

  return {
    notifications,
    isLoading,
    settings,
    unreadCount,
    markAsRead,
    markAllAsRead,
    updateSettings,
    updateNotification
  };
};
