
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "agencies": {
                  Row: {
                    "contact_phone": string | null,"country_code": string | null,"created_at": string,"id": string,"name": string,"registration_number": string | null,"rejected_at": string | null,"status": Database["public"]['Enums']["agency_status"],"status_reason": string | null,"submitted_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_phone"?: string | null,"country_code"?: string | null,"created_at"?: string,"id"?: string,"name": string,"registration_number"?: string | null,"rejected_at"?: string | null,"status"?: Database["public"]['Enums']["agency_status"],"status_reason"?: string | null,"submitted_at"?: string | null
                  }
                  Update: {
                    "contact_phone"?: string | null,"country_code"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"registration_number"?: string | null,"rejected_at"?: string | null,"status"?: Database["public"]['Enums']["agency_status"],"status_reason"?: string | null,"submitted_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"agency_invitations": {
                  Row: {
                    "accepted_at": string | null,"agency_id": string,"created_at": string,"email": string,"expires_at": string,"id": string,"revoked_at": string | null,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"agency_id": string,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"revoked_at"?: string | null,"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"agency_id"?: string,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"revoked_at"?: string | null,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agency_invitations_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"agency_members": {
                  Row: {
                    "agency_id": string,"created_at": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"created_at"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  Update: {
                    "agency_id"?: string,"created_at"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agency_members_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agency_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"branches": {
                  Row: {
                    "address": string,"agency_id": string,"city": string,"country_code": string,"created_at": string,"currency": string,"id": string,"latitude": number,"longitude": number,"name": string,"phone": string,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address": string,"agency_id": string,"city": string,"country_code": string,"created_at"?: string,"currency": string,"id"?: string,"latitude": number,"longitude": number,"name": string,"phone": string,"timezone": string
                  }
                  Update: {
                    "address"?: string,"agency_id"?: string,"city"?: string,"country_code"?: string,"created_at"?: string,"currency"?: string,"id"?: string,"latitude"?: number,"longitude"?: number,"name"?: string,"phone"?: string,"timezone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "branches_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"car_blocks": {
                  Row: {
                    "agency_id": string,"car_id": string,"created_at": string,"ends_at": string,"id": string,"reason": string,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"car_id": string,"created_at"?: string,"ends_at": string,"id"?: string,"reason"?: string,"starts_at": string
                  }
                  Update: {
                    "agency_id"?: string,"car_id"?: string,"created_at"?: string,"ends_at"?: string,"id"?: string,"reason"?: string,"starts_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "car_blocks_car_id_agency_id_fkey"
      columns: ["car_id","agency_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id","agency_id"]
    }
                  ]
                },"car_photos": {
                  Row: {
                    "agency_id": string,"car_id": string,"created_at": string,"id": string,"storage_path": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"car_id": string,"created_at"?: string,"id"?: string,"storage_path": string
                  }
                  Update: {
                    "agency_id"?: string,"car_id"?: string,"created_at"?: string,"id"?: string,"storage_path"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "car_photos_car_id_agency_id_fkey"
      columns: ["car_id","agency_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id","agency_id"]
    }
                  ]
                },"car_prices": {
                  Row: {
                    "agency_id": string,"car_id": string,"created_at": string,"currency": string,"daily_price_minor": number,"first_day": string,"id": string,"last_day": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"car_id": string,"created_at"?: string,"currency": string,"daily_price_minor": number,"first_day": string,"id"?: string,"last_day": string
                  }
                  Update: {
                    "agency_id"?: string,"car_id"?: string,"created_at"?: string,"currency"?: string,"daily_price_minor"?: number,"first_day"?: string,"id"?: string,"last_day"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "car_prices_car_id_agency_id_fkey"
      columns: ["car_id","agency_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id","agency_id"]
    }
                  ]
                },"cars": {
                  Row: {
                    "agency_id": string,"branch_id": string,"card_types": (Database["public"]['Enums']["card_type"])[],"category": Database["public"]['Enums']["car_category"],"created_at": string,"currency": string,"daily_price_minor": number,"deposit_minor": number,"excess_minor": number | null,"fuel": Database["public"]['Enums']["fuel_type"],"id": string,"insurance": Database["public"]['Enums']["insurance_cover"] | null,"make": string,"model": string,"plate": string,"seats": number,"status": Database["public"]['Enums']["car_status"],"status_reason": string | null,"transmission": Database["public"]['Enums']["transmission"],"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"branch_id": string,"card_types": (Database["public"]['Enums']["card_type"])[],"category": Database["public"]['Enums']["car_category"],"created_at"?: string,"currency": string,"daily_price_minor": number,"deposit_minor": number,"excess_minor"?: number | null,"fuel": Database["public"]['Enums']["fuel_type"],"id"?: string,"insurance"?: Database["public"]['Enums']["insurance_cover"] | null,"make": string,"model": string,"plate": string,"seats": number,"status"?: Database["public"]['Enums']["car_status"],"status_reason"?: string | null,"transmission": Database["public"]['Enums']["transmission"],"year": number
                  }
                  Update: {
                    "agency_id"?: string,"branch_id"?: string,"card_types"?: (Database["public"]['Enums']["card_type"])[],"category"?: Database["public"]['Enums']["car_category"],"created_at"?: string,"currency"?: string,"daily_price_minor"?: number,"deposit_minor"?: number,"excess_minor"?: number | null,"fuel"?: Database["public"]['Enums']["fuel_type"],"id"?: string,"insurance"?: Database["public"]['Enums']["insurance_cover"] | null,"make"?: string,"model"?: string,"plate"?: string,"seats"?: number,"status"?: Database["public"]['Enums']["car_status"],"status_reason"?: string | null,"transmission"?: Database["public"]['Enums']["transmission"],"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cars_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cars_branch_id_agency_id_fkey"
      columns: ["branch_id","agency_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id","agency_id"]
    }
                  ]
                },"document_access_log": {
                  Row: {
                    "admin_id": string,"document_id": string,"id": number,"storage_path": string,"viewed_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_id": string,"document_id": string,"id"?: never,"storage_path": string,"viewed_at"?: string
                  }
                  Update: {
                    "admin_id"?: string,"document_id"?: string,"id"?: never,"storage_path"?: string,"viewed_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"document_requirements": {
                  Row: {
                    "country_code": string,"type_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "country_code": string,"type_key": string
                  }
                  Update: {
                    "country_code"?: string,"type_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_requirements_type_key_fkey"
      columns: ["type_key"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["key"]
    }
                  ]
                },"document_types": {
                  Row: {
                    "has_expiry": boolean,"key": string,"subject": Database["public"]['Enums']["document_subject"],"warn_days": number
                  }
                  ComputedFields: never
                  Insert: {
                    "has_expiry": boolean,"key": string,"subject": Database["public"]['Enums']["document_subject"],"warn_days"?: number
                  }
                  Update: {
                    "has_expiry"?: boolean,"key"?: string,"subject"?: Database["public"]['Enums']["document_subject"],"warn_days"?: number
                  }
                  Relationships: [
                    
                  ]
                },"documents": {
                  Row: {
                    "agency_id": string,"car_id": string | null,"expires_on": string | null,"file_name": string,"id": string,"rejection_reason": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["document_status"],"storage_path": string,"type_key": string,"uploaded_at": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"car_id"?: string | null,"expires_on"?: string | null,"file_name": string,"id"?: string,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["document_status"],"storage_path": string,"type_key": string,"uploaded_at"?: string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "agency_id"?: string,"car_id"?: string | null,"expires_on"?: string | null,"file_name"?: string,"id"?: string,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["document_status"],"storage_path"?: string,"type_key"?: string,"uploaded_at"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_car_id_agency_id_fkey"
      columns: ["car_id","agency_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id","agency_id"]
    },{
      foreignKeyName: "documents_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_type_key_fkey"
      columns: ["type_key"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "documents_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"favorites": {
                  Row: {
                    "car_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "car_id": string,"created_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "car_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"full_name": string,"id": string,"role": Database["public"]['Enums']["user_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name"?: string,"id": string,"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string,"id"?: string,"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "token": string }; Returns: undefined
                           },
"block_car":
{ Args: { "first_day": string,"last_day": string,"note"?: string,"target_car": string }; Returns: undefined
                           },
"car_is_available":
{ Args: { "from_at": string,"target_car": string,"to_at": string }; Returns: boolean
                           },
"car_listings":
{ Args: { "dropoff": string,"ids": (string)[],"pickup": string }; Returns: {
              "address": string,"agency_name": string,"branch_name": string,"car_id": string,"card_types": (Database["public"]['Enums']["card_type"])[],"category": Database["public"]['Enums']["car_category"],"city": string,"country_code": string,"currency": string,"days": number,"deposit_minor": number,"excess_minor": number,"fuel": Database["public"]['Enums']["fuel_type"],"insurance": Database["public"]['Enums']["insurance_cover"],"is_free": boolean,"latitude": number,"longitude": number,"make": string,"model": string,"photo_paths": (string)[],"seats": number,"timezone": string,"total_minor": number,"transmission": Database["public"]['Enums']["transmission"],"year": number
            }[]
                           },
"car_price_calendar":
{ Args: { "month_start": string,"target_car": string }; Returns: {
              "day": string,"lowest_price_minor": number
            }[]
                           },
"create_invitation":
{ Args: { "invitee": string,"target": string }; Returns: string
                           },
"document_alerts":
{ Args: { "target": string }; Returns: {
              "car_id": string,"expires_on": string,"renewal_pending": boolean,"state": string,"type_key": string
            }[]
                           },
"list_members":
{ Args: { "target": string }; Returns: {
              "email": string,"full_name": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
            }[]
                           },
"open_document":
{ Args: { "target": string }; Returns: string
                           },
"register_agency":
{ Args: { "agency_name": string,"country": string,"phone": string,"registration": string }; Returns: string
                           },
"remove_staff":
{ Args: { "member": string,"target": string }; Returns: undefined
                           },
"required_documents":
{ Args: { "target": string }; Returns: {
              "car_id": string,"has_expiry": boolean,"type_key": string
            }[]
                           },
"review_agency":
{ Args: { "new_status": Database["public"]['Enums']["agency_status"],"reason"?: string,"target": string }; Returns: undefined
                           },
"review_car":
{ Args: { "new_status": Database["public"]['Enums']["car_status"],"reason"?: string,"target": string }; Returns: undefined
                           },
"review_document":
{ Args: { "approve": boolean,"reason"?: string,"target": string }; Returns: undefined
                           },
"revoke_invitation":
{ Args: { "target": string }; Returns: undefined
                           },
"search_cars":
{ Args: { "dropoff": string,"filters"?: Json,"lat": number,"lng": number,"max_total"?: number,"pickup": string,"radius_km": number,"sort_by"?: string,"wanted_currency": string }; Returns: {
              "car_id": string,"distance_km": number,"total_minor": number
            }[]
                           },
"search_currencies":
{ Args: { "lat": number,"lng": number,"radius_km": number }; Returns: {
              "currency": string
            }[]
                           },
"search_nearby_dates":
{ Args: { "dropoff": string,"filters"?: Json,"lat": number,"lng": number,"max_total"?: number,"pickup": string,"radius_km": number,"wanted_currency": string }; Returns: {
              "cars": number,"lowest_total_minor": number,"shift": number
            }[]
                           },
"search_places":
{ Args: Record<PropertyKey, never>; Returns: {
              "cars": number,"city": string,"country_code": string,"latitude": number,"longitude": number
            }[]
                           },
"search_price_calendar":
{ Args: { "filters"?: Json,"lat": number,"lng": number,"month_start": string,"radius_km": number,"wanted_currency": string }; Returns: {
              "day": string,"lowest_price_minor": number
            }[]
                           },
"submit_agency":
{ Args: { "target": string }; Returns: undefined
                           },
"submit_document":
{ Args: { "doc_type": string,"expiry": string,"original_name": string,"path": string,"target": string,"target_car": string }; Returns: string
                           }
          }
          Enums: {
            "agency_status": "pending"|"approved"|"rejected"|"suspended","car_category": "economy"|"compact"|"sedan"|"suv"|"van"|"luxury","car_status": "pending"|"approved"|"rejected"|"suspended","card_type": "visa_credit"|"visa_debit"|"mastercard_credit"|"mastercard_debit"|"amex","document_status": "pending"|"approved"|"rejected"|"superseded","document_subject": "agency"|"car","fuel_type": "petrol"|"diesel"|"hybrid"|"electric","insurance_cover": "third_party"|"collision"|"comprehensive","member_role": "owner"|"staff","transmission": "manual"|"automatic","user_role": "customer"|"agency"|"admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "agency_status": ["pending", "approved", "rejected", "suspended"],"car_category": ["economy", "compact", "sedan", "suv", "van", "luxury"],"car_status": ["pending", "approved", "rejected", "suspended"],"card_type": ["visa_credit", "visa_debit", "mastercard_credit", "mastercard_debit", "amex"],"document_status": ["pending", "approved", "rejected", "superseded"],"document_subject": ["agency", "car"],"fuel_type": ["petrol", "diesel", "hybrid", "electric"],"insurance_cover": ["third_party", "collision", "comprehensive"],"member_role": ["owner", "staff"],"transmission": ["manual", "automatic"],"user_role": ["customer", "agency", "admin"]
          }
        }
} as const
