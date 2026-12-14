// Types for the Supabase database. Written by hand to match
// supabase/migrations exactly. If a migration changes a table, update it here too.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Role = 'tenant' | 'admin' | 'technician' | 'management';
export type IssueCategory = 'Air conditioner' | 'Lighting' | 'Plumbing' | 'Electrical' | 'Door / lock' | 'Other';
export type Priority = 'Low' | 'Medium' | 'High';
export type TicketStatus = 'pending' | 'assigned' | 'in_progress' | 'completed' | 'closed' | 'reopened' | 'on_hold' | 'cancelled';
export type AnnouncementType = 'Important' | 'Event' | 'General';
export type NotificationType = 'status_change' | 'assignment' | 'announcement';

type StoreRow = {
  store_id: number;
  store_name: string;
  category: string | null;
  unit_location: string | null;
  contact_number: string | null;
};

type UserRow = {
  user_id: string;
  store_id: number | null;
  full_name: string;
  email: string;
  role: Role;
  department: string | null;
  created_at: string;
};

type MaintenanceReportRow = {
  report_id: number;
  ticket_number: string;
  request_key: string | null;
  store_id: number;
  reported_by: string;
  handled_by: string | null;
  issue_category: IssueCategory;
  title: string;
  location: string;
  description: string;
  priority: Priority;
  photo_url: string | null;
  repair_photo_url: string | null;
  status: TicketStatus;
  sla_due_at: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  closed_at: string | null;
};

type ReportUpdateRow = {
  update_id: number;
  report_id: number;
  updated_by: string;
  old_status: TicketStatus | null;
  new_status: TicketStatus | null;
  note: string | null;
  created_at: string;
};

type AnnouncementRow = {
  announcement_id: number;
  posted_by: string;
  type: AnnouncementType;
  title: string;
  content: string;
  audience: 'all';
  created_at: string;
};

type NotificationRow = {
  notification_id: number;
  user_id: string;
  report_id: number | null;
  announcement_id: number | null;
  message: string;
  type: NotificationType;
  is_read: boolean;
  created_at: string;
};

export type DashboardStats = {
  open_by_status: Partial<Record<TicketStatus, number>>;
  avg_first_response_hours: number | null;
  avg_completion_hours: number | null;
  sla_breaches: number;
  by_category: { category: IssueCategory; count: number }[];
  repeat_faults: { store_name: string; category: IssueCategory; count: number }[];
};

export type Database = {
  public: {
    Tables: {
      stores: {
        Row: StoreRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      users: {
        Row: UserRow;
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'users_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['store_id'];
          },
        ];
      };
      maintenance_reports: {
        Row: MaintenanceReportRow;
        // Only these columns may be sent. The database fills in the rest.
        Insert: Pick<MaintenanceReportRow, 'issue_category' | 'title' | 'location' | 'description' | 'priority'> & {
          photo_url?: string | null;
          request_key?: string;
        };
        // Status changes go through the update_ticket function, never a direct update.
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'maintenance_reports_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['store_id'];
          },
          {
            foreignKeyName: 'maintenance_reports_reported_by_fkey';
            columns: ['reported_by'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['user_id'];
          },
          {
            foreignKeyName: 'maintenance_reports_handled_by_fkey';
            columns: ['handled_by'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['user_id'];
          },
        ];
      };
      report_updates: {
        Row: ReportUpdateRow;
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'report_updates_report_id_fkey';
            columns: ['report_id'];
            isOneToOne: false;
            referencedRelation: 'maintenance_reports';
            referencedColumns: ['report_id'];
          },
          {
            foreignKeyName: 'report_updates_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['user_id'];
          },
        ];
      };
      announcements: {
        Row: AnnouncementRow;
        Insert: Pick<AnnouncementRow, 'type' | 'title' | 'content'>;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'announcements_posted_by_fkey';
            columns: ['posted_by'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['user_id'];
          },
        ];
      };
      notifications: {
        Row: NotificationRow;
        Insert: never;
        Update: Pick<NotificationRow, 'is_read'>;
        Relationships: [
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['user_id'];
          },
          {
            foreignKeyName: 'notifications_report_id_fkey';
            columns: ['report_id'];
            isOneToOne: false;
            referencedRelation: 'maintenance_reports';
            referencedColumns: ['report_id'];
          },
          {
            foreignKeyName: 'notifications_announcement_id_fkey';
            columns: ['announcement_id'];
            isOneToOne: false;
            referencedRelation: 'announcements';
            referencedColumns: ['announcement_id'];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      update_ticket: {
        Args: { p_report_id: number; p_status: TicketStatus; p_handled_by?: string | null; p_note?: string | null };
        Returns: MaintenanceReportRow;
      };
      update_ticket_checked: {
        Args: { p_report_id: number; p_status: TicketStatus; p_expected_updated_at: string; p_handled_by?: string | null; p_note?: string | null };
        Returns: MaintenanceReportRow;
      };
      send_tenant_message: {
        Args: { p_report_id: number; p_note: string };
        Returns: undefined;
      };
      update_ticket_workflow: {
        Args: { p_report_id: number; p_status: TicketStatus; p_expected_updated_at: string; p_handled_by?: string | null; p_note?: string | null; p_priority?: Priority | null };
        Returns: MaintenanceReportRow;
      };
      complete_with_evidence: { Args: { p_report_id: number; p_expected_updated_at: string; p_note: string; p_photo: string }; Returns: MaintenanceReportRow };
      get_dashboard_stats: {
        Args: Record<string, never>;
        Returns: DashboardStats;
      };
    };
  };
};

export type Store = StoreRow;
export type UserProfile = UserRow;
export type Ticket = MaintenanceReportRow;
export type TicketUpdate = ReportUpdateRow;
export type Announcement = AnnouncementRow;
export type Notification = NotificationRow;
