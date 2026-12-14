create policy "Technicians read own pending evidence" on storage.objects for select to authenticated using (bucket_id='ticket-photos' and public.my_role()='technician' and (storage.foldername(name))[1]='repair' and (storage.foldername(name))[3]=auth.uid()::text and exists(select 1 from public.maintenance_reports r where r.report_id::text=(storage.foldername(name))[2] and r.handled_by=auth.uid() and r.status='in_progress'));
create or replace function public.check_report_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_role text := coalesce(public.my_role(), 'none');
  v_uid  uuid := auth.uid();
  v_note text := nullif(btrim(current_setting('app.update_note', true)), '');
  v_is_assigned_tech boolean := v_role = 'technician' and coalesce(old.handled_by = v_uid,false);
begin
  -- Only status and handled_by may change. Column privileges already block
  -- the rest; this is a second guard.
  if (new.store_id, new.reported_by, new.issue_category, new.title, new.location,
      new.description, new.photo_url, new.created_at)
     is distinct from
     (old.store_id, old.reported_by, old.issue_category, old.title, old.location,
      old.description, old.photo_url, old.created_at) then
    raise exception 'Only the status and the assigned technician of a ticket can be changed.';
  end if;

  if new.priority is distinct from old.priority then
    if v_role <> 'admin' or old.status in ('closed','cancelled','completed') or coalesce(char_length(v_note),0) < 3 then
      raise exception 'Only helpdesk can change active ticket priority, with a reason.';
    end if;
    new.sla_due_at := least(old.sla_due_at, old.created_at + make_interval(hours => public.sla_hours(new.priority)));
  elsif new.sla_due_at is distinct from old.sla_due_at then
    raise exception 'Target time cannot be changed directly.';
  end if;

  if new.repair_photo_url is distinct from old.repair_photo_url then
    if not coalesce(v_is_assigned_tech and old.status='in_progress' and new.status='completed' and new.repair_photo_url like 'repair/' || old.report_id::text || '/' || v_uid::text || '/%' and exists (select 1 from storage.objects o where o.bucket_id='ticket-photos' and o.name=new.repair_photo_url),false) then
      raise exception 'Invalid repair photo change.';
    end if;
  end if;
  -- Status move
  if new.status is distinct from old.status then
    if new.status = 'cancelled' and old.status in ('pending','assigned','in_progress','on_hold','reopened') then
      if not (v_role = 'admin' or (v_role = 'tenant' and old.status = 'pending' and old.store_id = public.my_store_id())) or coalesce(char_length(v_note),0) < 3 then
        raise exception 'Cancellation requires authorization and a reason.';
      end if;
    elsif (old.status in ('assigned','in_progress') and new.status = 'on_hold')
       or (old.status = 'on_hold' and new.status = 'in_progress') then
      if not (v_role = 'admin' or v_is_assigned_tech) or coalesce(char_length(v_note),0) < 3 then
        raise exception 'Explain the hold or resumption.';
      end if;
    elsif old.status in ('pending', 'reopened') and new.status = 'assigned' then
      if v_role <> 'admin' then
        raise exception 'Only the helpdesk can assign a ticket.';
      end if;
    elsif (old.status = 'assigned' and new.status = 'in_progress')
       or (old.status = 'in_progress' and new.status = 'completed') then
      if not (v_role = 'admin' or v_is_assigned_tech) then
        raise exception 'Only the helpdesk or the assigned technician can update this ticket.';
      end if;
    elsif old.status = 'completed' and new.status in ('closed', 'reopened') then
      if not (v_role = 'tenant' and old.store_id = public.my_store_id()) then
        raise exception 'Only the store that reported the problem can confirm or reopen it.';
      end if;
      if new.status = 'reopened' and v_note is null then
        raise exception 'Please write why the problem is not fixed.';
      end if;
    else
      raise exception 'A ticket cannot move from % to %.', old.status, new.status;
    end if;
  elsif not (v_role = 'admin' or v_is_assigned_tech) then
    -- Same status, only a note: helpdesk or assigned technician only.
    raise exception 'You cannot update this ticket.';
  end if;

  -- Technician assignment
  if new.handled_by is distinct from old.handled_by then
    if v_role <> 'admin' then
      raise exception 'Only the helpdesk can choose the technician.';
    end if;
    if new.status not in ('assigned', 'in_progress', 'on_hold') then
      raise exception 'A technician can only be set on an assigned or in-progress ticket.';
    end if;
  end if;

  if new.status in ('assigned', 'in_progress', 'on_hold') and not exists (
    select 1 from public.users u where u.user_id = new.handled_by and u.role = 'technician'
  ) then
    raise exception 'Choose a technician before assigning the ticket.';
  end if;

  -- Timestamps
  new.updated_at := clock_timestamp();
  if new.status = 'completed' and old.status <> 'completed' then
    new.completed_at := now();
  elsif new.status = 'closed' and old.status <> 'closed' then
    new.closed_at := now();
  elsif new.status = 'reopened' and old.status <> 'reopened' then
    new.completed_at := null;
    new.repair_photo_url := null;
  end if;

  return new;
end;
$$;




create extension if not exists pg_cron with schema pg_catalog;
create schema if not exists tenantcare_private;
revoke all on schema tenantcare_private from public,anon,authenticated;
create table tenantcare_private.reminder_log (
 report_id bigint not null references public.maintenance_reports(report_id),
 user_id uuid not null references public.users(user_id),
 kind text not null, milestone timestamptz not null,
 primary key(report_id,user_id,kind,milestone)
);
alter table tenantcare_private.reminder_log enable row level security;
create function tenantcare_private.send_reminders() returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
with candidates as (
 select r.report_id,u.user_id,r.sla_due_at as milestone,
 case when r.sla_due_at<=now() then 'overdue' else 'due_soon' end as kind,
 r.ticket_number,r.title
 from public.maintenance_reports r join public.users u on u.role='admin' or u.user_id=r.handled_by or (u.role='management' and r.sla_due_at<=now())
 where r.status in ('pending','assigned','in_progress','on_hold','reopened') and r.sla_due_at<=now()+interval '1 hour'
 union all
 select r.report_id,u.user_id,r.completed_at,'confirm',r.ticket_number,r.title
 from public.maintenance_reports r join public.users u on (u.role='tenant' and u.store_id=r.store_id) or u.role='admin'
 where r.status='completed' and r.completed_at<=now()-interval '24 hours'
), added as (
 insert into tenantcare_private.reminder_log(report_id,user_id,kind,milestone)
 select report_id,user_id,kind,milestone from candidates on conflict do nothing returning *
)
insert into public.notifications(user_id,report_id,message,type)
select a.user_id,a.report_id,case a.kind when 'overdue' then 'SLA overdue: ' when 'due_soon' then 'SLA due within one hour: ' else 'Awaiting tenant confirmation: ' end || c.ticket_number || ' - ' || c.title,'status_change'
from added a join candidates c using(report_id,user_id,kind,milestone);
get diagnostics n=row_count; return n;
end; $$;
revoke all on function tenantcare_private.send_reminders() from public,anon,authenticated;
select cron.schedule('tenantcare-reminders','*/15 * * * *','select tenantcare_private.send_reminders()');
