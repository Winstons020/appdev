import { supabase } from '@/lib/supabase';
import type { Announcement, AnnouncementCategory } from '@/types/database';

export const ANNOUNCEMENT_CATEGORIES: AnnouncementCategory[] = [
  'Maintenance',
  'Event & promotion',
  'Safety',
  'Operations',
  'General',
];

export const ANNOUNCEMENTS_PER_PAGE = 10;

type ListOptions = {
  category?: AnnouncementCategory | null;
  search?: string;
  page?: number; // starts at 1
  limit?: number;
};

// Important announcements first, then newest. Search looks in the title and the message.
// Filtering and paging happen in the database, so only one page is downloaded.
export async function listAnnouncements(options: ListOptions = {}): Promise<{ rows: Announcement[]; total: number }> {
  const limit = options.limit ?? ANNOUNCEMENTS_PER_PAGE;
  const page = Math.max(1, options.page ?? 1);
  let query = supabase
    .from('announcements')
    .select('*', { count: 'exact' })
    .order('is_important', { ascending: false })
    .order('created_at', { ascending: false })
    .range((page - 1) * limit, page * limit - 1);

  if (options.category) query = query.eq('category', options.category);
  // Characters with a special meaning in the filter syntax are removed from the search words.
  const words = options.search?.replace(/[%_,()*\\]/g, ' ').trim();
  if (words) query = query.or(`title.ilike.%${words}%,content.ilike.%${words}%`);

  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}

// The database sends a notification to every tenant when this is saved.
export async function postAnnouncement(input: {
  category: AnnouncementCategory;
  isImportant: boolean;
  title: string;
  content: string;
}): Promise<void> {
  const { error } = await supabase.from('announcements').insert({
    category: input.category,
    is_important: input.isImportant,
    title: input.title.trim(),
    content: input.content.trim(),
  });
  if (error) throw error;
}
