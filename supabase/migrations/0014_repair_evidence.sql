alter table public.maintenance_reports add column repair_photo_url text;
grant update(repair_photo_url) on public.maintenance_reports to authenticated;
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

  if new.repair_photo_url is distinct from old.repair_photo_url then
    if not (v_is_assigned_tech and old.status='in_progress' and new.status='completed' and new.repair_photo_url like 'repair/' || old.report_id::text || '/' || v_uid::text || '/%') and not (old.status='completed' and new.status='reopened' and new.repair_photo_url is null) then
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



create policy "Technicians upload assigned repair evidence" on storage.objects for insert to authenticated with check (
bucket_id='ticket-photos' and public.my_role()='technician' and (storage.foldername(name))[1]='repair' and (storage.foldername(name))[3]=auth.uid()::text and exists (select 1 from public.maintenance_reports r where r.report_id::text=(storage.foldername(name))[2] and r.handled_by=auth.uid() and r.status='in_progress'));
create policy "Authorized users read repair evidence" on storage.objects for select to authenticated using (
bucket_id='ticket-photos' and exists(select 1 from public.maintenance_reports r where r.repair_photo_url=storage.objects.name));
create function public.complete_with_evidence(p_report_id bigint,p_expected_updated_at timestamptz,p_note text,p_photo text)
returns public.maintenance_reports language plpgsql security invoker set search_path='' as $$
declare r public.maintenance_reports;
begin
if coalesce(public.my_role(),'') <> 'technician' then raise exception 'Only assigned technicians can attach repair evidence.'; end if;
if char_length(btrim(coalesce(p_note,''))) not between 3 and 500 then raise exception 'Repair details are required.'; end if;
perform set_config('app.update_note',p_note,true);
update public.maintenance_reports set status='completed',repair_photo_url=p_photo where report_id=p_report_id and updated_at=p_expected_updated_at and handled_by=auth.uid() and status='in_progress' returning * into r;
if not found then raise exception 'Report changed or is unavailable. Refresh before saving.'; end if;
return r;
end; $$;
revoke execute on function public.complete_with_evidence(bigint,timestamptz,text,text) from public,anon;
grant execute on function public.complete_with_evidence(bigint,timestamptz,text,text) to authenticated;
