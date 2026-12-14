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
            where status <> 'closed' group by status) s
    ),
    'avg_first_response_hours', (
      select round((extract(epoch from avg(wait)) / 3600)::numeric, 1) from first_response
    ),
    'avg_completion_hours', (
      select round((extract(epoch from avg(completed_at - created_at)) / 3600)::numeric, 1)
      from recent where completed_at is not null
    ),
    'sla_breaches', (
      select count(*) from recent where coalesce(completed_at, now()) > sla_due_at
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

-- Enforce completion details for technician transitions, not merely in the UI.
create function public.require_repair_note() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'completed' and old.status <> 'completed' and public.my_role() = 'technician'
     and char_length(btrim(coalesce(current_setting('app.update_note', true), ''))) < 3 then
    raise exception 'Describe the repair before completing this job.';
  end if;
  return new;
end;
$$;
create trigger require_repair_note before update on public.maintenance_reports
for each row execute function public.require_repair_note();
