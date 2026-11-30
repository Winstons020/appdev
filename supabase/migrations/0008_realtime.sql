-- 0008: Send live changes to the app. RLS still decides who receives what.
alter publication supabase_realtime
  add table public.maintenance_reports, public.report_updates, public.notifications, public.announcements;
