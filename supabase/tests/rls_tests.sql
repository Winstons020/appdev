-- Security (RLS) and status rule tests for AEON TenantCare.
--
-- How to run: paste this whole file into the Supabase SQL Editor and click Run.
-- You get one row per test with PASS or FAIL.
--
-- The tests make their own stores, users and tickets, log in as each of them,
-- and try things that should and should not be allowed. At the end every change
-- is undone, so it is safe to run on the demo database as often as you like.

create schema if not exists tests;
revoke all on schema tests from public;
-- The tests switch to the "authenticated" role (a normal logged-in user),
-- which needs to call the helper functions below.
grant usage on schema tests to authenticated, anon;

-- Run one SQL statement and compare the outcome with what we expect.
-- p_expect: 'ok' (must run), 'error' (must be refused) or 'rows=N' (must return N rows).
create or replace function tests.check(p_label text, p_expect text, p_sql text)
returns jsonb
language plpgsql
as $$
declare
  v_rows integer;
begin
  if p_expect like 'rows=%' then
    execute format('select count(*) from (%s) q', p_sql) into v_rows;
    return jsonb_build_object(
      'test', p_label,
      'pass', v_rows = split_part(p_expect, '=', 2)::integer,
      'detail', format('%s rows, expected %s', v_rows, split_part(p_expect, '=', 2)));
  end if;

  execute p_sql;
  return jsonb_build_object('test', p_label, 'pass', p_expect = 'ok', 'detail', 'ran without error');
exception when others then
  return jsonb_build_object('test', p_label, 'pass', p_expect = 'error', 'detail', sqlerrm);
end;
$$;

-- Act as a logged-in user, the same way Supabase does for a real request.
create or replace function tests.login(p_user_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims',
                     json_build_object('sub', p_user_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

grant execute on function tests.check(text, text, text), tests.login(uuid) to authenticated, anon;

create or replace function tests.run_rls_tests()
returns table (test_no bigint, result text, test text, detail text)
language plpgsql
as $$
declare
  r jsonb := '[]';
  tenant_a uuid := gen_random_uuid();
  tenant_b uuid := gen_random_uuid();
  admin_1  uuid := gen_random_uuid();
  tech_1   uuid := gen_random_uuid();
  tech_2   uuid := gen_random_uuid();
  manager  uuid := gen_random_uuid();
  store_a  bigint;
  store_b  bigint;
  ticket   bigint;
  mine     text;   -- SQL filter for "the test stores only", so demo data does not change counts
begin
  begin
    -- Test people and stores (made as the database owner)
    insert into public.stores (store_name, unit_location) values ('Test store A', 'T-01') returning store_id into store_a;
    insert into public.stores (store_name, unit_location) values ('Test store B', 'T-02') returning store_id into store_b;
    mine := format('store_id in (%s, %s)', store_a, store_b);

    insert into auth.users (id, email) values
      (tenant_a, 'test.tenant.a@test.local'), (tenant_b, 'test.tenant.b@test.local'),
      (admin_1, 'test.admin@test.local'), (tech_1, 'test.tech1@test.local'),
      (tech_2, 'test.tech2@test.local'), (manager, 'test.manager@test.local');

    insert into public.users (user_id, store_id, full_name, email, role, department) values
      (tenant_a, store_a, 'Test Tenant A', 'test.tenant.a@test.local', 'tenant', null),
      (tenant_b, store_b, 'Test Tenant B', 'test.tenant.b@test.local', 'tenant', null),
      (admin_1,  null, 'Test Admin',   'test.admin@test.local',   'admin', null),
      (tech_1,   null, 'Test Tech 1',  'test.tech1@test.local',   'technician', 'Engineering'),
      (tech_2,   null, 'Test Tech 2',  'test.tech2@test.local',   'technician', 'Housekeeping'),
      (manager,  null, 'Test Manager', 'test.manager@test.local', 'management', null);

    r := r || tests.check('Database: a tenant without a store is rejected', 'error',
      format($q$insert into public.users (user_id, full_name, email, role)
                values (%L, 'X', 'x@test.local', 'tenant')$q$, gen_random_uuid()));

    -- Tenant A sends a report (no priority, a suggested deadline)
    perform tests.login(tenant_a);
    insert into public.maintenance_reports (issue_category, title, location, description, suggested_deadline)
    values ('Air conditioner', 'AC not cooling', 'Fitting room 2', 'The AC is blowing warm air since morning.', now() + interval '1 day')
    returning report_id into ticket;

    r := r || tests.check('Tenant A: new report is pending, own store, MR number, no priority or target yet', 'rows=1',
      format($q$select 1 from public.maintenance_reports where report_id = %s and status = 'pending'
                and store_id = %s and ticket_number = 'MR-%s' and priority is null and sla_due_at is null
                and suggested_deadline is not null$q$, ticket, store_a, ticket));
    r := r || tests.check('Tenant A: "report received" history row is created', 'rows=1',
      format('select 1 from public.report_updates where report_id = %s', ticket));
    r := r || tests.check('Tenant A: cannot set a priority (only Tenant Relations can)', 'error',
      $q$insert into public.maintenance_reports (issue_category, title, location, description, priority)
         values ('Other', 'Broken thing', 'Front', 'A long enough text', 'High')$q$);
    r := r || tests.check('Tenant A: suggested deadline in the past is rejected', 'error',
      $q$insert into public.maintenance_reports (issue_category, title, location, description, suggested_deadline)
         values ('Other', 'Broken thing', 'Front', 'A long enough text', now() - interval '3 days')$q$);
    r := r || tests.check('Tenant A: cannot choose the store of a report', 'error',
      format($q$insert into public.maintenance_reports (store_id, issue_category, title, location, description)
                values (%s, 'Other', 'Broken thing', 'Front', 'A long enough text')$q$, store_b));
    r := r || tests.check('Tenant A: description under 10 characters is rejected', 'error',
      $q$insert into public.maintenance_reports (issue_category, title, location, description)
         values ('Other', 'Broken thing', 'Front', 'short')$q$);
    r := r || tests.check('Tenant A: photo path in another store folder is rejected', 'error',
      format($q$insert into public.maintenance_reports (issue_category, title, location, description, photo_url)
                values ('Other', 'Broken thing', 'Front', 'A long enough text', '%s/x.jpg')$q$, store_b));
    r := r || tests.check('Tenant A: cannot approve a report', 'error',
      format('select public.update_ticket(%s, %L, %L, null, %L)', ticket, 'approved', tech_1, 'High'));
    r := r || tests.check('Tenant A: cannot edit the description after sending', 'error',
      format($q$update public.maintenance_reports set description = 'Changed description text' where report_id = %s$q$, ticket));
    r := r || tests.check('Tenant A: cannot delete a report', 'error',
      format('delete from public.maintenance_reports where report_id = %s', ticket));
    r := r || tests.check('Tenant A: cannot post an announcement', 'error',
      $q$insert into public.announcements (category, title, content) values ('General', 'Hello all', 'Hello')$q$);

    -- Tenant B
    perform tests.login(tenant_b);
    r := r || tests.check('Tenant B: cannot see tenant A reports', 'rows=0',
      'select 1 from public.maintenance_reports where ' || mine);
    r := r || tests.check('Tenant B: cannot see tenant A report history', 'rows=0',
      format('select 1 from public.report_updates where report_id = %s', ticket));
    r := r || tests.check('Tenant B: sees no other tenant profiles', 'rows=1',
      $q$select 1 from public.users where role = 'tenant'$q$);

    -- Technician 1, before approval
    perform tests.login(tech_1);
    r := r || tests.check('Technician 1: cannot see a report that is not assigned to them', 'rows=0',
      'select 1 from public.maintenance_reports where ' || mine);

    -- Admin checks and approves
    perform tests.login(admin_1);
    r := r || tests.check('Status rule: pending to fixed is rejected', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'fixed'));
    r := r || tests.check('Status rule: approving without a priority is rejected', 'error',
      format('select public.update_ticket(%s, %L, %L)', ticket, 'approved', tech_1));
    r := r || tests.check('Status rule: approving without a technician is rejected', 'error',
      format('select public.update_ticket(%s, %L, null, null, %L)', ticket, 'approved', 'High'));
    r := r || tests.check('Status rule: approving with a tenant account as technician is rejected', 'error',
      format('select public.update_ticket(%s, %L, %L, null, %L)', ticket, 'approved', tenant_b, 'High'));
    r := r || tests.check('Admin: approves with priority High, technician 1 and a note', 'ok',
      format('select public.update_ticket(%s, %L, %L, %L, %L)', ticket, 'approved', tech_1, 'Budi will check it at 10:00', 'High'));
    r := r || tests.check('SLA: High priority sets the target to 4 hours after the report was sent', 'rows=1',
      format($q$select 1 from public.maintenance_reports where report_id = %s and priority = 'High'
                and sla_due_at = created_at + interval '4 hours'$q$, ticket));
    r := r || tests.check('Admin: cannot delete a report', 'error',
      format('delete from public.maintenance_reports where report_id = %s', ticket));
    r := r || tests.check('Admin: cannot change a user role from the app', 'error',
      format($q$update public.users set role = 'admin' where user_id = %L$q$, tenant_a));
    r := r || tests.check('Admin: can post an important announcement with a category', 'ok',
      $q$insert into public.announcements (category, is_important, title, content)
         values ('Maintenance', true, 'Test water stop', 'Water off 06:00 to 09:00')$q$);
    r := r || tests.check('Admin: announcement with an unknown category is rejected', 'error',
      $q$insert into public.announcements (category, title, content) values ('Gossip', 'Hello all', 'Hello')$q$);

    -- Technicians after approval
    perform tests.login(tech_2);
    r := r || tests.check('Technician 2: cannot see a job assigned to technician 1', 'rows=0',
      'select 1 from public.maintenance_reports where ' || mine);
    r := r || tests.check('Technician 2: cannot update a job of technician 1', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'ongoing'));

    perform tests.login(tech_1);
    r := r || tests.check('Technician 1: can see the assigned job', 'rows=1',
      'select 1 from public.maintenance_reports where ' || mine);
    r := r || tests.check('Technician 1: got a new job notification', 'rows=1',
      $q$select 1 from public.notifications where type = 'assignment'$q$);
    r := r || tests.check('Technician 1: cannot change the priority', 'error',
      format('select public.update_ticket(%s, %L, null, null, %L)', ticket, 'approved', 'Low'));
    r := r || tests.check('Technician 1: cannot hand the job to another technician', 'error',
      format('select public.update_ticket(%s, %L, %L)', ticket, 'approved', tech_2));
    r := r || tests.check('Status rule: approved to fixed (skipping ongoing) is rejected', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'fixed'));
    r := r || tests.check('Technician 1: can move approved to ongoing', 'ok',
      format('select public.update_ticket(%s, %L, null, %L)', ticket, 'ongoing', 'Technician on the way'));

    -- Admin can still change the priority while the job is open
    perform tests.login(admin_1);
    r := r || tests.check('Admin: can change the priority of an ongoing job', 'ok',
      format('select public.update_ticket(%s, %L, null, null, %L)', ticket, 'ongoing', 'Medium'));
    r := r || tests.check('SLA: changing to Medium moves the target to 24 hours', 'rows=1',
      format($q$select 1 from public.maintenance_reports where report_id = %s
                and sla_due_at = created_at + interval '24 hours'$q$, ticket));
    r := r || tests.check('History: the priority change is recorded', 'rows=1',
      format($q$select 1 from public.report_updates where report_id = %s and new_priority = 'Medium'$q$, ticket));

    perform tests.login(tech_1);
    r := r || tests.check('Technician 1: can move ongoing to fixed', 'ok',
      format('select public.update_ticket(%s, %L, null, %L)', ticket, 'fixed', 'Replaced the filter'));
    r := r || tests.check('Technician 1: cannot mark a job complete (only the 14-day rule does)', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'complete'));

    -- Management
    perform tests.login(manager);
    r := r || tests.check('Management: can read all reports', 'rows=1',
      'select 1 from public.maintenance_reports where ' || mine);
    r := r || tests.check('Management: cannot update a report', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'reopened'));
    r := r || tests.check('Management: cannot post an announcement', 'error',
      $q$insert into public.announcements (category, title, content) values ('General', 'Hello all', 'Hello')$q$);
    r := r || tests.check('Management: can open the dashboard numbers', 'ok', 'select public.get_dashboard_stats()');
    r := r || tests.check('Management: cannot run the clean-up job', 'error', 'select public.run_daily_cleanup()');

    -- Tenant B tries tenant A's report
    perform tests.login(tenant_b);
    r := r || tests.check('Tenant B: cannot reopen a tenant A report', 'error',
      format('select public.update_ticket(%s, %L, null, %L)', ticket, 'reopened', 'Not fixed'));
    r := r || tests.check('Tenant B: cannot open the dashboard', 'error', 'select public.get_dashboard_stats()');
    r := r || tests.check('Tenant B: got a notification for the new announcement', 'rows=1',
      $q$select 1 from public.notifications where type = 'announcement'$q$);

    -- Tenant A: complete or reopen
    perform tests.login(tenant_a);
    r := r || tests.check('Tenant A: notified when the report was approved, ongoing and fixed (not about priority)', 'rows=3',
      format($q$select 1 from public.notifications where report_id = %s$q$, ticket));
    r := r || tests.check('Tenant A: sees only their own notifications', 'rows=0',
      'select 1 from public.notifications where user_id <> auth.uid()');
    r := r || tests.check('Tenant A: cannot mark the report complete (only the 14-day rule does)', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'complete'));
    r := r || tests.check('Tenant A: reopening without a note is rejected', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'reopened'));
    r := r || tests.check('Tenant A: can reopen with a note', 'ok',
      format('select public.update_ticket(%s, %L, null, %L)', ticket, 'reopened', 'Still blowing warm air'));
    r := r || tests.check('History: 6 rows (sent, approved, ongoing, priority, fixed, reopened)', 'rows=6',
      format('select 1 from public.report_updates where report_id = %s', ticket));

    -- Admin after the reopen, then the job is fixed again
    perform tests.login(admin_1);
    r := r || tests.check('Admin: notified about the reopened report', 'rows=1',
      format($q$select 1 from public.notifications where report_id = %s and message like '%%reopened%%'$q$, ticket));
    r := r || tests.check('Admin: can approve a reopened report again', 'ok',
      format('select public.update_ticket(%s, %L, %L)', ticket, 'approved', tech_1));
    perform tests.login(tech_1);
    perform public.update_ticket(ticket, 'ongoing');
    perform public.update_ticket(ticket, 'fixed');
    perform tests.login(admin_1);
    r := r || tests.check('Admin: cannot change the priority after the job is fixed', 'error',
      format('select public.update_ticket(%s, %L, null, null, %L)', ticket, 'fixed', 'Low'));

    -- Photo storage
    perform tests.login(tenant_a);
    r := r || tests.check('Storage: tenant A can upload to their own store folder', 'ok',
      format($q$insert into storage.objects (bucket_id, name) values ('ticket-photos', '%s/test.jpg')$q$, store_a));
    r := r || tests.check('Storage: tenant A cannot upload to the store B folder', 'error',
      format($q$insert into storage.objects (bucket_id, name) values ('ticket-photos', '%s/test.jpg')$q$, store_b));
    perform tests.login(tenant_b);
    r := r || tests.check('Storage: tenant B cannot see the tenant A photo', 'rows=0',
      format($q$select 1 from storage.objects where bucket_id = 'ticket-photos' and name = '%s/test.jpg'$q$, store_a));
    perform tests.login(tech_2);
    r := r || tests.check('Storage: staff can see report photos', 'rows=1',
      format($q$select 1 from storage.objects where bucket_id = 'ticket-photos' and name = '%s/test.jpg'$q$, store_a));

    -- Daily clean-up (runs as the database owner, like the scheduled job)
    perform set_config('role', 'none', true);
    perform set_config('request.jwt.claims', '', true);
    update public.maintenance_reports set fixed_at = now() - interval '15 days' where report_id = ticket;
    perform public.run_daily_cleanup();
    r := r || tests.check('Clean-up: fixed for 14 days becomes complete', 'rows=1',
      format($q$select 1 from public.maintenance_reports where report_id = %s and status = 'complete'$q$, ticket));
    r := r || tests.check('Clean-up: the complete step is in the history with no user (system)', 'rows=1',
      format($q$select 1 from public.report_updates where report_id = %s and new_status = 'complete' and updated_by is null$q$, ticket));
    update public.maintenance_reports set completed_at = now() - interval '31 days' where report_id = ticket;
    update public.announcements set created_at = now() - interval '31 days' where title = 'Test water stop';
    perform public.run_daily_cleanup();
    r := r || tests.check('Clean-up: complete for 30 days is deleted with its history', 'rows=0',
      format($q$select 1 from public.report_updates where report_id = %s
                union all select 1 from public.maintenance_reports where report_id = %s$q$, ticket, ticket));
    r := r || tests.check('Clean-up: announcements older than 30 days are deleted', 'rows=0',
      $q$select 1 from public.announcements where title = 'Test water stop'$q$);

    -- Logged out
    perform set_config('role', 'none', true);
    perform set_config('request.jwt.claims', '', true);
    perform set_config('role', 'anon', true);
    r := r || tests.check('Logged out: cannot read tickets', 'error', 'select 1 from public.maintenance_reports');
    r := r || tests.check('Logged out: cannot read users', 'error', 'select 1 from public.users');

    -- Undo everything above. Only the results in "r" are kept.
    raise exception 'TESTS_FINISHED';
  exception when others then
    if sqlerrm <> 'TESTS_FINISHED' then
      r := r || jsonb_build_object('test', 'Test run stopped early', 'pass', false, 'detail', sqlerrm);
    end if;
  end;

  return query
    select e.n, case when (e.v ->> 'pass')::boolean then 'PASS' else 'FAIL' end, e.v ->> 'test', e.v ->> 'detail'
    from jsonb_array_elements(r) with ordinality as e (v, n)
    order by e.n;
end;
$$;

select * from tests.run_rls_tests();
