-- Removes ALL tickets, announcements, notifications, stores and demo logins,
-- so you can run seed.sql again and start the demo from clean data.
--
-- Run it in the Supabase SQL Editor, then run supabase/seed.sql.
-- Use it before a presentation, or after testing has added extra tickets.
-- Uploaded photos stay in Storage; they are harmless and can be deleted in
-- Storage > ticket-photos if you want.

begin;

truncate public.notifications,
         public.report_updates,
         public.announcements,
         public.maintenance_reports,
         public.users,
         public.stores
  restart identity;

-- The demo logins (see the README). Real staff accounts on other domains are kept.
delete from auth.users
where email like '%@uniqlo-bsd.co.id'
   or email like '%@gramedia-bsd.co.id'
   or email like '%@sushitei-bsd.co.id'
   or email like '%@aeonmall-bsd.co.id';

commit;
