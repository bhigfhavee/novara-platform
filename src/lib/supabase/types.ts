export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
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
        Row: { id: string; conversation_id: string; owner_id: string; role: "user" | "assistant"; content: string; model: string | null; input_tokens: number | null; output_tokens: number | null; created_at: string };
        Insert: { id?: string; conversation_id: string; owner_id: string; role: "user" | "assistant"; content: string; model?: string | null; input_tokens?: number | null; output_tokens?: number | null; created_at?: string };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: { create_workspace: { Args: { workspace_name: string }; Returns: string } };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
