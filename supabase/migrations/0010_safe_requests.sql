-- Retry-safe report creation and optimistic concurrency.
-- Run after 0009. Existing clients can still use the original RPC.
alter table public.maintenance_reports add column request_key text;
alter table public.maintenance_reports add constraint maintenance_request_key_format
  check (request_key is null or char_length(request_key) between 16 and 100);
create unique index maintenance_report_request_key_idx
  on public.maintenance_reports(reported_by, request_key);
grant insert(request_key) on public.maintenance_reports to authenticated;

create function public.update_ticket_checked(
  p_report_id bigint, p_status text, p_expected_updated_at timestamptz,
  p_handled_by uuid default null, p_note text default null
) returns public.maintenance_reports
language plpgsql security invoker set search_path = '' as $$
declare v_row public.maintenance_reports;
begin
  perform set_config('app.update_note', coalesce(p_note, ''), true);
  update public.maintenance_reports
     set status = p_status, handled_by = coalesce(p_handled_by, handled_by)
   where report_id = p_report_id and updated_at = p_expected_updated_at
   returning * into v_row;
  if not found then
    raise exception 'This report changed or is no longer available. Refresh it and review the latest details before saving.';
  end if;
  return v_row;
end;
$$;
revoke execute on function public.update_ticket_checked(bigint,text,timestamptz,uuid,text) from public, anon;
grant execute on function public.update_ticket_checked(bigint,text,timestamptz,uuid,text) to authenticated;

-- Tenant messages are appended, not edits to ticket status or existing history.
create function public.send_tenant_message(p_report_id bigint, p_note text)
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
  if not found or v_report.status = 'closed' then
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
