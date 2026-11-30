-- 0005: Row Level Security. Every table is locked down, then opened only as
-- far as each role needs.

alter table public.stores              enable row level security;
alter table public.users               enable row level security;
alter table public.maintenance_reports enable row level security;
alter table public.report_updates      enable row level security;
alter table public.announcements       enable row level security;
alter table public.notifications       enable row level security;

-- Supabase gives anon and authenticated full table rights by default. Take
-- them away and give back only what the app needs. Logged-out users get nothing.
revoke all on public.stores, public.users, public.maintenance_reports,
              public.report_updates, public.announcements, public.notifications
  from anon, authenticated;

grant select on public.stores, public.users, public.maintenance_reports,
                public.report_updates, public.announcements, public.notifications
  to authenticated;

-- Column-level rights: tenants send only these fields; the trigger fills the rest.
grant insert (issue_category, title, location, description, priority, photo_url)
  on public.maintenance_reports to authenticated;
-- Only status and technician can ever be changed. No DELETE is granted anywhere.
grant update (status, handled_by) on public.maintenance_reports to authenticated;
grant insert (type, title, content, audience) on public.announcements to authenticated;
grant update (is_read) on public.notifications to authenticated;

revoke execute on function public.my_role(), public.my_store_id() from anon;
revoke execute on function public.update_ticket(bigint, text, uuid, text) from anon;

-- stores
create policy "Logged-in users can read stores"
  on public.stores for select to authenticated
  using (true);

-- users (no insert, update or delete policy: accounts and roles are managed
-- by staff in the Supabase dashboard, never from the app)
create policy "Users can read their own profile"
  on public.users for select to authenticated
  using (user_id = auth.uid());

create policy "Everyone can read staff names"
  on public.users for select to authenticated
  using (role <> 'tenant');

create policy "Staff can read all profiles"
  on public.users for select to authenticated
  using (public.my_role() in ('admin', 'technician', 'management'));

-- maintenance_reports: select
create policy "Tenants read their store's tickets"
  on public.maintenance_reports for select to authenticated
  using (public.my_role() = 'tenant' and store_id = public.my_store_id());

create policy "Technicians read tickets assigned to them"
  on public.maintenance_reports for select to authenticated
  using (public.my_role() = 'technician' and handled_by = auth.uid());

create policy "Admin and management read all tickets"
  on public.maintenance_reports for select to authenticated
  using (public.my_role() in ('admin', 'management'));

-- maintenance_reports: insert
create policy "Tenants create tickets for their own store"
  on public.maintenance_reports for insert to authenticated
  with check (
    public.my_role() = 'tenant'
    and store_id = public.my_store_id()
    and reported_by = auth.uid()
  );

-- maintenance_reports: update (which status moves are allowed is checked
-- by the check_report_update trigger)
create policy "Admin updates any ticket"
  on public.maintenance_reports for update to authenticated
  using (public.my_role() = 'admin')
  with check (public.my_role() = 'admin');

create policy "Technicians update their own jobs"
  on public.maintenance_reports for update to authenticated
  using (public.my_role() = 'technician' and handled_by = auth.uid())
  with check (public.my_role() = 'technician' and handled_by = auth.uid());

create policy "Tenants confirm or reopen their completed tickets"
  on public.maintenance_reports for update to authenticated
  using (public.my_role() = 'tenant' and store_id = public.my_store_id() and status = 'completed')
  with check (store_id = public.my_store_id() and status in ('closed', 'reopened'));

-- report_updates: you see the history of any ticket you can see.
create policy "Read history of visible tickets"
  on public.report_updates for select to authenticated
  using (exists (
    select 1 from public.maintenance_reports r where r.report_id = report_updates.report_id
  ));

-- announcements
create policy "Logged-in users read announcements"
  on public.announcements for select to authenticated
  using (true);

create policy "Admin posts announcements"
  on public.announcements for insert to authenticated
  with check (public.my_role() = 'admin' and posted_by = auth.uid());

-- notifications
create policy "Users read their own notifications"
  on public.notifications for select to authenticated
  using (user_id = auth.uid());

create policy "Users mark their own notifications as read"
  on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
