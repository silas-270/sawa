// Generated from the Supabase project schema – do not edit by hand.
// Regenerate after schema changes (ask Claude: "generate supabase types").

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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      demands: {
        Row: {
          created_at: string
          facility_id: string
          id: string
          product_id: string
          quantity: number
          status: Database["public"]["Enums"]["listing_status"]
          urgency: Database["public"]["Enums"]["urgency"]
        }
        Insert: {
          created_at?: string
          facility_id?: string
          id?: string
          product_id: string
          quantity: number
          status?: Database["public"]["Enums"]["listing_status"]
          urgency?: Database["public"]["Enums"]["urgency"]
        }
        Update: {
          created_at?: string
          facility_id?: string
          id?: string
          product_id?: string
          quantity?: number
          status?: Database["public"]["Enums"]["listing_status"]
          urgency?: Database["public"]["Enums"]["urgency"]
        }
        Relationships: [
          {
            foreignKeyName: "demands_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demands_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      facilities: {
        Row: {
          created_at: string
          id: string
          lat: number | null
          lng: number | null
          name: string
          organisation_name: string | null
          owner_type: Database["public"]["Enums"]["owner_type"]
          photo_url: string | null
        }
        Insert: {
          created_at?: string
          id: string
          lat?: number | null
          lng?: number | null
          name: string
          organisation_name?: string | null
          owner_type: Database["public"]["Enums"]["owner_type"]
          photo_url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          organisation_name?: string | null
          owner_type?: Database["public"]["Enums"]["owner_type"]
          photo_url?: string | null
        }
        Relationships: []
      }
      facility_contacts: {
        Row: {
          contact_mail: string | null
          facility_id: string
        }
        Insert: {
          contact_mail?: string | null
          facility_id: string
        }
        Update: {
          contact_mail?: string | null
          facility_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "facility_contacts_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: true
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
      facility_routes: {
        Row: {
          distance_km: number
          duration_min: number | null
          from_id: string
          source: string
          to_id: string
          updated_at: string
        }
        Insert: {
          distance_km: number
          duration_min?: number | null
          from_id: string
          source: string
          to_id: string
          updated_at?: string
        }
        Update: {
          distance_km?: number
          duration_min?: number | null
          from_id?: string
          source?: string
          to_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "facility_routes_from_id_fkey"
            columns: ["from_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facility_routes_to_id_fkey"
            columns: ["to_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
      facility_seen: {
        Row: {
          facility_id: string
          store: Json
          updated_at: string
        }
        Insert: {
          facility_id?: string
          store?: Json
          updated_at?: string
        }
        Update: {
          facility_id?: string
          store?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "facility_seen_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: true
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          created_at: string
          demand_id: string
          id: string
          message: string | null
          offer_id: string
          proposed_by: string
          quantity: number
          reply: string | null
          status: Database["public"]["Enums"]["match_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          demand_id: string
          id?: string
          message?: string | null
          offer_id: string
          proposed_by: string
          quantity: number
          reply?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          demand_id?: string
          id?: string
          message?: string | null
          offer_id?: string
          proposed_by?: string
          quantity?: number
          reply?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_demand_id_fkey"
            columns: ["demand_id"]
            isOneToOne: false
            referencedRelation: "demands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_proposed_by_fkey"
            columns: ["proposed_by"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
      offers: {
        Row: {
          batch_no: string | null
          created_at: string
          expiry_date: string | null
          facility_id: string
          id: string
          product_id: string
          quantity: number
          status: Database["public"]["Enums"]["listing_status"]
        }
        Insert: {
          batch_no?: string | null
          created_at?: string
          expiry_date?: string | null
          facility_id?: string
          id?: string
          product_id: string
          quantity: number
          status?: Database["public"]["Enums"]["listing_status"]
        }
        Update: {
          batch_no?: string | null
          created_at?: string
          expiry_date?: string | null
          facility_id?: string
          id?: string
          product_id?: string
          quantity?: number
          status?: Database["public"]["Enums"]["listing_status"]
        }
        Relationships: [
          {
            foreignKeyName: "offers_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          attributes: Json
          base_unit: string
          created_at: string
          external_ids: Json
          id: string
          name: string
          source: string
        }
        Insert: {
          attributes?: Json
          base_unit: string
          created_at?: string
          external_ids?: Json
          id?: string
          name: string
          source?: string
        }
        Update: {
          attributes?: Json
          base_unit?: string
          created_at?: string
          external_ids?: Json
          id?: string
          name?: string
          source?: string
        }
        Relationships: []
      }
      ranking_weights: {
        Row: {
          factor: string
          weight: number
        }
        Insert: {
          factor: string
          weight: number
        }
        Update: {
          factor?: string
          weight?: number
        }
        Relationships: []
      }
      stock_card_scans: {
        Row: {
          id: string
          facility_id: string
          scanned_at: string
          source: string
          transcription: Json
          adjustments: Json
          next_delivery_date: string | null
          product_id: string | null
          pages: Json
        }
        Insert: {
          id?: string
          facility_id?: string
          scanned_at?: string
          source: string
          transcription: Json
          adjustments?: Json
          next_delivery_date?: string | null
          product_id?: string | null
          pages?: Json
        }
        Update: {
          id?: string
          facility_id?: string
          scanned_at?: string
          source?: string
          transcription?: Json
          adjustments?: Json
          next_delivery_date?: string | null
          product_id?: string | null
          pages?: Json
        }
        Relationships: [{
          foreignKeyName: "stock_card_scans_facility_id_fkey"
          columns: ["facility_id"]
          isOneToOne: false
          referencedRelation: "facilities"
          referencedColumns: ["id"]
        }, {
          foreignKeyName: "stock_card_scans_product_id_fkey"
          columns: ["product_id"]
          isOneToOne: false
          referencedRelation: "products"
          referencedColumns: ["id"]
        }]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      browse_offers: {
        Args: {
          p_expires_after?: string
          p_limit?: number
          p_max_km?: number
          p_offset?: number
          p_query?: string
          p_sort?: string
          p_unit?: string
        }
        Returns: {
          distance_km: number
          facility: Json
          offer: Json
          product: Json
          total_count: number
        }[]
      }
      delete_my_account: { Args: never; Returns: undefined }
      demand_open: { Args: { p_demand_id: string }; Returns: number }
      ensure_seen_baseline: { Args: { p_store: Json }; Returns: Json }
      facility_distance: { Args: { a: string; b: string }; Returns: number }
      get_feed: {
        Args: { n?: number }
        Returns: {
          demand: Json
          direction: string
          distance_km: number
          factors: Json
          match: Json
          offer: Json
          partner: Json
          product: Json
          score: number
        }[]
      }
      haversine_km: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number }
        Returns: number
      }
      impact_stats: { Args: never; Returns: Json }
      import_products: { Args: { items: Json }; Returns: number }
      mark_seen: {
        Args: { p_listing_id: string; p_signatures: string[] }
        Returns: undefined
      }
      match_factors: {
        Args: {
          d: Database["public"]["Tables"]["demands"]["Row"]
          o: Database["public"]["Tables"]["offers"]["Row"]
        }
        Returns: Json
      }
      match_score: {
        Args: {
          d: Database["public"]["Tables"]["demands"]["Row"]
          o: Database["public"]["Tables"]["offers"]["Row"]
        }
        Returns: number
      }
      offer_available: { Args: { p_offer_id: string }; Returns: number }
      propose_match: {
        Args: {
          p_demand_id: string
          p_message?: string
          p_offer_id: string
          p_quantity?: number
        }
        Returns: {
          created_at: string
          demand_id: string
          id: string
          message: string | null
          offer_id: string
          proposed_by: string
          quantity: number
          reply: string | null
          status: Database["public"]["Enums"]["match_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "matches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_offer: {
        Args: { p_message?: string; p_offer_id: string; p_quantity?: number }
        Returns: {
          created_at: string
          demand_id: string
          id: string
          message: string | null
          offer_id: string
          proposed_by: string
          quantity: number
          reply: string | null
          status: Database["public"]["Enums"]["match_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "matches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      score_from_factors: { Args: { factors: Json }; Returns: number }
      transition_match: {
        Args: {
          p_match_id: string
          p_reply?: string
          p_status: Database["public"]["Enums"]["match_status"]
        }
        Returns: {
          created_at: string
          demand_id: string
          id: string
          message: string | null
          offer_id: string
          proposed_by: string
          quantity: number
          reply: string | null
          status: Database["public"]["Enums"]["match_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "matches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      listing_status: "active" | "closed"
      match_status:
        | "proposed"
        | "accepted"
        | "completed"
        | "rejected"
        | "cancelled"
      owner_type: "public" | "ngo" | "private_non_profit"
      urgency: "low" | "medium" | "high"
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
      listing_status: ["active", "closed"],
      match_status: [
        "proposed",
        "accepted",
        "completed",
        "rejected",
        "cancelled",
      ],
      owner_type: ["public", "ngo", "private_non_profit"],
      urgency: ["low", "medium", "high"],
    },
  },
} as const
