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
      categories: {
        Row: {
          color: string
          created_at: string
          description: string
          evidence_rule: string
          icon: string
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          description?: string
          evidence_rule?: string
          icon?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string
          evidence_rule?: string
          icon?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      direct_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          read_at: string | null
          receiver_id: string
          sender_id: string
          updated_at: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          read_at?: string | null
          receiver_id: string
          sender_id: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          read_at?: string | null
          receiver_id?: string
          sender_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      entries: {
        Row: {
          address: string | null
          captured_at: string
          category: string | null
          category_id: string | null
          challenged: string | null
          created_at: string
          end_photo_path: string | null
          end_time: string | null
          hours: number
          id: string
          journey_id: string | null
          latitude: number | null
          learned: string | null
          longitude: number | null
          next_step: string | null
          note: string | null
          photo_path: string | null
          practiced: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          start_photo_path: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["entry_status"]
          student_id: string
          team_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          captured_at?: string
          category?: string | null
          category_id?: string | null
          challenged?: string | null
          created_at?: string
          end_photo_path?: string | null
          end_time?: string | null
          hours?: number
          id?: string
          journey_id?: string | null
          latitude?: number | null
          learned?: string | null
          longitude?: number | null
          next_step?: string | null
          note?: string | null
          photo_path?: string | null
          practiced?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_photo_path?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["entry_status"]
          student_id: string
          team_id?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          captured_at?: string
          category?: string | null
          category_id?: string | null
          challenged?: string | null
          created_at?: string
          end_photo_path?: string | null
          end_time?: string | null
          hours?: number
          id?: string
          journey_id?: string | null
          latitude?: number | null
          learned?: string | null
          longitude?: number | null
          next_step?: string | null
          note?: string | null
          photo_path?: string | null
          practiced?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_photo_path?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["entry_status"]
          student_id?: string
          team_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "entries_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_student_profile_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      entry_collaborators: {
        Row: {
          created_at: string
          entry_id: string
          id: string
          student_id: string
        }
        Insert: {
          created_at?: string
          entry_id: string
          id?: string
          student_id: string
        }
        Update: {
          created_at?: string
          entry_id?: string
          id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entry_collab_student_profile_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entry_collaborators_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
        ]
      }
      entry_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          entry_id: string
          id: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          entry_id: string
          id?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          entry_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entry_comments_author_profile_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entry_comments_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
        ]
      }
      entry_evidence: {
        Row: {
          caption: string | null
          created_at: string
          entry_id: string
          id: string
          kind: string
          role: string
          storage_path: string | null
          url: string | null
        }
        Insert: {
          caption?: string | null
          created_at?: string
          entry_id: string
          id?: string
          kind?: string
          role?: string
          storage_path?: string | null
          url?: string | null
        }
        Update: {
          caption?: string | null
          created_at?: string
          entry_id?: string
          id?: string
          kind?: string
          role?: string
          storage_path?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entry_evidence_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
        ]
      }
      institution_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          institution_name: string
          phone_number: string | null
          proof_details: string | null
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          institution_name: string
          phone_number?: string | null
          proof_details?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          institution_name?: string
          phone_number?: string | null
          proof_details?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      institutions: {
        Row: {
          contact_email: string | null
          created_at: string
          domain: string | null
          id: string
          name: string
          status: string
        }
        Insert: {
          contact_email?: string | null
          created_at?: string
          domain?: string | null
          id?: string
          name: string
          status?: string
        }
        Update: {
          contact_email?: string | null
          created_at?: string
          domain?: string | null
          id?: string
          name?: string
          status?: string
        }
        Relationships: []
      }
      journey_milestones: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          journey_id: string
          sort_order: number
          title: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          journey_id: string
          sort_order?: number
          title: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          journey_id?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "journey_milestones_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "journeys"
            referencedColumns: ["id"]
          },
        ]
      }
      journeys: {
        Row: {
          category_id: string | null
          completed_at: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          next_step: string | null
          owner_id: string
          started_at: string
          status: string
          target_activities: number | null
          team_id: string | null
          type: string
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          next_step?: string | null
          owner_id: string
          started_at?: string
          status?: string
          target_activities?: number | null
          team_id?: string | null
          type?: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          next_step?: string | null
          owner_id?: string
          started_at?: string
          status?: string
          target_activities?: number | null
          team_id?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "journeys_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journeys_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journeys_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      nudges: {
        Row: {
          created_at: string
          id: string
          message: string
          read_at: string | null
          sender_id: string
          student_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          read_at?: string | null
          sender_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          read_at?: string | null
          sender_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nudges_sender_profile_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nudges_student_profile_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          course: string | null
          created_at: string
          department: string | null
          full_name: string
          has_changed_name: boolean
          headline: string | null
          id: string
          institution: string | null
          institution_id: string | null
          institution_verified: boolean
          phone: string | null
          position: string | null
          updated_at: string
          username: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          course?: string | null
          created_at?: string
          department?: string | null
          full_name?: string
          has_changed_name?: boolean
          headline?: string | null
          id: string
          institution?: string | null
          institution_id?: string | null
          institution_verified?: boolean
          phone?: string | null
          position?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          course?: string | null
          created_at?: string
          department?: string | null
          full_name?: string
          has_changed_name?: boolean
          headline?: string | null
          id?: string
          institution?: string | null
          institution_id?: string | null
          institution_verified?: boolean
          phone?: string | null
          position?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          admin_notes: string | null
          created_at: string
          description: string
          id: string
          resolved_at: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          subject: string
          type: Database["public"]["Enums"]["ticket_type"]
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          created_at?: string
          description: string
          id?: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          subject: string
          type?: Database["public"]["Enums"]["ticket_type"]
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          description?: string
          id?: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          subject?: string
          type?: Database["public"]["Enums"]["ticket_type"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          admin_contact_email: string | null
          id: number
          show_admin_email_on_waiting: boolean
        }
        Insert: {
          admin_contact_email?: string | null
          id: number
          show_admin_email_on_waiting?: boolean
        }
        Update: {
          admin_contact_email?: string | null
          id?: number
          show_admin_email_on_waiting?: boolean
        }
        Relationships: []
      }
      team_members: {
        Row: {
          created_at: string
          id: string
          student_id: string
          team_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          student_id: string
          team_id: string
        }
        Update: {
          created_at?: string
          id?: string
          student_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_student_profile_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          accent: string
          created_at: string
          description: string | null
          id: string
          mentor_id: string
          name: string
          updated_at: string
        }
        Insert: {
          accent?: string
          created_at?: string
          description?: string | null
          id?: string
          mentor_id: string
          name: string
          updated_at?: string
        }
        Update: {
          accent?: string
          created_at?: string
          description?: string | null
          id?: string
          mentor_id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_mentor_profile_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_messages: {
        Row: {
          created_at: string
          id: string
          message: string
          ticket_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          ticket_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_institution_request: {
        Args: { req_id: string }
        Returns: undefined
      }
      can_view_entry: {
        Args: { _entry: string; _user: string }
        Returns: boolean
      }
      complete_onboarding: {
        Args: {
          _full_name: string
          _institution_id: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: undefined
      }
      get_institution_admin_id: {
        Args: { _institution_id: string }
        Returns: string
      }
      get_institution_stats: {
        Args: never
        Returns: {
          contact_email: string
          id: string
          name: string
          student_count: number
          total_hours: number
        }[]
      }
      get_message_contacts: {
        Args: never
        Returns: {
          avatar_url: string
          full_name: string
          id: string
          role: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_collaborator: {
        Args: { _entry: string; _user: string }
        Returns: boolean
      }
      is_mentor_of: {
        Args: { _mentor: string; _student: string }
        Returns: boolean
      }
      leave_team: { Args: { _team_id: string }; Returns: undefined }
      unverify_institution_member: {
        Args: { _target_user_id: string }
        Returns: undefined
      }
      verify_institution_member: {
        Args: { _target_user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "student" | "mentor" | "admin" | "institution" | "pending"
      entry_status: "pending" | "verified" | "rejected"
      ticket_status: "open" | "in_progress" | "resolved" | "closed"
      ticket_type: "name_change" | "bug_report" | "feature_request" | "other"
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
      app_role: ["student", "mentor", "admin", "institution", "pending"],
      entry_status: ["pending", "verified", "rejected"],
      ticket_status: ["open", "in_progress", "resolved", "closed"],
      ticket_type: ["name_change", "bug_report", "feature_request", "other"],
    },
  },
} as const
