-- Apply after 0008. Notify helpdesk on new reports, validate reassignment, preserve closure timestamps.
create or replace function public.log_new_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.report_updates (report_id, updated_by, old_status, new_status)
  values (new.report_id, new.reported_by, null, 'pending');
  insert into public.notifications (user_id, report_id, message, type)
  select u.user_id, new.report_id, 'New maintenance report ' || new.ticket_number || ': ' || new.title, 'status_change'
  from public.users u where u.role = 'admin';
  return new;
end;
$$;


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
      new.description, new.priority, new.photo_url, new.sla_due_at, new.created_at)
     is distinct from
     (old.store_id, old.reported_by, old.issue_category, old.title, old.location,
      old.description, old.priority, old.photo_url, old.sla_due_at, old.created_at) then
    raise exception 'Only the status and the assigned technician of a ticket can be changed.';
  end if;

  -- Status move
  if new.status is distinct from old.status then
    if old.status in ('pending', 'reopened') and new.status = 'assigned' then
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
    if new.status not in ('assigned', 'in_progress') then
      raise exception 'A technician can only be set on an assigned or in-progress ticket.';
    end if;
  end if;

  if new.status in ('assigned', 'in_progress') and not exists (
    select 1 from public.users u where u.user_id = new.handled_by and u.role = 'technician'
  ) then
    raise exception 'Choose a technician before assigning the ticket.';
  end if;

  -- Timestamps
  new.updated_at := now();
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

