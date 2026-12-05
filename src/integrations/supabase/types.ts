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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      alerts: {
        Row: {
          accepted_at: string | null
          arrived_at: string | null
          created_at: string
          created_by: string
          duration_min: number
          family_notified: boolean
          id: string
          is_simulated: boolean
          loneliness_score: number | null
          memory_note: string
          mood: string
          need: string
          neighborhood: string
          senior_id: string | null
          senior_name: string
          signals: string[]
          status: string
          summary: string
          transcript: NonNullable<Json>
          trend: string
          updated_at: string
          visit_note: string
          visited_at: string | null
          volunteer_id: string | null
          volunteer_name: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          arrived_at?: string | null
          created_at?: string
          created_by?: string
          duration_min?: number
          family_notified?: boolean
          id?: string
          is_simulated?: boolean
          loneliness_score?: number | null
          memory_note?: string
          mood: string
          need: string
          neighborhood?: string
          senior_id?: string | null
          senior_name: string
          signals?: string[]
          status?: string
          summary?: string
          transcript?: NonNullable<Json>
          trend?: string
          updated_at?: string
          visit_note?: string
          visited_at?: string | null
          volunteer_id?: string | null
          volunteer_name?: string
        }
        Update: {
          accepted_at?: string | null
          arrived_at?: string | null
          created_at?: string
          created_by?: string
          duration_min?: number
          family_notified?: boolean
          id?: string
          is_simulated?: boolean
          loneliness_score?: number | null
          memory_note?: string
          mood?: string
          need?: string
          neighborhood?: string
          senior_id?: string | null
          senior_name?: string
          signals?: string[]
          status?: string
          summary?: string
          transcript?: NonNullable<Json>
          trend?: string
          updated_at?: string
          visit_note?: string
          visited_at?: string | null
          volunteer_id?: string | null
          volunteer_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_senior_id_fkey"
            columns: ["senior_id"]
            isOneToOne: false
            referencedRelation: "seniors"
            referencedColumns: ["id"]
          },
        ]
      }
      call_job_state: {
        Row: {
          id: number
          locked_until: string | null
          paused_reason: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          locked_until?: string | null
          paused_reason?: string
        }
        Update: {
          id?: number
          locked_until?: string | null
          paused_reason?: string
        }
        Relationships: []
      }
      call_logs: {
        Row: {
          acepta_llamada: boolean | null
          acepta_llamadas_diarias: boolean | null
          activar_protocolo_voy_yo: boolean | null
          analyzer_model: string
          call_sid: string | null
          conversation_id: string | null
          created_at: string
          duracion_seg: number | null
          global_pct: number | null
          id: string
          is_simulated: boolean
          llamada_inicio: string | null
          motivo: string | null
          nivel_alerta: string | null
          nombre: string | null
          person_id: string
          qa_note: string
          qa_reviewed_at: string | null
          qa_reviewed_by: string
          qa_status: string
          report: Json | null
          status: string
          telefono_usuario: string | null
          transcript_turns: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          acepta_llamada?: boolean | null
          acepta_llamadas_diarias?: boolean | null
          activar_protocolo_voy_yo?: boolean | null
          analyzer_model?: string
          call_sid?: string | null
          conversation_id?: string | null
          created_at?: string
          duracion_seg?: number | null
          global_pct?: number | null
          id?: string
          is_simulated?: boolean
          llamada_inicio?: string | null
          motivo?: string | null
          nivel_alerta?: string | null
          nombre?: string | null
          person_id: string
          qa_note?: string
          qa_reviewed_at?: string | null
          qa_reviewed_by?: string
          qa_status?: string
          report?: Json | null
          status?: string
          telefono_usuario?: string | null
          transcript_turns?: NonNullable<Json>
        }
        Update: {
          acepta_llamada?: boolean | null
          acepta_llamadas_diarias?: boolean | null
          activar_protocolo_voy_yo?: boolean | null
          analyzer_model?: string
          call_sid?: string | null
          conversation_id?: string | null
          created_at?: string
          duracion_seg?: number | null
          global_pct?: number | null
          id?: string
          is_simulated?: boolean
          llamada_inicio?: string | null
          motivo?: string | null
          nivel_alerta?: string | null
          nombre?: string | null
          person_id?: string
          qa_note?: string
          qa_reviewed_at?: string | null
          qa_reviewed_by?: string
          qa_status?: string
          report?: Json | null
          status?: string
          telefono_usuario?: string | null
          transcript_turns?: NonNullable<Json>
        }
        Relationships: []
      }
      call_schedules: {
        Row: {
          active: boolean
          call_hour: number
          created_at: string
          created_by: string
          days: number[]
          id: string
          last_error: string
          last_run_on: string | null
          senior_id: string | null
          senior_name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          call_hour?: number
          created_at?: string
          created_by: string
          days?: number[]
          id?: string
          last_error?: string
          last_run_on?: string | null
          senior_id?: string | null
          senior_name: string
        }
        Update: {
          active?: boolean
          call_hour?: number
          created_at?: string
          created_by?: string
          days?: number[]
          id?: string
          last_error?: string
          last_run_on?: string | null
          senior_id?: string | null
          senior_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_schedules_senior_id_fkey"
            columns: ["senior_id"]
            isOneToOne: false
            referencedRelation: "seniors"
            referencedColumns: ["id"]
          },
        ]
      }
      care_interventions: {
        Row: {
          alert_id: string | null
          author_id: string | null
          author_name: string
          category: string
          created_at: string
          details: string
          id: string
          is_demo: boolean
          outcome: string
          ring: number
          senior_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          alert_id?: string | null
          author_id?: string | null
          author_name?: string
          category?: string
          created_at?: string
          details?: string
          id?: string
          is_demo?: boolean
          outcome?: string
          ring?: number
          senior_id: string
          title: string
        }
        Update: {
          alert_id?: string | null
          author_id?: string | null
          author_name?: string
          category?: string
          created_at?: string
          details?: string
          id?: string
          is_demo?: boolean
          outcome?: string
          ring?: number
          senior_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_interventions_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_interventions_senior_id_fkey"
            columns: ["senior_id"]
            isOneToOne: false
            referencedRelation: "seniors"
            referencedColumns: ["id"]
          },
        ]
      }
      check_ins: {
        Row: {
          created_at: string
          id: string
          mood: string
          senior_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mood: string
          senior_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mood?: string
          senior_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "check_ins_senior_id_fkey"
            columns: ["senior_id"]
            isOneToOne: false
            referencedRelation: "seniors"
            referencedColumns: ["id"]
          },
        ]
      }
      community_resources: {
        Row: {
          active: boolean
          category: string
          contact: string
          created_at: string
          description: string
          id: string
          is_demo: boolean
          name: string
          neighborhood: string
          org_id: string | null
          schedule: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          contact?: string
          created_at?: string
          description?: string
          id?: string
          is_demo?: boolean
          name: string
          neighborhood?: string
          org_id?: string | null
          schedule?: string
        }
        Update: {
          active?: boolean
          category?: string
          contact?: string
          created_at?: string
          description?: string
          id?: string
          is_demo?: boolean
          name?: string
          neighborhood?: string
          org_id?: string | null
          schedule?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_resources_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      coordinators: {
        Row: {
          created_at: string
          org_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          org_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          org_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coordinators_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_members: {
        Row: {
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          kind: string
          user_id: string
        }
        Update: {
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      loneliness_scores: {
        Row: {
          created_at: string
          created_by: string
          id: string
          q1: number
          q2: number
          q3: number
          score: number | null
          senior_id: string | null
          senior_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          q1: number
          q2: number
          q3: number
          score?: never
          senior_id?: string | null
          senior_name: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          q1?: number
          q2?: number
          q3?: number
          score?: never
          senior_id?: string | null
          senior_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "loneliness_scores_senior_id_fkey"
            columns: ["senior_id"]
            isOneToOne: false
            referencedRelation: "seniors"
            referencedColumns: ["id"]
          },
        ]
      }
      organization: {
        Row: {
          email: string
          id: number
          name: string
          neighborhood: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          email?: string
          id?: number
          name?: string
          neighborhood?: string
          phone?: string
          updated_at?: string
        }
        Update: {
          email?: string
          id?: number
          name?: string
          neighborhood?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      organizations: {
        Row: {
          created_at: string
          daily_rate_eur: number
          email: string
          id: string
          legacy_id: number | null
          name: string
          neighborhood: string
          phone: string
          sector: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_rate_eur?: number
          email?: string
          id?: string
          legacy_id?: number | null
          name: string
          neighborhood?: string
          phone?: string
          sector?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          daily_rate_eur?: number
          email?: string
          id?: string
          legacy_id?: number | null
          name?: string
          neighborhood?: string
          phone?: string
          sector?: string
          updated_at?: string
        }
        Relationships: []
      }
      person_links: {
        Row: {
          consent_at: string | null
          consent_version: string
          created_at: string
          id: string
          relation: string
          requested_age: number | null
          requested_name: string
          requested_phone: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          senior_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consent_at?: string | null
          consent_version?: string
          created_at?: string
          id?: string
          relation?: string
          requested_age?: number | null
          requested_name?: string
          requested_phone?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          senior_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          consent_at?: string | null
          consent_version?: string
          created_at?: string
          id?: string
          relation?: string
          requested_age?: number | null
          requested_name?: string
          requested_phone?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          senior_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "person_links_senior_id_fkey"
            columns: ["senior_id"]
            isOneToOne: false
            referencedRelation: "seniors"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          neighborhood: string
          persona: string
          phone: string
          senior_name: string
          senior_relation: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id: string
          neighborhood?: string
          persona: string
          phone?: string
          senior_name?: string
          senior_relation?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          neighborhood?: string
          persona?: string
          phone?: string
          senior_name?: string
          senior_relation?: string
          updated_at?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          consent: boolean
          created_at: string
          id: string
          kind: string
          neighborhood: string
          person_age: number | null
          person_name: string
          person_phone: string
          referrer_code: string
          referrer_name: string
          referrer_phone: string
          relation: string
          status: string
          via_code: string
        }
        ComputedFields: never
        Insert: {
          consent?: boolean
          created_at?: string
          id?: string
          kind?: string
          neighborhood?: string
          person_age?: number | null
          person_name: string
          person_phone?: string
          referrer_code?: string
          referrer_name?: string
          referrer_phone?: string
          relation?: string
          status?: string
          via_code?: string
        }
        Update: {
          consent?: boolean
          created_at?: string
          id?: string
          kind?: string
          neighborhood?: string
          person_age?: number | null
          person_name?: string
          person_phone?: string
          referrer_code?: string
          referrer_name?: string
          referrer_phone?: string
          relation?: string
          status?: string
          via_code?: string
        }
        Relationships: []
      }
      senior_care: {
        Row: {
          appointments: string
          birthday: string
          created_by: string
          id: string
          key_contact_name: string
          key_contact_phone: string
          meds: string
          senior_id: string | null
          senior_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointments?: string
          birthday?: string
          created_by: string
          id?: string
          key_contact_name?: string
          key_contact_phone?: string
          meds?: string
          senior_id?: string | null
          senior_name: string
          updated_at?: string
        }
        Update: {
          appointments?: string
          birthday?: string
          created_by?: string
          id?: string
          key_contact_name?: string
          key_contact_phone?: string
          meds?: string
          senior_id?: string | null
          senior_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "senior_care_senior_id_fkey"
            columns: ["senior_id"]
            isOneToOne: false
            referencedRelation: "seniors"
            referencedColumns: ["id"]
          },
        ]
      }
      seniors: {
        Row: {
          active: boolean
          address: string
          age: number | null
          consent_at: string | null
          consent_by: string
          consent_revoked_at: string | null
          consent_version: string
          created_at: string
          family_contact: string
          id: string
          is_demo: boolean
          name: string
          neighborhood: string
          notes: string
          org_id: string | null
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string
          age?: number | null
          consent_at?: string | null
          consent_by?: string
          consent_revoked_at?: string | null
          consent_version?: string
          created_at?: string
          family_contact?: string
          id?: string
          is_demo?: boolean
          name: string
          neighborhood?: string
          notes?: string
          org_id?: string | null
          phone?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string
          age?: number | null
          consent_at?: string | null
          consent_by?: string
          consent_revoked_at?: string | null
          consent_version?: string
          created_at?: string
          family_contact?: string
          id?: string
          is_demo?: boolean
          name?: string
          neighborhood?: string
          notes?: string
          org_id?: string | null
          phone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "seniors_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      volunteers: {
        Row: {
          available: boolean
          created_at: string
          id: string
          is_demo: boolean
          name: string
          neighborhood: string
          org_id: string | null
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          created_at?: string
          id?: string
          is_demo?: boolean
          name: string
          neighborhood?: string
          org_id?: string | null
          phone?: string
          updated_at?: string
        }
        Update: {
          available?: boolean
          created_at?: string
          id?: string
          is_demo?: boolean
          name?: string
          neighborhood?: string
          org_id?: string | null
          phone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "volunteers_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_deliveries: {
        Row: {
          created_at: string
          created_by: string | null
          error_message: string
          event_type: string
          id: string
          is_demo: boolean
          latency_ms: number | null
          ok: boolean
          org_id: string | null
          signature_prefix: string
          status_code: number | null
          target_url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          error_message?: string
          event_type?: string
          id?: string
          is_demo?: boolean
          latency_ms?: number | null
          ok?: boolean
          org_id?: string | null
          signature_prefix?: string
          status_code?: number | null
          target_url: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error_message?: string
          event_type?: string
          id?: string
          is_demo?: boolean
          latency_ms?: number | null
          ok?: boolean
          org_id?: string | null
          signature_prefix?: string
          status_code?: number | null
          target_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_alert: { Args: { _id: string }; Returns: boolean }
      add_demo_person: {
        Args: { _age: number; _name: string; _phone: string; _relation: string }
        Returns: string
      }
      arrive_alert: { Args: { _id: string }; Returns: boolean }
      can_care: { Args: { _sid: string; _uid?: string }; Returns: boolean }
      can_manage_person: { Args: { _sid: string }; Returns: boolean }
      complete_alert: {
        Args: { _id: string; _note?: string }
        Returns: boolean
      }
      console_batch_upsert_seniors: {
        Args: { _rows: Json }
        Returns: {
          inserted_count: number
          updated_count: number
        }[]
      }
      console_census_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          active_alert_created_at: string
          active_alert_id: string
          active_alert_memory_note: string
          active_alert_mood: string
          active_alert_need: string
          active_alert_signals: string[]
          active_alert_status: string
          active_alert_summary: string
          active_alert_volunteer_id: string
          active_alert_volunteer_name: string
          age: number
          amber_red_7d: number
          appointments: string
          avg_global_pct_7d: number
          birthday: string
          calls_7d: number
          family_contact: string
          green_7d: number
          is_demo: boolean
          key_contact_name: string
          key_contact_phone: string
          latest_adherencia: string
          latest_anillo: string
          latest_call_at: string
          latest_call_id: string
          latest_call_status: string
          latest_cita: string
          latest_duracion_seg: number
          latest_global_pct: number
          latest_headline: string
          latest_latencia_seg: number
          latest_nivel_alerta: string
          latest_palabras_resp: number
          latest_riqueza_lexica: number
          latest_summary: string
          latest_tendencia: string
          latest_ucla_score: number
          latest_vocal_estado: string
          latest_yesavage_score: number
          meds: string
          name: string
          neighborhood: string
          notes: string
          phone: string
          prev_global_pct: number
          schedule_active: boolean
          schedule_call_hour: number
          schedule_days: number[]
          schedule_last_error: string
          schedule_last_run_on: string
          senior_id: string
          visits_30d: number
        }[]
      }
      console_cohort_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_schedules: number
          avg_dispatch_min: number
          avg_global_pct_30d: number
          avg_riqueza_lexica_30d: number
          avg_ucla_30d: number
          avg_yesavage_30d: number
          calls_30d: number
          dispatched_active: number
          filter_green_pct: number
          green_calls_30d: number
          med_confirmed_30d: number
          med_evaluated_30d: number
          no_answer_open: number
          open_alerts: number
          paused_schedules: number
          silent_deterioration_count: number
          total_seniors: number
          visits_30d: number
        }[]
      }
      console_dispatch_volunteer: {
        Args: {
          _alert_id: string
          _dispatch_note?: string
          _volunteer_id?: string
          _volunteer_name?: string
        }
        Returns: boolean
      }
      console_get_senior_dossier: {
        Args: { _senior_id: string }
        Returns: Json
      }
      console_list_community_resources: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          category: string
          contact: string
          created_at: string
          description: string
          id: string
          is_demo: boolean
          name: string
          neighborhood: string
          org_id: string | null
          schedule: string
        }[]
        SetofOptions: {
          from: "*"
          to: "community_resources"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      console_list_webhook_deliveries: {
        Args: { _limit?: number }
        Returns: {
          created_at: string
          error_message: string
          event_type: string
          id: string
          latency_ms: number
          ok: boolean
          signature_prefix: string
          status_code: number
          target_url: string
        }[]
      }
      console_log_intervention: {
        Args: {
          _alert_id?: string
          _category?: string
          _details?: string
          _outcome?: string
          _ring?: number
          _senior_id: string
          _title?: string
        }
        Returns: string
      }
      console_my_organization: {
        Args: Record<PropertyKey, never>
        Returns: {
          daily_rate_eur: number
          id: string
          name: string
          neighborhood: string
          sector: string
        }[]
      }
      console_qa_metrics: {
        Args: Record<PropertyKey, never>
        Returns: {
          deterministic_count: number
          false_negative_count: number
          false_positive_count: number
          llm_calls_count: number
          pending_qa_count: number
          precision_pct: number
          simulated_count: number
          total_live_calls: number
          verified_count: number
        }[]
      }
      console_record_webhook_delivery: {
        Args: {
          _error_message?: string
          _event_type: string
          _latency_ms?: number
          _ok?: boolean
          _signature_prefix?: string
          _status_code?: number
          _target_url: string
        }
        Returns: string
      }
      console_reopen_alert: { Args: { _alert_id: string }; Returns: boolean }
      console_submit_call_qa: {
        Args: { _call_id: string; _qa_note?: string; _qa_status: string }
        Returns: boolean
      }
      console_toggle_schedule_pause: {
        Args: { _call_hour?: number; _paused: boolean; _senior_id: string }
        Returns: boolean
      }
      console_update_senior_profile: {
        Args: {
          _age?: number
          _appointments?: string
          _birthday?: string
          _family_contact?: string
          _key_contact_name?: string
          _key_contact_phone?: string
          _meds?: string
          _neighborhood?: string
          _notes?: string
          _phone?: string
          _schedule_active?: boolean
          _schedule_call_hour?: number
          _schedule_days?: number[]
          _senior_id: string
        }
        Returns: boolean
      }
      console_upsert_community_resource: {
        Args: {
          _category?: string
          _contact?: string
          _description?: string
          _name: string
          _neighborhood?: string
          _schedule?: string
        }
        Returns: string
      }
      console_upsert_volunteer: {
        Args: {
          _available?: boolean
          _id?: string
          _name?: string
          _neighborhood?: string
          _phone?: string
        }
        Returns: string
      }
      console_volunteers_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_visits: number
          available: boolean
          completed_30d: number
          id: string
          last_visit_at: string
          name: string
          neighborhood: string
          phone: string
          source: string
        }[]
      }
      demo_people: {
        Args: Record<PropertyKey, never>
        Returns: {
          age: number
          name: string
        }[]
      }
      demo_volunteer: { Args: Record<PropertyKey, never>; Returns: string }
      eligible_alert: {
        Args: {
          _a: Omit<
            Database["public"]["Tables"]["alerts"]["Row"],
            Database["public"]["Tables"]["alerts"]["ComputedFields"]
          >
          _uid: string
        }
        Returns: boolean
      }
      erase_senior_rgpd_data: { Args: { _senior_id: string }; Returns: boolean }
      export_senior_rgpd_data: { Args: { _senior_id: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_console_operator: { Args: { _uid?: string }; Returns: boolean }
      is_ong: { Args: { _uid: string }; Returns: boolean }
      manage_person: {
        Args: {
          _age?: number
          _delete: boolean
          _name?: string
          _phone?: string
          _relation?: string
          _sid: string
        }
        Returns: boolean
      }
      operator_is_demo_scope: { Args: { _uid?: string }; Returns: boolean }
      operator_org_id: { Args: { _uid?: string }; Returns: string }
      person_edit_details: { Args: { _sid: string }; Returns: Json }
      person_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
          relation: string
        }[]
      }
      referral_count: { Args: { _code: string }; Returns: number }
      release_alert: { Args: { _id: string }; Returns: boolean }
      review_person_link: {
        Args: { _approve: boolean; _id: string; _senior: string }
        Returns: boolean
      }
      visible_alerts: {
        Args: { _offset?: number; _senior?: string }
        Returns: {
          accepted_at: string | null
          arrived_at: string | null
          created_at: string
          created_by: string
          duration_min: number
          family_notified: boolean
          id: string
          is_simulated: boolean
          loneliness_score: number | null
          memory_note: string
          mood: string
          need: string
          neighborhood: string
          senior_id: string | null
          senior_name: string
          signals: string[]
          status: string
          summary: string
          transcript: NonNullable<Json>
          trend: string
          updated_at: string
          visit_note: string
          visited_at: string | null
          volunteer_id: string | null
          volunteer_name: string
        }[]
        SetofOptions: {
          from: "*"
          to: "alerts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      visit_allowed: { Args: { _id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin"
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
      app_role: ["admin"],
    },
  },
} as const
