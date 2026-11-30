import type { Href } from 'expo-router';

import { supabase } from '@/lib/supabase';
import type { Notification, Role } from '@/types/database';

// RLS only returns the logged-in user's own notifications.
export async function listNotifications(): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data;
}

export async function countUnread(): Promise<number> {
  const { count, error } = await supabase
    .from('notifications')
    .select('notification_id', { count: 'exact', head: true })
    .eq('is_read', false);
  if (error) throw error;
  return count ?? 0;
}

export async function markRead(notificationIds: number[]): Promise<void> {
  if (notificationIds.length === 0) return;
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .in('notification_id', notificationIds);
  if (error) throw error;
}

export async function markAllRead(type?: Notification['type']): Promise<void> {
  let query = supabase.from('notifications').update({ is_read: true }).eq('is_read', false);
  if (type) query = query.eq('type', type);
  const { error } = await query;
  if (error) throw error;
}

// Where a notification opens, for each role. Used by the list and by browser pop-ups.
export function notificationTarget(notification: Notification, role: Role): Href | null {
  if (notification.announcement_id && role === 'tenant') return '/tenant/news';
  if (!notification.report_id) return null;
  if (role === 'tenant') return `/tenant/tickets/${notification.report_id}`;
  if (role === 'technician') return `/technician/jobs/${notification.report_id}`;
  if (role === 'admin') return `/admin/tickets/${notification.report_id}`;
  return null;
}
