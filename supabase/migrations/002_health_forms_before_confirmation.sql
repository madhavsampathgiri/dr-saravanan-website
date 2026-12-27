-- 2026-12-27: patients can fill in the health questionnaire and upload
-- reports as soon as they have a login, without waiting for the doctor to
-- confirm them. Patients the doctor has declined stay locked out.
-- Booking a consultation still needs confirmation (unchanged).
-- Safe to run more than once. Already included in schema.sql.

create or replace function public.is_active_patient() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'patient' and status <> 'declined');
$$;
grant execute on function public.is_active_patient() to authenticated;

drop policy if exists "questionnaire add"    on public.questionnaires;
drop policy if exists "questionnaire update" on public.questionnaires;
create policy "questionnaire add"    on public.questionnaires for insert to authenticated with check (patient_id = auth.uid() and is_active_patient());
create policy "questionnaire update" on public.questionnaires for update to authenticated
  using (patient_id = auth.uid() and is_active_patient()) with check (patient_id = auth.uid());

drop policy if exists "reports add" on public.reports;
create policy "reports add" on public.reports for insert to authenticated with check (
  patient_id = auth.uid() and is_active_patient() and storage_path like auth.uid()::text || '/%');

drop policy if exists "report files upload" on storage.objects;
create policy "report files upload" on storage.objects for insert to authenticated with check (
  bucket_id = 'reports' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_patient());
