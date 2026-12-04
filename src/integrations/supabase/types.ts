export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string | null
          details: Json | null
          id: string
          target_id: string | null
          target_table: string | null
        }
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          target_id?: string | null
          target_table?: string | null
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          target_id?: string | null
          target_table?: string | null
        }
        Relationships: []
      }
      alerts: {
        Row: {
          created_at: string
          id: string
          level: Database["public"]["Enums"]["alert_level"]
          message: string
          read: boolean
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          level?: Database["public"]["Enums"]["alert_level"]
          message: string
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: Database["public"]["Enums"]["alert_level"]
          message?: string
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      bank_accounts: {
        Row: {
          business_id: string | null
          color: string | null
          created_at: string
          current_balance: number | null
          holder_user_id: string | null
          household_id: string | null
          id: string
          initial_balance: number
          is_suspended: boolean | null
          kind: Database["public"]["Enums"]["account_kind"]
          name: string
          owner_type: string
          user_id: string
        }
        Insert: {
          business_id?: string | null
          color?: string | null
          created_at?: string
          current_balance?: number | null
          holder_user_id?: string | null
          household_id?: string | null
          id?: string
          initial_balance?: number
          is_suspended?: boolean | null
          kind?: Database["public"]["Enums"]["account_kind"]
          name: string
          owner_type?: string
          user_id: string
        }
        Update: {
          business_id?: string | null
          color?: string | null
          created_at?: string
          current_balance?: number | null
          holder_user_id?: string | null
          household_id?: string | null
          id?: string
          initial_balance?: number
          is_suspended?: boolean | null
          kind?: Database["public"]["Enums"]["account_kind"]
          name?: string
          owner_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_accounts_holder_user_id_fkey"
            columns: ["holder_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_accounts_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      budgets: {
        Row: {
          amount: number
          business_id: string | null
          category_id: string
          created_at: string
          household_id: string | null
          id: string
          month: number
          user_id: string
          year: number
        }
        Insert: {
          amount: number
          business_id?: string | null
          category_id: string
          created_at?: string
          household_id?: string | null
          id?: string
          month: number
          user_id: string
          year: number
        }
        Update: {
          amount?: number
          business_id?: string | null
          category_id?: string
          created_at?: string
          household_id?: string | null
          id?: string
          month?: number
          user_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "budgets_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      business_members: {
        Row: {
          business_id: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          role?: string
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          cnpj: string | null
          color: string | null
          created_at: string
          created_by: string
          household_id: string
          id: string
          is_active: boolean
          name: string
          partners: Json | null
          segment: string | null
          trade_name: string | null
          updated_at: string
        }
        Insert: {
          cnpj?: string | null
          color?: string | null
          created_at?: string
          created_by: string
          household_id: string
          id?: string
          is_active?: boolean
          name: string
          partners?: Json | null
          segment?: string | null
          trade_name?: string | null
          updated_at?: string
        }
        Update: {
          cnpj?: string | null
          color?: string | null
          created_at?: string
          created_by?: string
          household_id?: string
          id?: string
          is_active?: boolean
          name?: string
          partners?: Json | null
          segment?: string | null
          trade_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          business_id: string | null
          color: string
          created_at: string
          household_id: string | null
          icon: string
          id: string
          name: string
          type: Database["public"]["Enums"]["transaction_type"]
          user_id: string
        }
        Insert: {
          business_id?: string | null
          color?: string
          created_at?: string
          household_id?: string | null
          icon?: string
          id?: string
          name: string
          type?: Database["public"]["Enums"]["transaction_type"]
          user_id: string
        }
        Update: {
          business_id?: string | null
          color?: string
          created_at?: string
          household_id?: string | null
          icon?: string
          id?: string
          name?: string
          type?: Database["public"]["Enums"]["transaction_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categories_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_cards: {
        Row: {
          business_id: string | null
          closing_day: number
          color: string | null
          created_at: string
          due_day: number
          holder_user_id: string | null
          household_id: string | null
          id: string
          limit_amount: number
          name: string
          owner_type: string
          user_id: string
        }
        Insert: {
          business_id?: string | null
          closing_day?: number
          color?: string | null
          created_at?: string
          due_day?: number
          holder_user_id?: string | null
          household_id?: string | null
          id?: string
          limit_amount?: number
          name: string
          owner_type?: string
          user_id: string
        }
        Update: {
          business_id?: string | null
          closing_day?: number
          color?: string | null
          created_at?: string
          due_day?: number
          holder_user_id?: string | null
          household_id?: string | null
          id?: string
          limit_amount?: number
          name?: string
          owner_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_cards_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_cards_holder_user_id_fkey"
            columns: ["holder_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_cards_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      educator_connections: {
        Row: {
          created_at: string
          educator_id: string
          household_id: string
          id: string
          permission: string | null
        }
        Insert: {
          created_at?: string
          educator_id: string
          household_id: string
          id?: string
          permission?: string | null
        }
        Update: {
          created_at?: string
          educator_id?: string
          household_id?: string
          id?: string
          permission?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "educator_connections_educator_id_fkey"
            columns: ["educator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educator_connections_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      educators: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          user_id?: string
        }
        Relationships: []
      }
      email_logs: {
        Row: {
          content: string | null
          created_at: string
          email: string
          error: string | null
          id: string
          status: string
          type: string
        }
        Insert: {
          content?: string | null
          created_at?: string
          email: string
          error?: string | null
          id?: string
          status: string
          type: string
        }
        Update: {
          content?: string | null
          created_at?: string
          email?: string
          error?: string | null
          id?: string
          status?: string
          type?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      finance_profiles: {
        Row: {
          created_at: string
          household_id: string
          id: string
          name: string
          type: string
        }
        Insert: {
          created_at?: string
          household_id: string
          id?: string
          name: string
          type: string
        }
        Update: {
          created_at?: string
          household_id?: string
          id?: string
          name?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_profiles_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      global_notifications: {
        Row: {
          created_at: string | null
          created_by: string | null
          expires_at: string | null
          id: string
          is_active: boolean | null
          message: string
          target_role: string | null
          title: string
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          message: string
          target_role?: string | null
          title: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          message?: string
          target_role?: string | null
          title?: string
        }
        Relationships: []
      }
      global_settings: {
        Row: {
          description: string | null
          id: string
          updated_at: string | null
          updated_by: string | null
          value: Json
        }
        Insert: {
          description?: string | null
          id: string
          updated_at?: string | null
          updated_by?: string | null
          value: Json
        }
        Update: {
          description?: string | null
          id?: string
          updated_at?: string | null
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      households: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      invoice_uploads: {
        Row: {
          business_id: string | null
          closing_date: string | null
          created_at: string
          credit_card_id: string | null
          due_date: string | null
          error_message: string | null
          file_url: string | null
          household_id: string | null
          id: string
          items_count: number | null
          progress: number | null
          raw_data: Json | null
          status: string
          step_message: string | null
          total_amount: number | null
          user_id: string
        }
        Insert: {
          business_id?: string | null
          closing_date?: string | null
          created_at?: string
          credit_card_id?: string | null
          due_date?: string | null
          error_message?: string | null
          file_url?: string | null
          household_id?: string | null
          id?: string
          items_count?: number | null
          progress?: number | null
          raw_data?: Json | null
          status?: string
          step_message?: string | null
          total_amount?: number | null
          user_id: string
        }
        Update: {
          business_id?: string | null
          closing_date?: string | null
          created_at?: string
          credit_card_id?: string | null
          due_date?: string | null
          error_message?: string | null
          file_url?: string | null
          household_id?: string | null
          id?: string
          items_count?: number | null
          progress?: number | null
          raw_data?: Json | null
          status?: string
          step_message?: string | null
          total_amount?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_uploads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_uploads_credit_card_id_fkey"
            columns: ["credit_card_id"]
            isOneToOne: false
            referencedRelation: "credit_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          content: string
          created_at: string | null
          created_by: string | null
          id: string
          is_active: boolean | null
          target_role: string | null
          title: string
          type: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          target_role?: string | null
          title: string
          type?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          target_role?: string | null
          title?: string
          type?: string | null
        }
        Relationships: []
      }
      password_resets: {
        Row: {
          attempts: number | null
          code: string
          created_at: string | null
          email: string
          expires_at: string
          id: string
          used: boolean | null
        }
        Insert: {
          attempts?: number | null
          code: string
          created_at?: string | null
          email: string
          expires_at: string
          id?: string
          used?: boolean | null
        }
        Update: {
          attempts?: number | null
          code?: string
          created_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          used?: boolean | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          access_override: string
          account_type: string | null
          created_at: string
          current_period_end: string | null
          display_name: string | null
          email: string | null
          full_name: string | null
          household_id: string | null
          id: string
          last_login_at: string | null
          onboarding_completed: boolean | null
          onboarding_step: number | null
          person_a_name: string
          person_b_name: string
          plan_type: string
          role: string | null
          status: string | null
          subscription_status: string
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          access_override?: string
          account_type?: string | null
          created_at?: string
          current_period_end?: string | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          household_id?: string | null
          id: string
          last_login_at?: string | null
          onboarding_completed?: boolean | null
          onboarding_step?: number | null
          person_a_name?: string
          person_b_name?: string
          plan_type?: string
          role?: string | null
          status?: string | null
          subscription_status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          access_override?: string
          account_type?: string | null
          created_at?: string
          current_period_end?: string | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          household_id?: string | null
          id?: string
          last_login_at?: string | null
          onboarding_completed?: boolean | null
          onboarding_step?: number | null
          person_a_name?: string
          person_b_name?: string
          plan_type?: string
          role?: string | null
          status?: string | null
          subscription_status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_transactions: {
        Row: {
          active: boolean
          amount: number
          auto_confirm: boolean | null
          bank_account_id: string | null
          business_id: string | null
          category_id: string | null
          created_at: string
          credit_card_id: string | null
          description: string | null
          end_date: string | null
          frequency: Database["public"]["Enums"]["recurring_frequency"]
          household_id: string | null
          id: string
          last_generated_date: string | null
          owner_type: Database["public"]["Enums"]["owner_type_enum"]
          payment_method: Database["public"]["Enums"]["payment_method"]
          start_date: string
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          amount: number
          auto_confirm?: boolean | null
          bank_account_id?: string | null
          business_id?: string | null
          category_id?: string | null
          created_at?: string
          credit_card_id?: string | null
          description?: string | null
          end_date?: string | null
          frequency: Database["public"]["Enums"]["recurring_frequency"]
          household_id?: string | null
          id?: string
          last_generated_date?: string | null
          owner_type?: Database["public"]["Enums"]["owner_type_enum"]
          payment_method?: Database["public"]["Enums"]["payment_method"]
          start_date?: string
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          amount?: number
          auto_confirm?: boolean | null
          bank_account_id?: string | null
          business_id?: string | null
          category_id?: string | null
          created_at?: string
          credit_card_id?: string | null
          description?: string | null
          end_date?: string | null
          frequency?: Database["public"]["Enums"]["recurring_frequency"]
          household_id?: string | null
          id?: string
          last_generated_date?: string | null
          owner_type?: Database["public"]["Enums"]["owner_type_enum"]
          payment_method?: Database["public"]["Enums"]["payment_method"]
          start_date?: string
          type?: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_transactions_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_transactions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_transactions_credit_card_id_fkey"
            columns: ["credit_card_id"]
            isOneToOne: false
            referencedRelation: "credit_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      security_alerts: {
        Row: {
          created_at: string | null
          details: Json | null
          id: string
          ip_address: string | null
          is_resolved: boolean | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          target_user_id: string | null
          type: string
        }
        Insert: {
          created_at?: string | null
          details?: Json | null
          id?: string
          ip_address?: string | null
          is_resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          target_user_id?: string | null
          type: string
        }
        Update: {
          created_at?: string | null
          details?: Json | null
          id?: string
          ip_address?: string | null
          is_resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          target_user_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "security_alerts_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      streaks: {
        Row: {
          created_at: string | null
          current_streak: number | null
          id: string
          last_activity_date: string | null
          longest_streak: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          current_streak?: number | null
          id?: string
          last_activity_date?: string | null
          longest_streak?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          current_streak?: number | null
          id?: string
          last_activity_date?: string | null
          longest_streak?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      system_backups: {
        Row: {
          created_at: string | null
          id: string
          name: string
          size_mb: number | null
          status: string | null
          type: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          size_mb?: number | null
          status?: string | null
          type?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          size_mb?: number | null
          status?: string | null
          type?: string | null
        }
        Relationships: []
      }
      system_health: {
        Row: {
          details: Json | null
          id: string
          indicator_name: string
          last_checked_at: string | null
          status: string
          value: string | null
        }
        Insert: {
          details?: Json | null
          id?: string
          indicator_name: string
          last_checked_at?: string | null
          status?: string
          value?: string | null
        }
        Update: {
          details?: Json | null
          id?: string
          indicator_name?: string
          last_checked_at?: string | null
          status?: string
          value?: string | null
        }
        Relationships: []
      }
      system_logs: {
        Row: {
          action: string
          created_at: string | null
          details: Json | null
          entity_id: string | null
          entity_type: string | null
          id: string
          ip_address: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      tags: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      transaction_tags: {
        Row: {
          tag_id: string
          transaction_id: string
        }
        Insert: {
          tag_id: string
          transaction_id: string
        }
        Update: {
          tag_id?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transaction_tags_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          bank_account_id: string | null
          business_id: string | null
          category_id: string | null
          created_at: string
          credit_card_id: string | null
          date: string
          description: string | null
          household_id: string | null
          id: string
          installment_group: string | null
          installment_number: number
          installments: number
          invoice_id: string | null
          owner_type: Database["public"]["Enums"]["owner_type_enum"]
          paid_at: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          receipt_url: string | null
          recurring_id: string | null
          status: Database["public"]["Enums"]["transaction_status"] | null
          trip_id: string | null
          type: Database["public"]["Enums"]["transaction_type"]
          user_id: string
        }
        Insert: {
          amount: number
          bank_account_id?: string | null
          business_id?: string | null
          category_id?: string | null
          created_at?: string
          credit_card_id?: string | null
          date?: string
          description?: string | null
          household_id?: string | null
          id?: string
          installment_group?: string | null
          installment_number?: number
          installments?: number
          invoice_id?: string | null
          owner_type?: Database["public"]["Enums"]["owner_type_enum"]
          paid_at?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          receipt_url?: string | null
          recurring_id?: string | null
          status?: Database["public"]["Enums"]["transaction_status"] | null
          trip_id?: string | null
          type: Database["public"]["Enums"]["transaction_type"]
          user_id: string
        }
        Update: {
          amount?: number
          bank_account_id?: string | null
          business_id?: string | null
          category_id?: string | null
          created_at?: string
          credit_card_id?: string | null
          date?: string
          description?: string | null
          household_id?: string | null
          id?: string
          installment_group?: string | null
          installment_number?: number
          installments?: number
          invoice_id?: string | null
          owner_type?: Database["public"]["Enums"]["owner_type_enum"]
          paid_at?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          receipt_url?: string | null
          recurring_id?: string | null
          status?: Database["public"]["Enums"]["transaction_status"] | null
          trip_id?: string | null
          type?: Database["public"]["Enums"]["transaction_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_credit_card_id_fkey"
            columns: ["credit_card_id"]
            isOneToOne: false
            referencedRelation: "credit_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoice_uploads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "recurring_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trips: {
        Row: {
          active: boolean | null
          created_at: string
          description: string | null
          end_date: string | null
          id: string
          name: string
          start_date: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean | null
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          name: string
          start_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean | null
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          name?: string
          start_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_notification_settings: {
        Row: {
          behavior_enabled: boolean | null
          bills_advance_days: number | null
          bills_enabled: boolean | null
          budget_enabled: boolean | null
          created_at: string | null
          credit_card_enabled: boolean | null
          email_enabled: boolean | null
          income_enabled: boolean | null
          push_enabled: boolean | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          behavior_enabled?: boolean | null
          bills_advance_days?: number | null
          bills_enabled?: boolean | null
          budget_enabled?: boolean | null
          created_at?: string | null
          credit_card_enabled?: boolean | null
          email_enabled?: boolean | null
          income_enabled?: boolean | null
          push_enabled?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          behavior_enabled?: boolean | null
          bills_advance_days?: number | null
          bills_enabled?: boolean | null
          budget_enabled?: boolean | null
          created_at?: string | null
          credit_card_enabled?: boolean | null
          email_enabled?: boolean | null
          income_enabled?: boolean | null
          push_enabled?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_notifications: {
        Row: {
          category: Database["public"]["Enums"]["notification_category"]
          created_at: string | null
          id: string
          message: string
          metadata: Json | null
          priority: Database["public"]["Enums"]["notification_priority"] | null
          read: boolean | null
          scheduled_at: string | null
          status: string | null
          title: string
          user_id: string
        }
        Insert: {
          category: Database["public"]["Enums"]["notification_category"]
          created_at?: string | null
          id?: string
          message: string
          metadata?: Json | null
          priority?: Database["public"]["Enums"]["notification_priority"] | null
          read?: boolean | null
          scheduled_at?: string | null
          status?: string | null
          title: string
          user_id: string
        }
        Update: {
          category?: Database["public"]["Enums"]["notification_category"]
          created_at?: string | null
          id?: string
          message?: string
          metadata?: Json | null
          priority?: Database["public"]["Enums"]["notification_priority"] | null
          read?: boolean | null
          scheduled_at?: string | null
          status?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      user_reports: {
        Row: {
          business_id: string | null
          config: Json
          created_at: string | null
          description: string | null
          household_id: string | null
          id: string
          is_favorite: boolean | null
          name: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          business_id?: string | null
          config?: Json
          created_at?: string | null
          description?: string | null
          household_id?: string | null
          id?: string
          is_favorite?: boolean | null
          name: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          business_id?: string | null
          config?: Json
          created_at?: string | null
          description?: string | null
          household_id?: string | null
          id?: string
          is_favorite?: boolean | null
          name?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_reports_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_reports_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: string
          user_id: string
        }
        Insert: {
          id?: string
          role: string
          user_id: string
        }
        Update: {
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_get_system_stats: { Args: never; Returns: Json }
      check_transaction_overdue: { Args: never; Returns: undefined }
      cleanup_expired_password_resets: { Args: never; Returns: undefined }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: { Args: never; Returns: undefined }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      finance_scope_access: {
        Args: { p_business: string; p_household: string; p_user: string }
        Returns: boolean
      }
      get_card_spent_for_cycle: { Args: { p_card_id: string }; Returns: number }
      get_user_avg_spent: {
        Args: { p_months: number; p_user_id: string }
        Returns: number
      }
      get_user_monthly_spent: {
        Args: { p_month: number; p_user_id: string; p_year: number }
        Returns: number
      }
      has_business_access: { Args: { _business_id: string }; Returns: boolean }
      has_household_access: {
        Args: { _household_id: string }
        Returns: boolean
      }
      increment_reset_attempts: {
        Args: { p_email: string }
        Returns: undefined
      }
      is_admin: { Args: { user_id: string }; Returns: boolean }
      is_business_admin: { Args: { _business_id: string }; Returns: boolean }
      log_admin_action: {
        Args: {
          p_action: string
          p_details?: Json
          p_target_id?: string
          p_target_type?: string
        }
        Returns: undefined
      }
      log_failed_login: {
        Args: {
          p_details?: Json
          p_email?: string
          p_ip?: string
          p_user_id?: string
        }
        Returns: undefined
      }
      log_system_event: {
        Args: {
          p_action: string
          p_details?: Json
          p_entity_id?: string
          p_entity_type?: string
          p_user_id: string
        }
        Returns: undefined
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      promote_to_admin: { Args: { target_email: string }; Returns: undefined }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      seed_default_categories: {
        Args: { p_household: string; p_user: string }
        Returns: undefined
      }
    }
    Enums: {
      account_kind: "bank" | "wallet" | "shared" | "cash"
      alert_level: "info" | "warning" | "critical"
      notification_category:
        | "bills"
        | "credit_card"
        | "budget"
        | "behavior"
        | "income"
        | "system"
      notification_priority: "low" | "medium" | "high"
      owner_type_enum: "pessoa_a" | "pessoa_b" | "casal" | "business"
      payment_method: "cash" | "pix" | "credit_card" | "debit_card" | "transfer"
      person_type: "person_a" | "person_b" | "couple"
      recurring_frequency: "weekly" | "monthly" | "yearly"
      transaction_status: "pendente" | "pago" | "atrasado"
      transaction_type: "income" | "expense"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_kind: ["bank", "wallet", "shared", "cash"],
      alert_level: ["info", "warning", "critical"],
      notification_category: [
        "bills",
        "credit_card",
        "budget",
        "behavior",
        "income",
        "system",
      ],
      notification_priority: ["low", "medium", "high"],
      owner_type_enum: ["pessoa_a", "pessoa_b", "casal", "business"],
      payment_method: ["cash", "pix", "credit_card", "debit_card", "transfer"],
      person_type: ["person_a", "person_b", "couple"],
      recurring_frequency: ["weekly", "monthly", "yearly"],
      transaction_status: ["pendente", "pago", "atrasado"],
      transaction_type: ["income", "expense"],
    },
  },
} as const
