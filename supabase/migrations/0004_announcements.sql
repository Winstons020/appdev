-- 0004: New announcement -> one notification for every tenant.
create function public.notify_new_announcement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, announcement_id, message, type)
  select u.user_id, new.announcement_id, new.title, 'announcement'
  from public.users u
  where u.role = 'tenant';
  return new;
end;
$$;

create trigger announcements_after_insert
  after insert on public.announcements
  for each row execute function public.notify_new_announcement();
