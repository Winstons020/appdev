import { statusColors } from '@/theme';
import type { Priority, Role, Ticket, TicketStatus } from '@/types/database';

// Report flow (see supabase/migrations/0009_qc_status_flow.sql):
//   pending -> approved -> ongoing -> fixed -> complete (by itself, 14 days after fixed)
//                                       fixed -> reopened -> approved ...
export const statusLabel: Record<TicketStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  ongoing: 'Ongoing',
  fixed: 'Fixed',
  complete: 'Complete',
  reopened: 'Reopened',
};

export const statusTone: Record<TicketStatus, keyof typeof statusColors> = {
  pending: 'amber',
  approved: 'blue',
  ongoing: 'blue',
  fixed: 'green',
  complete: 'grey',
  reopened: 'red',
};

// The five steps of the progress bar. "Reopened" sits with Pending: it waits for approval again.
export const STEPS: TicketStatus[] = ['pending', 'approved', 'ongoing', 'fixed', 'complete'];
export const stepOf = (status: TicketStatus): TicketStatus => (status === 'reopened' ? 'pending' : status);

// The days a fixed report waits before it becomes complete by itself. Same as retention_settings().
export const DAYS_FIXED_TO_COMPLETE = 14;

// Still needs work from the mall (not fixed yet).
export const isOpen = (t: Pick<Ticket, 'status'>) => !['fixed', 'complete'].includes(t.status);

export function isOverdue(t: Pick<Ticket, 'status' | 'sla_due_at'>, now = Date.now()): boolean {
  return isOpen(t) && t.sla_due_at !== null && new Date(t.sla_due_at).getTime() < now;
}

const priorityRank: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };
const rank = (p: Priority | null) => (p ? priorityRank[p] : 3);
const time = (iso: string | null) => (iso ? new Date(iso).getTime() : Number.MAX_SAFE_INTEGER);

// Work queue order: overdue first, then High priority, then the earliest wanted date, then the oldest.
export function compareByUrgency(a: Ticket, b: Ticket): number {
  const overdue = Number(isOverdue(b)) - Number(isOverdue(a));
  if (overdue) return overdue;
  const priority = rank(a.priority) - rank(b.priority);
  if (priority) return priority;
  const wish = time(a.suggested_deadline) - time(b.suggested_deadline);
  if (wish) return wish;
  return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
}

export const compareByDueTime = (a: Ticket, b: Ticket) => time(a.sla_due_at) - time(b.sla_due_at);

export const compareNewestFirst = (a: Ticket, b: Ticket) =>
  new Date(b.created_at).getTime() - new Date(a.created_at).getTime();

// Status moves each role may make. Same rules as check_report_update() in the database;
// the database is the real check, this only decides which buttons to show.
export function nextStatuses(status: TicketStatus, role: Role): TicketStatus[] {
  if (role === 'admin') {
    if (status === 'pending' || status === 'reopened') return ['approved'];
    if (status === 'approved') return ['ongoing'];
    if (status === 'ongoing') return ['fixed'];
  }
  if (role === 'technician') {
    if (status === 'approved') return ['ongoing'];
    if (status === 'ongoing') return ['fixed'];
  }
  if (role === 'tenant' && status === 'fixed') return ['reopened'];
  return [];
}
