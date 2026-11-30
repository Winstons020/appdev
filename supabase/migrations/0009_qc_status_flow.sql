-- 0009: Changes after QC feedback.
--
-- 1. New ticket flow:
--      pending -> approved -> ongoing -> fixed -> complete (automatic, 14 days after fixed)
--                                          fixed -> reopened -> approved ...
--    "approved" means Tenant Relations checked the report, set the priority and chose a technician.
-- 2. Stores no longer choose the priority. They give a suggested deadline; the admin sets
--    (and can later change) the priority, which sets the SLA target time.
-- 3. Announcements get a real category plus an "important" flag.
-- 4. A daily job completes fixed tickets after 14 days and deletes complete tickets and
--    announcements 30 days later, so old data does not pile up.

-- Everything below runs as one unit: if any step fails, nothing is changed.
begin;

-- ---------------------------------------------------------------- tickets
alter table public.maintenance_reports drop constraint maintenance_reports_status_check;

-- Old status names -> new ones (for databases that already have data).
-- The ticket triggers are paused so this renaming is not treated as a status move.
alter table public.maintenance_reports disable trigger user;
update public.maintenance_reports set status = case status
  when 'assigned'    then 'approved'
  when 'in_progress' then 'ongoing'
  when 'completed'   then 'fixed'
  when 'closed'      then 'complete'
  else status
end;
update public.report_updates set
  old_status = case old_status when 'assigned' then 'approved' when 'in_progress' then 'ongoing'
                 when 'completed' then 'fixed' when 'closed' then 'complete' else old_status end,
  new_status = case new_status when 'assigned' then 'approved' when 'in_progress' then 'ongoing'
                 when 'completed' then 'fixed' when 'closed' then 'complete' else new_status end;
alter table public.maintenance_reports enable trigger user;

alter table public.maintenance_reports
  add constraint maintenance_reports_status_check
  check (status in ('pending', 'approved', 'ongoing', 'fixed', 'complete', 'reopened'));

-- completed_at now means "fixed", closed_at now means "complete".
alter table public.maintenance_reports rename column completed_at to fixed_at;
alter table public.maintenance_reports rename column closed_at to completed_at;

-- Priority and SLA target are set by the admin when approving, so they start empty.
alter table public.maintenance_reports alter column priority drop not null;
alter table public.maintenance_reports alter column sla_due_at drop not null;

-- When the store would like it fixed by. Only a wish; the SLA target comes from the priority.
alter table public.maintenance_reports add column suggested_deadline timestamptz;

-- History rows written by the daily job have no user, and priority changes are recorded too.
alter table public.report_updates alter column updated_by drop not null;
alter table public.report_updates add column new_priority text
  check (new_priority is null or new_priority in ('Low', 'Medium', 'High'));

-- ---------------------------------------------------------------- announcements
alter table public.announcements add column category text not null default 'General'
  check (category in ('Maintenance', 'Event & promotion', 'Safety', 'Operations', 'General'));
alter table public.announcements add column is_important boolean not null default false;
update public.announcements set
  is_important = (type = 'Important'),
  category = case type when 'Event' then 'Event & promotion' else 'General' end;
alter table public.announcements drop column type;

create index announcements_list_idx on public.announcements (is_important desc, created_at desc);

-- ---------------------------------------------------------------- column rights
revoke insert, update on public.maintenance_reports from authenticated;
grant insert (issue_category, title, location, description, suggested_deadline, photo_url)
  on public.maintenance_reports to authenticated;
-- Who may change what is checked by check_report_update() below.
grant update (status, handled_by, priority) on public.maintenance_reports to authenticated;

revoke insert on public.announcements from authenticated;
grant insert (category, is_important, title, content, audience) on public.announcements to authenticated;

-- ---------------------------------------------------------------- rules
create or replace function public.prepare_new_report()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.reported_by  := auth.uid();
  new.store_id     := public.my_store_id();
  new.status       := 'pending';
  new.handled_by   := null;
  new.priority     := null;   -- set by the admin when approving
  new.sla_due_at   := null;
  new.created_at   := now();
  new.updated_at   := now();
  new.fixed_at     := null;
  new.completed_at := null;

  if new.suggested_deadline is not null and new.suggested_deadline < now() - interval '1 day' then
    raise exception 'The suggested deadline cannot be in the past.';
  end if;

  if new.photo_url is not null and new.photo_url not like new.store_id::text || '/%' then
    raise exception 'The photo must be uploaded to your own store folder.';
  end if;

  return new;
end;
$$;

-- Allowed moves:
--   pending/reopened -> approved   admin only, needs a technician and a priority
--   approved -> ongoing -> fixed   admin or the assigned technician
--   fixed -> reopened              the store, with a note, during the 14 days
--   fixed -> complete              the daily job only (no logged-in user)
create or replace function public.check_report_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  -- No logged-in user means the database itself (the daily job) is making the change.
  v_role text := case when auth.uid() is null then 'system' else coalesce(public.my_role(), 'none') end;
  v_note text := nullif(btrim(current_setting('app.update_note', true)), '');
  v_is_assigned_tech boolean := v_role = 'technician' and old.handled_by = v_uid;
begin
  if (new.store_id, new.reported_by, new.issue_category, new.title, new.location, new.description,
      new.suggested_deadline, new.photo_url, new.created_at)
     is distinct from
     (old.store_id, old.reported_by, old.issue_category, old.title, old.location, old.description,
      old.suggested_deadline, old.photo_url, old.created_at) then
    raise exception 'Only the status, technician and priority of a ticket can be changed.';
  end if;

  if new.status is distinct from old.status then
    if old.status in ('pending', 'reopened') and new.status = 'approved' then
      if v_role <> 'admin' then
        raise exception 'Only Tenant Relations can approve a report.';
      end if;
    elsif (old.status = 'approved' and new.status = 'ongoing')
       or (old.status = 'ongoing' and new.status = 'fixed') then
      if not (v_role = 'admin' or v_is_assigned_tech) then
        raise exception 'Only Tenant Relations or the assigned technician can update this job.';
      end if;
    elsif old.status = 'fixed' and new.status = 'reopened' then
      if not (v_role = 'tenant' and old.store_id = public.my_store_id()) then
        raise exception 'Only the store that reported the problem can reopen it.';
      end if;
      if v_note is null then
        raise exception 'Please write what is still wrong.';
      end if;
    elsif old.status = 'fixed' and new.status = 'complete' then
      if v_role <> 'system' then
        raise exception 'Reports become complete by themselves 14 days after they are fixed.';
      end if;
    else
      raise exception 'A report cannot move from % to %.', old.status, new.status;
    end if;
  elsif v_role not in ('admin', 'system') and not v_is_assigned_tech then
    raise exception 'You cannot update this report.';
  end if;

  if new.priority is distinct from old.priority then
    if v_role <> 'admin' then
      raise exception 'Only Tenant Relations can set the priority.';
    end if;
    if new.status in ('fixed', 'complete') then
      raise exception 'The priority cannot be changed after the job is fixed.';
    end if;
    if new.priority is null then
      raise exception 'Choose a priority.';
    end if;
  end if;

  if new.handled_by is distinct from old.handled_by then
    if v_role <> 'admin' then
      raise exception 'Only Tenant Relations can choose the technician.';
    end if;
    if new.status not in ('approved', 'ongoing') then
      raise exception 'A technician can only be set on an approved or ongoing report.';
    end if;
  end if;

  if new.status = 'approved' then
    if new.priority is null then
      raise exception 'Set the priority before approving.';
    end if;
    if not exists (select 1 from public.users u where u.user_id = new.handled_by and u.role = 'technician') then
      raise exception 'Choose a technician before approving.';
    end if;
  end if;

  -- The SLA target follows the priority, counted from when the store sent the report.
  if new.priority is distinct from old.priority then
    new.sla_due_at := new.created_at + make_interval(hours => public.sla_hours(new.priority));
  end if;

  new.updated_at := now();
  if new.status = 'fixed' and old.status <> 'fixed' then
    new.fixed_at := now();
  elsif new.status = 'complete' and old.status <> 'complete' then
    new.completed_at := now();
  elsif new.status = 'reopened' then
    new.fixed_at := null;
  end if;

  return new;
end;
$$;

create or replace function public.log_report_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_role text := case when auth.uid() is null then 'system' else coalesce(public.my_role(), 'none') end;
  v_note text := nullif(btrim(current_setting('app.update_note', true)), '');
  v_priority_changed boolean := new.priority is distinct from old.priority;
  v_status_changed boolean := new.status is distinct from old.status;
  v_label text := case new.status
    when 'pending' then 'pending' when 'approved' then 'approved' when 'ongoing' then 'ongoing'
    when 'fixed' then 'fixed' when 'complete' then 'complete' when 'reopened' then 'reopened'
  end;
begin
  if not v_status_changed and not v_priority_changed
     and new.handled_by is not distinct from old.handled_by and v_note is null then
    return new;
  end if;

  insert into public.report_updates (report_id, updated_by, old_status, new_status, note, new_priority)
  values (new.report_id, v_uid, old.status, new.status, v_note,
          case when v_priority_changed then new.priority end);

  -- Tell the store about status changes and messages, unless the store made the change.
  -- Priority is internal to the mall, so a priority-only change is not sent to the store.
  if v_role <> 'tenant' and (v_status_changed or v_note is not null) then
    insert into public.notifications (user_id, report_id, message, type)
    values (
      new.reported_by, new.report_id,
      case when v_status_changed
        then new.ticket_number || ' is now ' || v_label || ': ' || new.title
        else 'New message on ' || new.ticket_number || ': ' || v_note
      end,
      'status_change'
    );
  end if;

  -- Tell the technician when they get a job.
  if new.handled_by is not null and new.status = 'approved'
     and (new.handled_by is distinct from old.handled_by or old.status in ('pending', 'reopened')) then
    insert into public.notifications (user_id, report_id, message, type)
    values (new.handled_by, new.report_id, 'New job ' || new.ticket_number || ': ' || new.title, 'assignment');
  end if;

  -- Reopened: tell the technician and every admin.
  if new.status = 'reopened' then
    insert into public.notifications (user_id, report_id, message, type)
    select u.user_id, new.report_id,
           new.ticket_number || ' was reopened by the store: ' || coalesce(v_note, new.title),
           'status_change'
    from public.users u
    where u.role = 'admin' or u.user_id = new.handled_by;
  end if;

  return new;
end;
$$;

drop function public.update_ticket(bigint, text, uuid, text);

create function public.update_ticket(
  p_report_id  bigint,
  p_status     text,
  p_handled_by uuid default null,
  p_note       text default null,
  p_priority   text default null
)
returns public.maintenance_reports
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.maintenance_reports;
begin
  perform set_config('app.update_note', coalesce(p_note, ''), true);

  update public.maintenance_reports
     set status     = p_status,
         handled_by = coalesce(p_handled_by, handled_by),
         priority   = coalesce(p_priority, priority)
   where report_id = p_report_id
  returning * into v_row;

  if not found then
    raise exception 'Report not found, or you are not allowed to change it.';
  end if;
  return v_row;
end;
$$;

revoke execute on function public.update_ticket(bigint, text, uuid, text, text) from anon;

-- ---------------------------------------------------------------- RLS
drop policy "Tenants confirm or reopen their completed tickets" on public.maintenance_reports;

create policy "Tenants reopen their fixed tickets"
  on public.maintenance_reports for update to authenticated
  using (public.my_role() = 'tenant' and store_id = public.my_store_id() and status = 'fixed')
  with check (store_id = public.my_store_id() and status = 'reopened');

-- ---------------------------------------------------------------- daily clean-up
-- Numbers in one place, so they are easy to change.
create function public.retention_settings(out fixed_to_complete interval, out keep_after_done interval)
language sql
immutable
as $$
  select interval '14 days', interval '30 days'
$$;

-- Runs every day (see the pg_cron schedule below). It runs as the database owner,
-- so the status rules treat it as "system".
create function public.run_daily_cleanup()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings record;
  v_old_tickets bigint[];
begin
  select * into v_settings from public.retention_settings();

  -- 1. Fixed for 14 days with no complaint -> complete.
  update public.maintenance_reports
     set status = 'complete'
   where status = 'fixed' and fixed_at < now() - v_settings.fixed_to_complete;

  -- 2. Complete for 30 days -> delete the ticket with its history and notifications.
  --    (Photo files stay in Storage; Supabase does not allow deleting them from SQL.)
  select coalesce(array_agg(report_id), '{}') into v_old_tickets
    from public.maintenance_reports
   where status = 'complete' and completed_at < now() - v_settings.keep_after_done;
  delete from public.notifications where report_id = any (v_old_tickets);
  delete from public.report_updates where report_id = any (v_old_tickets);
  delete from public.maintenance_reports where report_id = any (v_old_tickets);

  -- 3. Announcements older than 30 days.
  delete from public.notifications
   where announcement_id in (select announcement_id from public.announcements
                              where created_at < now() - v_settings.keep_after_done);
  delete from public.announcements where created_at < now() - v_settings.keep_after_done;
end;
$$;

revoke execute on function public.run_daily_cleanup() from public, anon, authenticated;

-- Schedule it with pg_cron (built into Supabase) at 20:00 UTC = 03:00 in Jakarta.
-- Skipped on a database without pg_cron, such as the plain Postgres used for local tests.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('tenantcare-daily-cleanup', '0 20 * * *', 'select public.run_daily_cleanup()');
  end if;
end;
$$;

-- ---------------------------------------------------------------- dashboard
-- Definitions (last 30 days, by ticket created_at):
--   first response = time from sent to approved
--   time to fix    = time from sent to fixed
--   SLA breach     = has a target, and was fixed after it or is still not fixed past it
create or replace function public.get_dashboard_stats()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_since timestamptz := now() - interval '30 days';
  v_result jsonb;
begin
  if coalesce(public.my_role(), 'none') not in ('admin', 'management') then
    raise exception 'Only management can view the dashboard.';
  end if;

  with recent as (
    select * from public.maintenance_reports where created_at >= v_since
  ),
  first_response as (
    select r.report_id, min(u.created_at) - r.created_at as wait
    from recent r
    join public.report_updates u on u.report_id = r.report_id and u.old_status = 'pending'
    group by r.report_id, r.created_at
  )
  select jsonb_build_object(
    'open_by_status', (
      select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
      from (select status, count(*) n from public.maintenance_reports
            where status <> 'complete' group by status) s),
    'avg_first_response_hours', (
      select round((extract(epoch from avg(wait)) / 3600)::numeric, 1) from first_response),
    'avg_completion_hours', (
      select round((extract(epoch from avg(fixed_at - created_at)) / 3600)::numeric, 1)
      from recent where fixed_at is not null),
    'sla_breaches', (
      select count(*) from recent
       where sla_due_at is not null and coalesce(fixed_at, now()) > sla_due_at),
    'by_category', (
      select coalesce(jsonb_agg(jsonb_build_object('category', issue_category, 'count', n)
                                order by n desc), '[]'::jsonb)
      from (select issue_category, count(*) n from recent group by issue_category) c),
    'repeat_faults', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'store_name', s.store_name, 'category', f.issue_category, 'count', f.n)
               order by f.n desc), '[]'::jsonb)
      from (select store_id, issue_category, count(*) n from recent
            group by store_id, issue_category having count(*) >= 3) f
      join public.stores s on s.store_id = f.store_id)
  ) into v_result;
  return v_result;
end;
$$;

commit;
