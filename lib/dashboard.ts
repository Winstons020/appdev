import { supabase } from '@/lib/supabase';
import type { DashboardStats } from '@/types/database';

// All numbers are worked out in the database by get_dashboard_stats()
// (supabase/migrations/0007_dashboard.sql), not in the browser.
export async function getDashboardStats(): Promise<DashboardStats> {
  const { data, error } = await supabase.rpc('get_dashboard_stats');
  if (error) throw error;
  return data;
}
