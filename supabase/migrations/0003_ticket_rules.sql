-- 0003: Ticket rules. These run inside the database, so they apply even if
-- someone calls the API directly from the browser.

-- Before a new ticket is saved: fill in the fields the user must not choose.
create function public.prepare_new_report()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.reported_by  := auth.uid();
  new.store_id     := public.my_store_id();
  new.status       := 'pending';
  new.handled_by   := null;
  new.created_at   := now();
  new.updated_at   := now();
  new.completed_at := null;
  new.closed_at    := null;
  new.sla_due_at   := new.created_at + make_interval(hours => public.sla_hours(new.priority));

  -- Photos must sit in the tenant's own store folder in Storage.
  if new.photo_url is not null and new.photo_url not like new.store_id::text || '/%' then
    raise exception 'The photo must be uploaded to your own store folder.';
  end if;

  return new;
end;
$$;

create trigger maintenance_reports_before_insert
  before insert on public.maintenance_reports
  for each row execute function public.prepare_new_report();

-- Before a ticket is changed: check that the status move is allowed for this
-- user. Allowed moves:
--   pending -> assigned -> in_progress -> completed -> closed
--                                           completed -> reopened -> assigned
create function public.check_report_update()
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

  if new.status = 'assigned' and not exists (
    select 1 from public.users u where u.user_id = new.handled_by and u.role = 'technician'
  ) then
    raise exception 'Choose a technician before assigning the ticket.';
  end if;

  -- Timestamps
  new.updated_at := now();
  if new.status = 'completed' and old.status <> 'completed' then
    new.completed_at := now();
  elsif new.status = 'closed' then
    new.closed_at := now();
  elsif new.status = 'reopened' then
    new.completed_at := null;
  end if;

  return new;
end;
$$;

create trigger maintenance_reports_before_update
  before update on public.maintenance_reports
  for each row execute function public.check_report_update();

-- After a ticket is created: first history row.
-- SECURITY DEFINER because users have no INSERT right on report_updates.
create function public.log_new_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.report_updates (report_id, updated_by, old_status, new_status)
  values (new.report_id, new.reported_by, null, 'pending');
  return new;
end;
$$;

create trigger maintenance_reports_after_insert
  after insert on public.maintenance_reports
  for each row execute function public.log_new_report();

-- After a ticket is changed: write history and send notifications.
create function public.log_report_change()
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
  end;
begin
  if new.status is not distinct from old.status
     and new.handled_by is not distinct from old.handled_by
     and v_note is null then
    return new;
  end if;

  insert into public.report_updates (report_id, updated_by, old_status, new_status, note)
  values (new.report_id, v_uid, old.status, new.status, v_note);

  -- Tell the tenant, unless the tenant made this change.
  if v_uid is distinct from new.reported_by and public.my_role() <> 'tenant' then
    insert into public.notifications (user_id, report_id, message, type)
    values (
      new.reported_by, new.report_id,
      case when new.status is distinct from old.status
        then new.ticket_number || ' is now ' || lower(v_label) || ': ' || new.title
        else 'New message on ' || new.ticket_number || ': ' || coalesce(v_note, new.title)
      end,
      'status_change'
    );
  end if;

  -- Tell the technician when they get a job.
  if new.handled_by is not null
     and (new.handled_by is distinct from old.handled_by or old.status = 'reopened') then
    insert into public.notifications (user_id, report_id, message, type)
    values (new.handled_by, new.report_id,
            'New job ' || new.ticket_number || ': ' || new.title, 'assignment');
  end if;

  -- Reopened: tell the technician and every admin.
  if new.status = 'reopened' then
    insert into public.notifications (user_id, report_id, message, type)
    select u.user_id, new.report_id,
           new.ticket_number || ' was reopened by the tenant: ' || coalesce(v_note, new.title),
           'status_change'
    from public.users u
    where u.role = 'admin' or u.user_id = new.handled_by;
  end if;

  return new;
end;
$$;

create trigger maintenance_reports_after_update
  after update on public.maintenance_reports
  for each row execute function public.log_report_change();

-- The one function the app calls to change a ticket. It carries the note
-- into the triggers above. SECURITY INVOKER: it runs as the logged-in user,
-- so RLS and the rules still apply in full.
create function public.update_ticket(
  p_report_id  bigint,
  p_status     text,
  p_handled_by uuid default null,
  p_note       text default null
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
         handled_by = coalesce(p_handled_by, handled_by)
   where report_id = p_report_id
  returning * into v_row;

  if not found then
    raise exception 'Ticket not found, or you are not allowed to change it.';
  end if;

  return v_row;
end;
$$;
