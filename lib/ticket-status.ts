import { statusColors } from '@/theme';
import type { Priority, Role, Ticket, TicketStatus } from '@/types/database';

export const statusLabel: Record<TicketStatus, string> = {
  pending: 'Pending',
  assigned: 'Assigned',
  in_progress: 'In progress',
  completed: 'Completed',
  closed: 'Closed',
  reopened: 'Reopened',
  on_hold: 'On hold',
  cancelled: 'Cancelled',
};

export const statusTone: Record<TicketStatus, keyof typeof statusColors> = {
  pending: 'amber',
  assigned: 'blue',
  in_progress: 'blue',
  completed: 'green',
  closed: 'green',
  reopened: 'red',
  on_hold: 'amber',
  cancelled: 'red',
};

// The design shows three stages. The six database statuses are grouped into them.
export type StatusGroup = 'pending' | 'in_progress' | 'completed';

export const groupLabel: Record<StatusGroup, string> = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Completed',
};

export function statusGroup(status: TicketStatus): StatusGroup {
  if (status === 'pending') return 'pending';
  if (status === 'completed' || status === 'closed' || status === 'cancelled') return 'completed';
  return 'in_progress'; // assigned, in_progress, reopened
}

export const isOpen = (t: Pick<Ticket, 'status'>) => statusGroup(t.status) !== 'completed';

export function isOverdue(t: Pick<Ticket, 'status' | 'sla_due_at'>, now = Date.now()): boolean {
  return isOpen(t) && new Date(t.sla_due_at).getTime() < now;
}

const priorityRank: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };

// Work queue order: overdue first, then High priority, then the oldest.
export function compareByUrgency(a: Ticket, b: Ticket): number {
  const overdue = Number(isOverdue(b)) - Number(isOverdue(a));
  if (overdue) return overdue;
  const priority = priorityRank[a.priority] - priorityRank[b.priority];
  if (priority) return priority;
  return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
}

export const compareByDueTime = (a: Ticket, b: Ticket) =>
  new Date(a.sla_due_at).getTime() - new Date(b.sla_due_at).getTime();

export const compareNewestFirst = (a: Ticket, b: Ticket) =>
  new Date(b.created_at).getTime() - new Date(a.created_at).getTime();

// Status moves each role may make. Same rules as check_report_update() in the database;
// the database is the real check, this only decides which buttons to show.
export function nextStatuses(status: TicketStatus, role: Role): TicketStatus[] {
  if (role === 'admin') {
    if (status === 'pending' || status === 'reopened') return ['assigned', 'cancelled'];
    if (status === 'assigned') return ['in_progress','on_hold','cancelled'];
    if (status === 'in_progress') return ['completed','on_hold','cancelled'];
    if (status === 'on_hold') return ['in_progress','cancelled'];
  }
  if (role === 'technician') {
    if (status === 'assigned') return ['in_progress'];
    if (status === 'in_progress') return ['completed'];
    if (status === 'on_hold') return ['in_progress'];
  }
  if (role === 'tenant' && status === 'completed') return ['closed', 'reopened'];
  return [];
}
