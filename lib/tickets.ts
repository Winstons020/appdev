import { supabase } from '@/lib/supabase';
import type { IssueCategory, Priority, Ticket, TicketStatus, TicketUpdate, UserProfile } from '@/types/database';

export const CATEGORIES: IssueCategory[] = [
  'Air conditioner',
  'Lighting',
  'Plumbing',
  'Electrical',
  'Door / lock',
  'Other',
];
export const PRIORITIES: Priority[] = ['Low', 'Medium', 'High'];
const PHOTO_BUCKET = 'ticket-photos';

export type TicketWithPeople = Ticket & {
  store: { store_name: string; unit_location: string | null } | null;
  reporter: { full_name: string } | null;
  handler: { full_name: string; department: string | null } | null;
};

export type TicketHistoryItem = TicketUpdate & {
  author: { full_name: string; role: UserProfile['role']; department: string | null } | null;
};

export type Technician = Pick<UserProfile, 'user_id' | 'full_name' | 'department'> & { activeJobs: number };

const TICKET_SELECT = `*,
  store:stores(store_name, unit_location),
  reporter:users!maintenance_reports_reported_by_fkey(full_name),
  handler:users!maintenance_reports_handled_by_fkey(full_name, department)`;

// RLS decides which tickets come back: own store, own jobs, or all for staff.
export async function listTickets(): Promise<TicketWithPeople[]> {
  const tickets: TicketWithPeople[] = [];
  const pageSize = 200;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from('maintenance_reports').select(TICKET_SELECT)
      .order('report_id', { ascending: false }).range(offset, offset + pageSize - 1);
    if (error) throw error;
    tickets.push(...data);
    if (data.length < pageSize) return tickets;
  }
}

export async function getTicket(reportId: number): Promise<TicketWithPeople | null> {
  const { data, error } = await supabase
    .from('maintenance_reports')
    .select(TICKET_SELECT)
    .eq('report_id', reportId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getTicketHistory(reportId: number): Promise<TicketHistoryItem[]> {
  const { data, error } = await supabase
    .from('report_updates')
    .select('*, author:users!report_updates_updated_by_fkey(full_name, role, department)')
    .eq('report_id', reportId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function listTechnicians(): Promise<Technician[]> {
  const { data, error } = await supabase
    .from('users')
    .select('user_id, full_name, department')
    .eq('role', 'technician')
    .order('full_name');
  if (error) throw error;
  const reports = await listTickets();
  return data.map(t => ({...t, activeJobs: reports.filter(r => r.handled_by === t.user_id && ['assigned','in_progress','on_hold'].includes(r.status)).length}));
}

// All status changes go through one database function, which checks the rules,
// writes the history row and sends the notifications.
export async function updateTicket(params: {
  reportId: number;
  status: TicketStatus;
  technicianId?: string | null;
  note?: string;
  expectedUpdatedAt: string;
  priority?: Priority;
}): Promise<void> {
  const { error } = await supabase.rpc('update_ticket_workflow', {
    p_priority: params.priority ?? null,
    p_expected_updated_at: params.expectedUpdatedAt,
    p_report_id: params.reportId,
    p_status: params.status,
    p_handled_by: params.technicianId ?? null,
    p_note: params.note?.trim() || null,
  });
  if (error) throw error;
}

export async function sendTenantMessage(reportId: number, note: string): Promise<void> {
  const { error } = await supabase.rpc('send_tenant_message', { p_report_id: reportId, p_note: note.trim() });
  if (error) throw error;
}

export type NewTicket = {
  issue_category: IssueCategory;
  title: string;
  location: string;
  description: string;
  priority: Priority;
};

export async function createTicket(ticket: NewTicket, photoPath: string | null, requestKey: string): Promise<number> {
  const { data, error } = await supabase
    .from('maintenance_reports')
    .insert({
      issue_category: ticket.issue_category,
      title: ticket.title.trim(),
      location: ticket.location.trim(),
      description: ticket.description.trim(),
      priority: ticket.priority,
      photo_url: photoPath,
      request_key: requestKey,
    })
    .select('report_id')
    .single();
  if (error) {
    if (error.code === '23505') {
      const user = await supabase.auth.getUser();
      if (user.error || !user.data.user) throw error;
      const existing = await supabase.from('maintenance_reports').select('report_id').eq('reported_by', user.data.user.id).eq('request_key', requestKey).maybeSingle();
      if (!existing.error && existing.data) return existing.data.report_id;
    }
    throw error;
  }
  return data.report_id;
}

// Photos go into a folder named after the store, which is what the Storage policy checks.
export async function uploadTicketPhoto(storeId: number, jpegBase64: string): Promise<string> {
  const path = `${storeId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
  const bytes = Uint8Array.from(atob(jpegBase64), (c) => c.charCodeAt(0));
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, bytes, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}

// The bucket is private, so photos are shown with a link that expires after one hour.
export async function getPhotoUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export async function completeWithEvidence(reportId:number, expectedUpdatedAt:string, note:string, jpegBase64:string):Promise<void> {
 const {data,error}=await supabase.auth.getUser();
 if(error || !data.user) throw error ?? new Error('Sign in again.');
 const path=`repair/${reportId}/${data.user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
 const bytes=Uint8Array.from(atob(jpegBase64),c=>c.charCodeAt(0));
 const uploaded=await supabase.storage.from(PHOTO_BUCKET).upload(path,bytes,{contentType:'image/jpeg'});
 if(uploaded.error) throw uploaded.error;
 const saved=await supabase.rpc('complete_with_evidence',{p_report_id:reportId,p_expected_updated_at:expectedUpdatedAt,p_note:note.trim(),p_photo:path});
 if(saved.error) throw saved.error;
}
