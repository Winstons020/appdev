-- Restrict technicians to photos referenced by their assigned reports.
drop policy "Staff read all ticket photos" on storage.objects;
create policy "Helpdesk and management read ticket photos" on storage.objects for select to authenticated
using (bucket_id = 'ticket-photos' and public.my_role() in ('admin','management'));
create policy "Technicians read assigned ticket photos" on storage.objects for select to authenticated
using (bucket_id = 'ticket-photos' and public.my_role() = 'technician' and exists (
select 1 from public.maintenance_reports r where r.handled_by = auth.uid() and r.photo_url = storage.objects.name
));
