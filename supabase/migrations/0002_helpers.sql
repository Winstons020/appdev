-- 0002: Small helper functions used by triggers and RLS policies.

-- SLA targets in hours. Change the numbers here and nowhere else.
create function public.sla_hours(p_priority text)
returns integer
language sql
immutable
as $$
  select case p_priority
    when 'High'   then 4
    when 'Medium' then 24
    when 'Low'    then 72
  end
$$;

-- Role of the logged-in user. SECURITY DEFINER lets it read public.users
-- without going through the RLS on that table (otherwise the policies on
-- users would call themselves forever).
create function public.my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.users where user_id = auth.uid()
$$;

-- Store of the logged-in user (null for staff).
create function public.my_store_id()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select store_id from public.users where user_id = auth.uid()
$$;
