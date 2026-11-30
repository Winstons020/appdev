-- Demo data for AEON TenantCare.
--
-- Run this ONCE, after all files in supabase/migrations, in the Supabase SQL Editor.
-- It creates the stores, the 8 demo logins, 12 tickets with full history,
-- 4 announcements and the matching notifications.
--
-- DEMO PASSWORD for every account: TenantCare2026!
-- This is for the demo only. Never use it for a real account.
--
-- All times are relative to now(), so "overdue" tickets and the
-- "last 30 days" dashboard numbers stay correct whenever you run it.

begin;

do $$
begin
  if exists (select 1 from public.stores) then
    raise exception 'Demo data is already loaded. Nothing was changed.';
  end if;
end;
$$;

-- 1. Stores
insert into public.stores (store_name, category, unit_location, contact_number) values
  ('UNIQLO',    'Fashion',     'Ground Floor, G-12', '021 5316 0012'),
  ('Gramedia',  'Books',       '2nd Floor, 2F-08',   '021 5316 0208'),
  ('Sushi Tei', 'Restaurant',  '3rd Floor, 3F-21',   '021 5316 0321'),
  ('Miniso',    'Lifestyle',   '1st Floor, 1F-03',   '021 5316 0103'),
  ('Erafone',   'Electronics', '1st Floor, 1F-15',   '021 5316 0115');

-- 2. Demo logins. Supabase Auth keeps the hashed password in auth.users;
--    public.users holds the profile and role.
create function pg_temp.add_demo_user(
  p_email text, p_full_name text, p_role text, p_store text, p_department text
)
returns void
language plpgsql
as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt('TenantCare2026!', extensions.gen_salt('bf')), now(),
    '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_id, v_id::text, 'email',
    jsonb_build_object('sub', v_id::text, 'email', p_email, 'email_verified', true),
    now(), now(), now()
  );

  insert into public.users (user_id, store_id, full_name, email, role, department)
  values (v_id, (select store_id from public.stores where store_name = p_store),
          p_full_name, p_email, p_role, p_department);
end;
$$;

select pg_temp.add_demo_user('sari.wijaya@uniqlo-bsd.co.id',     'Sari Wijaya',   'tenant',     'UNIQLO',    null);
select pg_temp.add_demo_user('andi.pratama@gramedia-bsd.co.id',  'Andi Pratama',  'tenant',     'Gramedia',  null);
select pg_temp.add_demo_user('dewi.lestari@sushitei-bsd.co.id',  'Dewi Lestari',  'tenant',     'Sushi Tei', null);
select pg_temp.add_demo_user('rina.kusuma@aeonmall-bsd.co.id',   'Rina Kusuma',   'admin',      null,        'Tenant Relations');
select pg_temp.add_demo_user('budi.santoso@aeonmall-bsd.co.id',  'Budi Santoso',  'technician', null,        'Engineering');
select pg_temp.add_demo_user('agus.hidayat@aeonmall-bsd.co.id',  'Agus Hidayat',  'technician', null,        'Electrical');
select pg_temp.add_demo_user('lina.marlina@aeonmall-bsd.co.id',  'Lina Marlina',  'technician', null,        'Housekeeping');
select pg_temp.add_demo_user('hendra.wijaya@aeonmall-bsd.co.id', 'Hendra Wijaya', 'management', null,        'Operations Manager');

create function pg_temp.uid(p_email text)
returns uuid
language sql
as $$
  select user_id from public.users where email = p_email
$$;

-- The ticket triggers would overwrite the past dates and statuses below,
-- so they are switched off while the demo data is loaded, then back on.
alter table public.maintenance_reports disable trigger user;
alter table public.announcements disable trigger user;

-- 3. Tickets. "age" = how long ago the store sent it. Pending tickets have no priority yet:
--    Tenant Relations sets it when approving. "wish" = the store's suggested deadline.
insert into public.maintenance_reports (
  report_id, store_id, reported_by, handled_by, issue_category, title, location, description,
  priority, suggested_deadline, status, created_at, fixed_at, completed_at, sla_due_at
)
overriding system value
select
  t.id,
  s.store_id,
  pg_temp.uid(t.reporter),
  pg_temp.uid(t.technician),
  t.category, t.title, t.location, t.description,
  t.priority,
  now() - t.age + t.wish,
  t.status,
  now() - t.age,
  now() - t.fixed_ago,
  now() - t.complete_ago,
  now() - t.age + make_interval(hours => public.sla_hours(t.priority))
from (values
  (1001, 'UNIQLO', 'sari.wijaya@uniqlo-bsd.co.id', 'budi.santoso@aeonmall-bsd.co.id',
   'Air conditioner', 'AC not cooling in fitting room 2', 'Fitting room 2',
   'The AC in fitting room 2 is blowing warm air since this morning. Customers are complaining.',
   'High', interval '4 hours', 'complete', interval '20 days', interval '19 days 21:00', interval '5 days 21:00'),
  (1002, 'UNIQLO', 'sari.wijaya@uniqlo-bsd.co.id', 'budi.santoso@aeonmall-bsd.co.id',
   'Air conditioner', 'AC dripping water near stockroom', 'Stockroom door',
   'Water is dripping from the AC above the stockroom door. The floor is wet and slippery.',
   'Medium', interval '1 day', 'complete', interval '18 days', interval '17 days 18:00', interval '3 days 18:00'),
  (1003, 'UNIQLO', 'sari.wijaya@uniqlo-bsd.co.id', 'budi.santoso@aeonmall-bsd.co.id',
   'Air conditioner', 'AC still warm in fitting room 2', 'Fitting room 2',
   'The AC in fitting room 2 is warm again. Same problem as last time.',
   'High', interval '1 day', 'reopened', interval '3 days', null, null),
  (1004, 'UNIQLO', 'sari.wijaya@uniqlo-bsd.co.id', null,
   'Lighting', 'Flickering light near cashier', 'Cashier 1',
   'The ceiling light above cashier 1 keeps flickering. It is hard for staff to see.',
   null, interval '3 days', 'pending', interval '2 hours', null, null),
  (1005, 'UNIQLO', 'sari.wijaya@uniqlo-bsd.co.id', 'budi.santoso@aeonmall-bsd.co.id',
   'Door / lock', 'Back door lock is stuck', 'Back door',
   'The key does not turn in the back door lock. Staff cannot lock the store at night.',
   'High', interval '12 hours', 'fixed', interval '1 day', interval '21:00', null),
  (1006, 'Gramedia', 'andi.pratama@gramedia-bsd.co.id', null,
   'Plumbing', 'Water leak from ceiling near entrance', 'Entrance, near the book shelves',
   'Water is dripping onto the book shelves near the entrance. We moved the books for now.',
   null, interval '6 hours', 'pending', interval '6 hours', null, null),
  (1007, 'Gramedia', 'andi.pratama@gramedia-bsd.co.id', 'agus.hidayat@aeonmall-bsd.co.id',
   'Electrical', 'Power socket not working at counter', 'Cashier counter',
   'The power socket under the cashier counter has no power. We use an extension cable for now.',
   'Low', interval '7 days', 'ongoing', interval '2 days', null, null),
  (1008, 'Gramedia', 'andi.pratama@gramedia-bsd.co.id', 'agus.hidayat@aeonmall-bsd.co.id',
   'Lighting', 'Display shelf light is off', 'Shelf row C',
   'The light strip on display shelf row C is not turning on.',
   'Low', interval '7 days', 'complete', interval '20 days', interval '19 days 19:00', interval '5 days 19:00'),
  (1009, 'Sushi Tei', 'dewi.lestari@sushitei-bsd.co.id', 'agus.hidayat@aeonmall-bsd.co.id',
   'Electrical', 'Kitchen exhaust fan very noisy', 'Kitchen',
   'The kitchen exhaust fan is making a loud grinding noise when it runs.',
   'Medium', interval '1 day', 'approved', interval '1 day 06:00', null, null),
  (1010, 'Sushi Tei', 'dewi.lestari@sushitei-bsd.co.id', 'budi.santoso@aeonmall-bsd.co.id',
   'Plumbing', 'Leaking sink in staff pantry', 'Staff pantry',
   'Water is leaking from under the sink in the staff pantry.',
   'Medium', interval '3 days', 'fixed', interval '4 days', interval '3 days 17:00', null),
  (1011, 'Sushi Tei', 'dewi.lestari@sushitei-bsd.co.id', 'budi.santoso@aeonmall-bsd.co.id',
   'Door / lock', 'Shutter door hard to open', 'Front shutter',
   'The front shutter door is very heavy and gets stuck halfway when we open the store.',
   'High', interval '4 hours', 'ongoing', interval '5 hours', null, null),
  (1012, 'Sushi Tei', 'dewi.lestari@sushitei-bsd.co.id', 'lina.marlina@aeonmall-bsd.co.id',
   'Other', 'Grease spill on service corridor floor', 'Service corridor behind kitchen',
   'There is a large grease spill on the service corridor floor. Someone could slip.',
   'High', interval '2 hours', 'approved', interval '1 hour', null, null)
) as t (id, store, reporter, technician, category, title, location, description,
        priority, wish, status, age, fixed_ago, complete_ago)
join public.stores s on s.store_name = t.store;

select setval(pg_get_serial_sequence('public.maintenance_reports', 'report_id'), 1012);

-- 4. Ticket history. "ago" = how long ago the change happened. A null author means the
--    daily job made the change (fixed for 14 days -> complete).
insert into public.report_updates (report_id, updated_by, old_status, new_status, note, new_priority, created_at)
select h.report_id, pg_temp.uid(h.by_email), h.old_status, h.new_status, h.note, h.new_priority, now() - h.ago
from (values
  (1001, 'sari.wijaya@uniqlo-bsd.co.id',    null,       'pending',  null, null, interval '20 days'),
  (1001, 'rina.kusuma@aeonmall-bsd.co.id',  'pending',  'approved', 'Budi from Engineering will check it.', 'High', interval '19 days 23:30'),
  (1001, 'budi.santoso@aeonmall-bsd.co.id', 'approved', 'ongoing',  'Technician on the way.', null, interval '19 days 23:00'),
  (1001, 'budi.santoso@aeonmall-bsd.co.id', 'ongoing',  'fixed',    'Cleaned the filter and refilled the gas.', null, interval '19 days 21:00'),
  (1001, null,                              'fixed',    'complete', null, null, interval '5 days 21:00'),

  (1002, 'sari.wijaya@uniqlo-bsd.co.id',    null,       'pending',  null, null, interval '18 days'),
  (1002, 'rina.kusuma@aeonmall-bsd.co.id',  'pending',  'approved', 'Budi will come after lunch.', 'Medium', interval '17 days 22:00'),
  (1002, 'budi.santoso@aeonmall-bsd.co.id', 'approved', 'ongoing',  null, null, interval '17 days 20:00'),
  (1002, 'budi.santoso@aeonmall-bsd.co.id', 'ongoing',  'fixed',    'Cleared the blocked drain pipe.', null, interval '17 days 18:00'),
  (1002, null,                              'fixed',    'complete', null, null, interval '3 days 18:00'),

  (1003, 'sari.wijaya@uniqlo-bsd.co.id',    null,       'pending',  null, null, interval '3 days'),
  (1003, 'rina.kusuma@aeonmall-bsd.co.id',  'pending',  'approved', 'Budi is on it.', 'High', interval '2 days 23:40'),
  (1003, 'budi.santoso@aeonmall-bsd.co.id', 'approved', 'ongoing',  'Technician on the way.', null, interval '2 days 23:00'),
  (1003, 'budi.santoso@aeonmall-bsd.co.id', 'ongoing',  'fixed',    'Reset the AC unit. It is cooling again.', null, interval '2 days 20:00'),
  (1003, 'sari.wijaya@uniqlo-bsd.co.id',    'fixed',    'reopened', 'Still blowing warm air after one day.', null, interval '1 day 02:00'),

  (1004, 'sari.wijaya@uniqlo-bsd.co.id',    null,       'pending',  null, null, interval '2 hours'),

  (1005, 'sari.wijaya@uniqlo-bsd.co.id',    null,       'pending',  null, null, interval '1 day'),
  (1005, 'rina.kusuma@aeonmall-bsd.co.id',  'pending',  'approved', null, 'High', interval '23:45'),
  (1005, 'budi.santoso@aeonmall-bsd.co.id', 'approved', 'ongoing',  'Technician on the way.', null, interval '23:00'),
  (1005, 'budi.santoso@aeonmall-bsd.co.id', 'ongoing',  'fixed',    'Oiled and adjusted the lock. Please test it.', null, interval '21:00'),

  (1006, 'andi.pratama@gramedia-bsd.co.id', null,       'pending',  null, null, interval '6 hours'),

  (1007, 'andi.pratama@gramedia-bsd.co.id', null,       'pending',  null, null, interval '2 days'),
  (1007, 'rina.kusuma@aeonmall-bsd.co.id',  'pending',  'approved', 'Agus from Electrical will check the socket.', 'Low', interval '1 day 22:00'),
  (1007, 'agus.hidayat@aeonmall-bsd.co.id', 'approved', 'ongoing',  'Waiting for a new socket. Will finish tomorrow.', null, interval '1 day 03:00'),

  (1008, 'andi.pratama@gramedia-bsd.co.id', null,       'pending',  null, null, interval '20 days'),
  (1008, 'rina.kusuma@aeonmall-bsd.co.id',  'pending',  'approved', null, 'Low', interval '19 days 23:00'),
  (1008, 'agus.hidayat@aeonmall-bsd.co.id', 'approved', 'ongoing',  null, null, interval '19 days 20:00'),
  (1008, 'agus.hidayat@aeonmall-bsd.co.id', 'ongoing',  'fixed',    'Replaced the LED strip.', null, interval '19 days 19:00'),
  (1008, null,                              'fixed',    'complete', null, null, interval '5 days 19:00'),

  (1009, 'dewi.lestari@sushitei-bsd.co.id', null,       'pending',  null, null, interval '1 day 06:00'),
  (1009, 'rina.kusuma@aeonmall-bsd.co.id',  'pending',  'approved', 'Agus will check the fan motor.', 'Medium', interval '1 day 04:40'),

  (1010, 'dewi.lestari@sushitei-bsd.co.id', null,       'pending',  null, null, interval '4 days'),
  (1010, 'rina.kusuma@aeonmall-bsd.co.id',  'pending',  'approved', null, 'Medium', interval '3 days 23:00'),
  (1010, 'budi.santoso@aeonmall-bsd.co.id', 'approved', 'ongoing',  null, null, interval '3 days 20:00'),
  (1010, 'budi.santoso@aeonmall-bsd.co.id', 'ongoing',  'fixed',    'Replaced the seal under the sink.', null, interval '3 days 17:00'),

  (1011, 'dewi.lestari@sushitei-bsd.co.id', null,       'pending',  null, null, interval '5 hours'),
  (1011, 'rina.kusuma@aeonmall-bsd.co.id',  'pending',  'approved', null, 'High', interval '04:40'),
  (1011, 'budi.santoso@aeonmall-bsd.co.id', 'approved', 'ongoing',  'Technician on the way.', null, interval '03:30'),

  (1012, 'dewi.lestari@sushitei-bsd.co.id', null,       'pending',  null, null, interval '1 hour'),
  (1012, 'rina.kusuma@aeonmall-bsd.co.id',  'pending',  'approved', 'Lina from Housekeeping is coming to clean it.', 'High', interval '00:45')
) as h (report_id, by_email, old_status, new_status, note, new_priority, ago);

update public.maintenance_reports r
   set updated_at = (select max(u.created_at) from public.report_updates u where u.report_id = r.report_id);

-- 5. Announcements
insert into public.announcements (posted_by, category, is_important, title, content, created_at)
select pg_temp.uid('rina.kusuma@aeonmall-bsd.co.id'), a.category, a.important, a.title, a.content, now() - a.ago
from (values
  ('Safety', false, 'Fire drill completed',
   'Thank you for joining the fire drill. The next drill is in February.', interval '25 days'),
  ('Operations', false, 'Tenant Wi-Fi maintenance on Sunday night',
   'Tenant Wi-Fi will be down from 23:00 to 01:00. Card machines on mobile data are not affected.', interval '6 days'),
  ('Event & promotion', false, 'Year-end sale starts 1 December',
   'All tenants please prepare sale signs. Mall opening hours extend to 23:00 from 1 to 31 December.', interval '2 days'),
  ('Maintenance', true, 'Water supply stop on Thursday',
   'Water will be off from 06:00 to 09:00 for pipe repair on all floors. Please prepare enough water for your store.', interval '1 day')
) as a (category, important, title, content, ago);

-- 6. Notifications, built from the history above with the same rules the
--    triggers use. Anything older than 1 day (3 days for announcements) is read.
insert into public.notifications (user_id, report_id, message, type, is_read, created_at)
select r.reported_by, r.report_id,
       r.ticket_number || ' is now ' || u.new_status || ': ' || r.title,
       'status_change', u.created_at < now() - interval '1 day', u.created_at
from public.report_updates u
join public.maintenance_reports r on r.report_id = u.report_id
left join public.users p on p.user_id = u.updated_by
where u.old_status is not null and (p.role is null or p.role <> 'tenant');

insert into public.notifications (user_id, report_id, message, type, is_read, created_at)
select r.handled_by, r.report_id, 'New job ' || r.ticket_number || ': ' || r.title,
       'assignment', u.created_at < now() - interval '1 day', u.created_at
from public.report_updates u
join public.maintenance_reports r on r.report_id = u.report_id
where u.new_status = 'approved';

insert into public.notifications (user_id, report_id, message, type, is_read, created_at)
select p.user_id, r.report_id,
       r.ticket_number || ' was reopened by the store: ' || u.note,
       'status_change', false, u.created_at
from public.report_updates u
join public.maintenance_reports r on r.report_id = u.report_id
join public.users p on p.role = 'admin' or p.user_id = r.handled_by
where u.new_status = 'reopened';

insert into public.notifications (user_id, announcement_id, message, type, is_read, created_at)
select p.user_id, a.announcement_id, a.title, 'announcement',
       a.created_at < now() - interval '3 days', a.created_at
from public.announcements a
cross join public.users p
where p.role = 'tenant';

alter table public.maintenance_reports enable trigger user;
alter table public.announcements enable trigger user;

commit;
