import { supabase } from '@/lib/supabase';
import type { Announcement, AnnouncementType } from '@/types/database';

export const ANNOUNCEMENT_TYPES: AnnouncementType[] = ['Important', 'Event', 'General'];

export async function listAnnouncements(limit?: number): Promise<Announcement[]> {
  let query = supabase.from('announcements').select('*').order('created_at', { ascending: false });
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

// The database sends a notification to every tenant when this is saved.
export async function postAnnouncement(input: {
  type: AnnouncementType;
  title: string;
  content: string;
}): Promise<void> {
  const { error } = await supabase
    .from('announcements')
    .insert({ type: input.type, title: input.title.trim(), content: input.content.trim() });
  if (error) throw error;
}
