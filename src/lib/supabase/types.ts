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
    };
    Views: Record<string, never>;
    Functions: { create_workspace: { Args: { workspace_name: string }; Returns: string } };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
