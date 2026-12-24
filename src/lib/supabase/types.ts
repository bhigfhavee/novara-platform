export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      social_profiles: {
        Row: { user_id: string; username: string; display_name: string; bio: string; created_at: string };
        Insert: { username: string; display_name: string; bio?: string };
        Update: { display_name?: string; bio?: string };
        Relationships: [];
      };
      workspaces: {
        Row: { id: string; name: string; created_by: string; created_at: string; updated_at: string };
        Insert: { id?: string; name: string; created_by?: string; created_at?: string; updated_at?: string };
        Update: { name?: string; updated_at?: string };
        Relationships: [];
      };
      workspace_members: {
        Row: { workspace_id: string; user_id: string; role: "owner" | "admin" | "member"; created_at: string };
        Insert: { workspace_id: string; user_id: string; role?: "owner" | "admin" | "member"; created_at?: string };
        Update: { role?: "owner" | "admin" | "member" };
        Relationships: [];
      };
      projects: {
        Row: { id: string; workspace_id: string; name: string; created_by: string; created_at: string; updated_at: string };
        Insert: { id?: string; workspace_id: string; name: string; created_by?: string; created_at?: string; updated_at?: string };
        Update: { name?: string; updated_at?: string };
        Relationships: [];
      };
      intelligent_conversations: {
        Row: { id: string; owner_id: string; workspace_id: string | null; title: string; created_at: string; updated_at: string };
        Insert: { id?: string; owner_id: string; workspace_id?: string | null; title?: string; created_at?: string; updated_at?: string };
        Update: { title?: string; updated_at?: string };
        Relationships: [];
      };
      intelligent_messages: {
        Row: { id: string; conversation_id: string; owner_id: string; role: "user" | "assistant"; content: string; model: string | null; input_tokens: number | null; output_tokens: number | null; usage_reservation_id: string | null; created_at: string };
        Insert: { id?: string; conversation_id: string; owner_id: string; role: "user"; content: string; created_at?: string };
        Update: never;
        Relationships: [];
      };
      intelligent_usage_policies: {
        Row: {
          id: string; subject_type: "user" | "workspace"; subject_id: string; policy_version: string;
          approved_by: string | null; approved_at: string | null; window_seconds: number;
          max_requests: number; max_input_tokens: number; max_output_tokens: number;
          max_concurrent_requests: number; max_prompt_characters: number;
          max_output_tokens_per_request: number; enabled: boolean; effective_at: string;
          expires_at: string | null; created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      intelligent_usage_reservations: {
        Row: {
          id: string; owner_id: string; workspace_id: string | null; conversation_id: string;
          provider_id: string; model: string; user_policy_id: string; workspace_policy_id: string | null;
          idempotency_key: string; prompt_characters: number; reserved_input_tokens: number;
          requested_output_tokens: number;
          status: "reserved" | "reconciliation_required" | "committed" | "released" | "expired";
          created_at: string; expires_at: string; completed_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      intelligent_usage_events: {
        Row: {
          id: string; reservation_id: string; owner_id: string; workspace_id: string | null;
          conversation_id: string; provider_id: string; model: string; input_tokens: number;
          output_tokens: number; total_tokens: number; created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      intelligent_usage_request_fingerprints: {
        Row: { reservation_id: string; owner_id: string; request_fingerprint: string; created_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      intelligent_provider_budgets: {
        Row: {
          provider_id: string; model: string; budget_version: string; approved_by: string;
          approved_at: string; window_seconds: number; max_requests: number;
          max_input_tokens: number; max_output_tokens: number; max_concurrent_requests: number;
          enabled: boolean; effective_at: string; expires_at: string | null; created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      intelligent_personal_usage_snapshot: { Args: { p_owner_id: string }; Returns: Json };
      reserve_intelligent_search: { Args: { p_reservation_id: string }; Returns: boolean }
      create_workspace: { Args: { workspace_name: string }; Returns: string };
      reserve_intelligent_usage: {
        Args: {
          p_owner_id: string; p_workspace_id: string | null; p_conversation_id: string;
          p_provider_id: string; p_model: string; p_idempotency_key: string;
          p_prompt_characters: number; p_reserved_input_tokens: number;
          p_requested_output_tokens: number; p_ttl_seconds?: number;
        };
        Returns: { reservation_id: string; reservation_status: string; replayed: boolean }[];
      };
      reserve_intelligent_usage_v2: {
        Args: {
          p_owner_id: string; p_workspace_id: string | null; p_conversation_id: string;
          p_provider_id: string; p_model: string; p_idempotency_key: string;
          p_prompt_characters: number; p_reserved_input_tokens: number;
          p_requested_output_tokens: number; p_request_fingerprint: string; p_ttl_seconds?: number;
        };
        Returns: { reservation_id: string; reservation_status: string; replayed: boolean }[];
      };
      commit_intelligent_usage: {
        Args: {
          p_reservation_id: string; p_provider_id: string; p_model: string;
          p_input_tokens: number; p_output_tokens: number;
        };
        Returns: { usage_event_id: string; replayed: boolean }[];
      };
      release_intelligent_usage: { Args: { p_reservation_id: string }; Returns: boolean };
      mark_intelligent_usage_uncertain: { Args: { p_reservation_id: string }; Returns: boolean };
      append_intelligent_assistant_message: {
        Args: { p_reservation_id: string; p_content: string };
        Returns: { message_id: string; replayed: boolean }[];
      };
      finalize_intelligent_response: {
        Args: {
          p_reservation_id: string; p_provider_id: string; p_model: string;
          p_input_tokens: number; p_output_tokens: number; p_content: string;
        };
        Returns: { usage_event_id: string; message_id: string; replayed: boolean }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
