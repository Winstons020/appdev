-- 0006: Private bucket for ticket photos. Path format: <store_id>/<file>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ticket-photos', 'ticket-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Tenants upload photos to their store folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'ticket-photos'
    and public.my_role() = 'tenant'
    and (storage.foldername(name))[1] = public.my_store_id()::text
  );

create policy "Tenants read their store photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'ticket-photos'
    and public.my_role() = 'tenant'
    and (storage.foldername(name))[1] = public.my_store_id()::text
  );

create policy "Staff read all ticket photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'ticket-photos'
    and public.my_role() in ('admin', 'technician', 'management')
  );
