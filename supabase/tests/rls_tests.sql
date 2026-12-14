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

    -- Tenant A
    perform tests.login(tenant_a);
    insert into public.maintenance_reports (issue_category, title, location, description, priority)
    values ('Air conditioner', 'AC not cooling', 'Fitting room 2', 'The AC is blowing warm air since morning.', 'High')
    returning report_id into ticket;

    r := r || tests.check('Tenant A: new ticket is pending, own store, MR number, High SLA = 4 hours', 'rows=1',
      format($q$select 1 from public.maintenance_reports where report_id = %s and status = 'pending'
                and store_id = %s and ticket_number = 'MR-%s'
                and sla_due_at = created_at + interval '4 hours'$q$, ticket, store_a, ticket));
    r := r || tests.check('Tenant A: "report received" history row is created', 'rows=1',
      format('select 1 from public.report_updates where report_id = %s', ticket));
    r := r || tests.check('Tenant A: cannot choose the store of a ticket', 'error',
      format($q$insert into public.maintenance_reports (store_id, issue_category, title, location, description, priority)
                values (%s, 'Other', 'Broken thing', 'Front', 'A long enough text', 'Low')$q$, store_b));
    r := r || tests.check('Tenant A: description under 10 characters is rejected', 'error',
      $q$insert into public.maintenance_reports (issue_category, title, location, description, priority)
         values ('Other', 'Broken thing', 'Front', 'short', 'Low')$q$);
    r := r || tests.check('Tenant A: photo path in another store folder is rejected', 'error',
      format($q$insert into public.maintenance_reports (issue_category, title, location, description, priority, photo_url)
                values ('Other', 'Broken thing', 'Front', 'A long enough text', 'Low', '%s/x.jpg')$q$, store_b));
    r := r || tests.check('Tenant A: cannot assign a ticket', 'error',
      format('select public.update_ticket(%s, %L, %L)', ticket, 'assigned', tech_1));
    r := r || tests.check('Tenant A: cannot edit the description after submitting', 'error',
      format($q$update public.maintenance_reports set description = 'Changed description text' where report_id = %s$q$, ticket));
    r := r || tests.check('Tenant A: cannot delete a ticket', 'error',
      format('delete from public.maintenance_reports where report_id = %s', ticket));
    r := r || tests.check('Tenant A: cannot post an announcement', 'error',
      $q$insert into public.announcements (type, title, content) values ('General', 'Hello all', 'Hello')$q$);

    -- Tenant B
    perform tests.login(tenant_b);
    r := r || tests.check('Tenant B: cannot see tenant A tickets', 'rows=0',
      'select 1 from public.maintenance_reports where ' || mine);
    r := r || tests.check('Tenant B: cannot see tenant A ticket history', 'rows=0',
      format('select 1 from public.report_updates where report_id = %s', ticket));
    r := r || tests.check('Tenant B: sees no other tenant profiles', 'rows=1',
      $q$select 1 from public.users where role = 'tenant'$q$);

    -- Technician 1, before the job is assigned
    perform tests.login(tech_1);
    r := r || tests.check('Technician 1: cannot see a ticket that is not assigned to them', 'rows=0',
      'select 1 from public.maintenance_reports where ' || mine);

    -- Admin
    perform tests.login(admin_1);
    r := r || tests.check('Status rule: pending to closed is rejected', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'closed'));
    r := r || tests.check('Status rule: pending to completed is rejected', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'completed'));
    r := r || tests.check('Status rule: assigning without a technician is rejected', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'assigned'));
    r := r || tests.check('Status rule: assigning to a tenant account is rejected', 'error',
      format('select public.update_ticket(%s, %L, %L)', ticket, 'assigned', tenant_b));
    r := r || tests.check('Admin: can assign to technician 1 with a note', 'ok',
      format('select public.update_ticket(%s, %L, %L, %L)', ticket, 'assigned', tech_1, 'Budi will check it at 10:00'));
    r := r || tests.check('Admin: cannot delete a ticket', 'error',
      format('delete from public.maintenance_reports where report_id = %s', ticket));
    r := r || tests.check('Admin: cannot change a user role from the app', 'error',
      format($q$update public.users set role = 'admin' where user_id = %L$q$, tenant_a));
    r := r || tests.check('Admin: can post an announcement', 'ok',
      $q$insert into public.announcements (type, title, content) values ('Important', 'Test water stop', 'Water off 06:00 to 09:00')$q$);

    -- Technicians after assignment
    perform tests.login(tech_2);
    r := r || tests.check('Technician 2: cannot see a job assigned to technician 1', 'rows=0',
      'select 1 from public.maintenance_reports where ' || mine);
    r := r || tests.check('Technician 2: cannot update a job of technician 1', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'in_progress'));

    perform tests.login(tech_1);
    r := r || tests.check('Technician 1: can see the assigned job', 'rows=1',
      'select 1 from public.maintenance_reports where ' || mine);
    r := r || tests.check('Technician 1: got an assignment notification', 'rows=1',
      $q$select 1 from public.notifications where type = 'assignment'$q$);
    r := r || tests.check('Technician 1: cannot hand the job to another technician', 'error',
      format('select public.update_ticket(%s, %L, %L)', ticket, 'assigned', tech_2));
    r := r || tests.check('Status rule: assigned to completed (skipping in progress) is rejected', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'completed'));
    r := r || tests.check('Technician 1: can move assigned to in progress', 'ok',
      format('select public.update_ticket(%s, %L, null, %L)', ticket, 'in_progress', 'Technician on the way'));
    r := r || tests.check('Technician 1: can move in progress to completed', 'ok',
      format('select public.update_ticket(%s, %L, null, %L)', ticket, 'completed', 'Replaced the filter'));
    r := r || tests.check('Technician 1: cannot close a ticket (only the tenant confirms)', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'closed'));

    -- Management
    perform tests.login(manager);
    r := r || tests.check('Management: can read all tickets', 'rows=1',
      'select 1 from public.maintenance_reports where ' || mine);
    r := r || tests.check('Management: cannot update a ticket', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'closed'));
    r := r || tests.check('Management: cannot post an announcement', 'error',
      $q$insert into public.announcements (type, title, content) values ('General', 'Hello all', 'Hello')$q$);
    r := r || tests.check('Management: can open the dashboard numbers', 'ok',
      'select public.get_dashboard_stats()');

    -- Tenant B tries tenant A's ticket
    perform tests.login(tenant_b);
    r := r || tests.check('Tenant B: cannot confirm a tenant A ticket', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'closed'));
    r := r || tests.check('Tenant B: cannot open the dashboard', 'error',
      'select public.get_dashboard_stats()');
    r := r || tests.check('Tenant B: got a notification for the new announcement', 'rows=1',
      $q$select 1 from public.notifications where type = 'announcement'$q$);

    -- Tenant A confirms or reopens
    perform tests.login(tenant_a);
    r := r || tests.check('Tenant A: notified when the ticket was assigned, in progress and completed', 'rows=3',
      format($q$select 1 from public.notifications where report_id = %s$q$, ticket));
    r := r || tests.check('Tenant A: sees only their own notifications', 'rows=0',
      'select 1 from public.notifications where user_id <> auth.uid()');
    r := r || tests.check('Tenant A: reopening without a note is rejected', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'reopened'));
    r := r || tests.check('Tenant A: can reopen with a note', 'ok',
      format('select public.update_ticket(%s, %L, null, %L)', ticket, 'reopened', 'Still blowing warm air'));
    r := r || tests.check('Status rule: reopened to closed is rejected', 'error',
      format('select public.update_ticket(%s, %L)', ticket, 'closed'));
    r := r || tests.check('History: 5 rows (received, assigned, in progress, completed, reopened)', 'rows=5',
      format('select 1 from public.report_updates where report_id = %s', ticket));

    -- Admin after the reopen
    perform tests.login(admin_1);
    r := r || tests.check('Admin: notified about the reopened ticket', 'rows=1',
      format($q$select 1 from public.notifications where report_id = %s and message like '%%reopened%%'$q$, ticket));
    r := r || tests.check('Admin: can assign a reopened ticket again', 'ok',
      format('select public.update_ticket(%s, %L, %L)', ticket, 'assigned', tech_1));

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
    r := r || tests.check('Storage: unassigned technician cannot see ticket photos', 'rows=0',
      format($q$select 1 from storage.objects where bucket_id = 'ticket-photos' and name = '%s/test.jpg'$q$, store_a));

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
