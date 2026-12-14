-- Explicit exception paths; cancellation preserves audit history.
alter table public.maintenance_reports drop constraint maintenance_reports_status_check;
alter table public.maintenance_reports add constraint maintenance_reports_status_check
check (status in ('pending','assigned','in_progress','completed','closed','reopened','on_hold','cancelled'));
drop policy "Tenants confirm or reopen their completed tickets" on public.maintenance_reports;
create policy "Tenants confirm reopen or cancel pending tickets" on public.maintenance_reports for update to authenticated
using (public.my_role()='tenant' and store_id=public.my_store_id() and status in ('pending','completed'))
with check (public.my_role()='tenant' and store_id=public.my_store_id() and status in ('closed','reopened','cancelled'));
grant update(priority) on public.maintenance_reports to authenticated;
create or replace function public.check_report_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_role text := coalesce(public.my_role(), 'none');
  v_uid  uuid := auth.uid();
  v_note text := nullif(btrim(current_setting('app.update_note', true)), '');
  v_is_assigned_tech boolean := v_role = 'technician' and old.handled_by = v_uid;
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
  v_note text := nullif(btrim(current_setting('app.update_note', true)), '');
  v_label text := case new.status
    when 'pending'     then 'Pending'
    when 'assigned'    then 'Assigned'
    when 'in_progress' then 'In progress'
    when 'completed'   then 'Completed'
    when 'closed'      then 'Closed'
    when 'reopened'    then 'Reopened'
    when 'on_hold' then 'On hold'
    when 'cancelled' then 'Cancelled'
  end;
begin
  if new.status is not distinct from old.status
     and new.handled_by is not distinct from old.handled_by
     and new.priority is not distinct from old.priority
     and v_note is null then
    return new;
  end if;

  insert into public.report_updates (report_id, updated_by, old_status, new_status, note)
  values (new.report_id, v_uid, old.status, new.status, case when new.priority is distinct from old.priority then left('Priority ' || old.priority || ' → ' || new.priority || ': ' || coalesce(v_note,''),500) else v_note end);

  -- Tell the tenant, unless the tenant made this change.
  if public.my_role() <> 'tenant' then
    insert into public.notifications (user_id, report_id, message, type)
    select u.user_id, new.report_id,
      case when new.status is distinct from old.status
        then new.ticket_number || ' is now ' || lower(v_label) || ': ' || new.title
        else 'New message on ' || new.ticket_number || ': ' || coalesce(v_note, new.title)
      end,
      'status_change'
    from public.users u where u.role = 'tenant' and u.store_id = new.store_id;
  end if;

  -- Tell the technician when they get a job.
  if new.handled_by is not null
     and (new.handled_by is distinct from old.handled_by or old.status = 'reopened') then
    insert into public.notifications (user_id, report_id, message, type)
    values (new.handled_by, new.report_id,
            'New job ' || new.ticket_number || ': ' || new.title, 'assignment');
  end if;

  -- Reopened: tell the technician and every admin.
  if new.status in ('reopened','cancelled','on_hold') and new.status is distinct from old.status then
    insert into public.notifications (user_id, report_id, message, type)
    select u.user_id, new.report_id,
           new.ticket_number || ' is now ' || lower(v_label) || ': ' || coalesce(v_note, new.title),
           'status_change'
    from public.users u
    where u.role = 'admin' or u.user_id = new.handled_by;
  end if;

  return new;
end;
$$;


create or replace function public.send_tenant_message(p_report_id bigint, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_report public.maintenance_reports; v_note text := btrim(coalesce(p_note,''));
begin
  if coalesce(public.my_role(),'none') <> 'tenant' or auth.uid() is null then
    raise exception 'Only tenants can use this action.';
  end if;
  if char_length(v_note) not between 3 and 500 then
    raise exception 'Write a message between 3 and 500 characters.';
  end if;
  select * into v_report from public.maintenance_reports
   where report_id = p_report_id and store_id = public.my_store_id() for update;
  if not found or v_report.status in ('closed','cancelled') then
    raise exception 'This report is closed or unavailable.';
  end if;
  insert into public.report_updates(report_id,updated_by,old_status,new_status,note)
  values(p_report_id,auth.uid(),v_report.status,v_report.status,v_note);
  insert into public.notifications(user_id,report_id,message,type)
  select user_id,p_report_id,'Tenant message on ' || v_report.ticket_number || ': ' || v_note,'status_change'
  from public.users where role = 'admin' or user_id = v_report.handled_by;
end;
$$;
revoke execute on function public.send_tenant_message(bigint,text) from public, anon;
grant execute on function public.send_tenant_message(bigint,text) to authenticated;

-- 0007: Numbers for the management dashboard, worked out in one query.
-- Definitions (last 30 days, by ticket created_at):
--   first response = time from created to the first move out of "pending"
--   completion     = time from created to completed_at
--   SLA breach     = finished after sla_due_at, or still open past sla_due_at
--   repeat fault   = same store and category 3 or more times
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
    join public.report_updates u on u.report_id = r.report_id and u.old_status = 'pending' and u.new_status = 'assigned'
    group by r.report_id, r.created_at
  )
  select jsonb_build_object(
    'open_by_status', (
      select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
      from (select status, count(*) n from public.maintenance_reports
            where status not in ('closed','cancelled') group by status) s
    ),
    'avg_first_response_hours', (
      select round((extract(epoch from avg(wait)) / 3600)::numeric, 1) from first_response
    ),
    'avg_completion_hours', (
      select round((extract(epoch from avg(completed_at - created_at)) / 3600)::numeric, 1)
      from recent where completed_at is not null
    ),
    'sla_breaches', (
      select count(*) from recent where status <> 'cancelled' and coalesce(completed_at, now()) > sla_due_at
    ),
    'by_category', (
      select coalesce(jsonb_agg(jsonb_build_object('category', issue_category, 'count', n)
                                order by n desc), '[]'::jsonb)
      from (select issue_category, count(*) n from recent group by issue_category) c
    ),
    'repeat_faults', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'store_name', s.store_name, 'category', f.issue_category, 'count', f.n)
               order by f.n desc), '[]'::jsonb)
      from (select store_id, issue_category, count(*) n from recent
            group by store_id, issue_category having count(*) >= 3) f
      join public.stores s on s.store_id = f.store_id
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke execute on function public.get_dashboard_stats() from public, anon;
grant execute on function public.get_dashboard_stats() to authenticated;


create function public.update_ticket_workflow(
  p_report_id bigint, p_status text, p_expected_updated_at timestamptz,
  p_handled_by uuid default null, p_note text default null, p_priority text default null
) returns public.maintenance_reports
language plpgsql security invoker set search_path = '' as $$
declare v_row public.maintenance_reports;
begin
  perform set_config('app.update_note',coalesce(p_note,''),true);
  update public.maintenance_reports set status=p_status, handled_by=coalesce(p_handled_by,handled_by),
    priority=coalesce(p_priority,priority)
  where report_id=p_report_id and updated_at=p_expected_updated_at returning * into v_row;
  if not found then raise exception 'Report changed or is unavailable. Refresh before saving.'; end if;
  return v_row;
end;
$$;
revoke execute on function public.update_ticket_workflow(bigint,text,timestamptz,uuid,text,text) from public,anon;
grant execute on function public.update_ticket_workflow(bigint,text,timestamptz,uuid,text,text) to authenticated;
