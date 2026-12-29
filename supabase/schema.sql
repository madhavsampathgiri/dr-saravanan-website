-- =====================================================================
-- Dr. Saravanan consultation portal: database, security rules, storage.
--
-- Run this whole file ONCE in Supabase: Dashboard -> SQL Editor -> New
-- query -> paste -> Run. It is safe to run again (it replaces functions
-- and policies, and skips tables that already exist).
--
-- Who can see what (enforced by the database, not just the website):
--   * Anyone:   the start times of open, unbooked slots. Nothing else.
--   * Patient:  their own profile, bookings, questionnaire and reports.
--               Questionnaire and uploads from sign-up (not if declined);
--               consultation booking only once confirmed.
--   * Doctor:   everything. An account becomes the doctor's only by the
--               SQL at the bottom of this file, never from the website.
-- =====================================================================

-- ---------- Tables ----------------------------------------------------

create table if not exists public.profiles (
  id           uuid primary key references auth.users on delete cascade,
  role         text not null default 'patient' check (role in ('patient', 'doctor')),
  full_name    text not null default '',
  email        text,
  phone        text,
  country      text,
  -- new: booked a discovery call, waiting for the doctor.
  -- confirmed: the doctor accepted them; health forms and uploads open.
  status       text not null default 'new' check (status in ('new', 'confirmed', 'declined')),
  created_at   timestamptz not null default now(),
  status_at    timestamptz
);

-- A time the doctor has opened for booking.
create table if not exists public.slots (
  id          uuid primary key default gen_random_uuid(),
  starts_at   timestamptz not null unique,
  kind        text not null check (kind in ('discovery', 'consultation')),
  minutes     int  not null check (minutes between 5 and 120),
  created_at  timestamptz not null default now()
);

create table if not exists public.bookings (
  id            uuid primary key default gen_random_uuid(),
  slot_id       uuid references public.slots on delete set null,
  patient_id    uuid not null references public.profiles on delete cascade,
  kind          text not null check (kind in ('discovery', 'consultation')),
  starts_at     timestamptz not null,
  minutes       int  not null,
  status        text not null default 'booked' check (status in ('booked', 'completed', 'cancelled', 'no_show')),
  meeting_link  text,
  created_at    timestamptz not null default now(),
  cancelled_at  timestamptz
);
-- A slot can hold only one live booking.
create unique index if not exists bookings_one_per_slot on public.bookings (slot_id) where status <> 'cancelled';
create index if not exists bookings_patient on public.bookings (patient_id);
create index if not exists bookings_starts on public.bookings (starts_at);

create table if not exists public.questionnaires (
  patient_id    uuid primary key references public.profiles on delete cascade,
  answers       jsonb not null default '{}'::jsonb,
  consent_at    timestamptz,
  submitted_at  timestamptz,
  updated_at    timestamptz not null default now()
);

create table if not exists public.reports (
  id            uuid primary key default gen_random_uuid(),
  patient_id    uuid not null references public.profiles on delete cascade,
  storage_path  text not null unique,
  file_name     text not null,
  size_bytes    bigint,
  uploaded_at   timestamptz not null default now(),
  reviewed_at   timestamptz
);
create index if not exists reports_patient on public.reports (patient_id);

-- ---------- Helper checks --------------------------------------------

create or replace function public.is_doctor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'doctor');
$$;

create or replace function public.is_confirmed_patient() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'patient' and status = 'confirmed');
$$;

create or replace function public.is_active_patient() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'patient' and status <> 'declined');
$$;

-- ---------- Booking ---------------------------------------------------

-- Internal: book p_slot for p_patient. Used by sign-up and by book_slot().
create or replace function public._book(p_patient uuid, p_slot uuid) returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  s slots;
  p profiles;
  b bookings;
begin
  select * into p from profiles where id = p_patient;
  if p.id is null or p.role <> 'patient' then
    raise exception 'Only patient accounts can book.' using errcode = 'P0001';
  end if;

  select * into s from slots where id = p_slot for update;
  if s.id is null or s.starts_at < now() + interval '1 hour' then
    raise exception 'SLOT_TAKEN' using errcode = 'P0001';
  end if;
  if exists (select 1 from bookings where slot_id = s.id and status <> 'cancelled') then
    raise exception 'SLOT_TAKEN' using errcode = 'P0001';
  end if;

  if s.kind = 'consultation' and p.status <> 'confirmed' then
    raise exception 'Consultations can be booked once Dr. Saravanan has confirmed you.' using errcode = 'P0001';
  end if;
  if s.kind = 'discovery' and exists (
    select 1 from bookings where patient_id = p.id and kind = 'discovery' and status in ('booked', 'completed')
  ) then
    raise exception 'You already have a discovery call.' using errcode = 'P0001';
  end if;
  if p.status = 'declined' then
    raise exception 'Please contact the clinic to book.' using errcode = 'P0001';
  end if;

  insert into bookings (slot_id, patient_id, kind, starts_at, minutes)
  values (s.id, p.id, s.kind, s.starts_at, s.minutes)
  returning * into b;
  return b;
end $$;
revoke all on function public._book(uuid, uuid) from public, anon, authenticated;

-- Book a slot as the signed-in patient.
create or replace function public.book_slot(p_slot uuid) returns public.bookings
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please log in.' using errcode = 'P0001'; end if;
  return _book(auth.uid(), p_slot);
end $$;

-- A patient cancels one of their own upcoming bookings.
create or replace function public.cancel_my_booking(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update bookings set status = 'cancelled', cancelled_at = now()
   where id = p_booking and patient_id = auth.uid() and status = 'booked' and starts_at > now();
  if not found then raise exception 'This booking can no longer be cancelled online.' using errcode = 'P0001'; end if;
end $$;

-- Open, unbooked slots, for the booking pages. Readable without logging in;
-- returns only times, never who booked what.
create or replace function public.available_slots(p_kind text)
returns table (id uuid, starts_at timestamptz, minutes int)
language sql stable security definer set search_path = public as $$
  select s.id, s.starts_at, s.minutes from slots s
   where s.kind = p_kind
     and s.starts_at > now() + interval '1 hour'
     and s.starts_at < now() + interval '60 days'
     and not exists (select 1 from bookings b where b.slot_id = s.id and b.status <> 'cancelled')
   order by s.starts_at;
$$;

-- The doctor confirms or declines a patient.
create or replace function public.set_patient_status(p_patient uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_doctor() then raise exception 'Not allowed.' using errcode = 'P0001'; end if;
  if p_status not in ('new', 'confirmed', 'declined') then raise exception 'Bad status.'; end if;
  update profiles set status = p_status, status_at = now() where id = p_patient and role = 'patient';
end $$;

-- ---------- New sign-ups ---------------------------------------------
-- Every new login gets a patient profile. If the sign-up form chose a
-- discovery call slot, it is booked in the same step, so a sign-up and its
-- booking succeed or fail together.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into profiles (id, email, full_name, phone, country)
  values (new.id, new.email,
          left(coalesce(meta->>'full_name', ''), 120),
          left(meta->>'phone', 40),
          left(meta->>'country', 60));

  if meta ? 'slot_id' and (meta->>'slot_id') ~ '^[0-9a-fA-F-]{36}$' then
    perform _book(new.id, (meta->>'slot_id')::uuid);
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row level security ---------------------------------------

alter table public.profiles       enable row level security;
alter table public.slots          enable row level security;
alter table public.bookings       enable row level security;
alter table public.questionnaires enable row level security;
alter table public.reports        enable row level security;

-- Column rights: patients may edit only these profile fields; the doctor
-- may only change booking status and meeting link. Role and status change
-- only through the functions above.
revoke all on public.profiles, public.slots, public.bookings, public.questionnaires, public.reports from anon, authenticated;
grant select on public.profiles, public.bookings, public.questionnaires, public.reports to authenticated;
grant update (full_name, phone, country) on public.profiles to authenticated;
grant select, insert, delete on public.slots to authenticated;
grant update (status, meeting_link) on public.bookings to authenticated;
grant insert, update on public.questionnaires to authenticated;
grant insert, delete on public.reports to authenticated;
grant update (reviewed_at) on public.reports to authenticated;

grant execute on function public.available_slots(text) to anon, authenticated;
grant execute on function public.book_slot(uuid), public.cancel_my_booking(uuid),
                          public.set_patient_status(uuid, text),
                          public.is_doctor(), public.is_confirmed_patient(), public.is_active_patient() to authenticated;

-- profiles
drop policy if exists "profiles read"   on public.profiles;
drop policy if exists "profiles update" on public.profiles;
create policy "profiles read"   on public.profiles for select to authenticated using (id = auth.uid() or is_doctor());
create policy "profiles update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- slots: the doctor manages them; a booked slot cannot be removed.
drop policy if exists "slots doctor read"   on public.slots;
drop policy if exists "slots doctor add"    on public.slots;
drop policy if exists "slots doctor remove" on public.slots;
create policy "slots doctor read"   on public.slots for select to authenticated using (is_doctor());
create policy "slots doctor add"    on public.slots for insert to authenticated with check (is_doctor());
create policy "slots doctor remove" on public.slots for delete to authenticated using (
  is_doctor() and not exists (select 1 from public.bookings b where b.slot_id = slots.id and b.status <> 'cancelled'));

-- bookings: made only through book_slot(); the doctor updates them.
drop policy if exists "bookings read"          on public.bookings;
drop policy if exists "bookings doctor update" on public.bookings;
create policy "bookings read"          on public.bookings for select to authenticated using (patient_id = auth.uid() or is_doctor());
create policy "bookings doctor update" on public.bookings for update to authenticated using (is_doctor()) with check (is_doctor());

-- questionnaires: written by the patient (unless declined), read by them and the doctor.
drop policy if exists "questionnaire read"   on public.questionnaires;
drop policy if exists "questionnaire add"    on public.questionnaires;
drop policy if exists "questionnaire update" on public.questionnaires;
create policy "questionnaire read"   on public.questionnaires for select to authenticated using (patient_id = auth.uid() or is_doctor());
create policy "questionnaire add"    on public.questionnaires for insert to authenticated with check (patient_id = auth.uid() and is_active_patient());
create policy "questionnaire update" on public.questionnaires for update to authenticated
  using (patient_id = auth.uid() and is_active_patient()) with check (patient_id = auth.uid());

-- reports (the file list; the files themselves are in Storage below)
drop policy if exists "reports read"          on public.reports;
drop policy if exists "reports add"           on public.reports;
drop policy if exists "reports remove"        on public.reports;
drop policy if exists "reports doctor review" on public.reports;
create policy "reports read"   on public.reports for select to authenticated using (patient_id = auth.uid() or is_doctor());
create policy "reports add"    on public.reports for insert to authenticated with check (
  patient_id = auth.uid() and is_active_patient() and storage_path like auth.uid()::text || '/%');
create policy "reports remove" on public.reports for delete to authenticated using (patient_id = auth.uid() and reviewed_at is null);
create policy "reports doctor review" on public.reports for update to authenticated using (is_doctor()) with check (is_doctor());

-- ---------- File storage for medical reports -------------------------
-- Private bucket: files are reachable only through short-lived links that
-- the website requests for the patient or the doctor. 10 MB, PDF or image.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reports', 'reports', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "report files upload" on storage.objects;
drop policy if exists "report files read"   on storage.objects;
drop policy if exists "report files delete" on storage.objects;
create policy "report files upload" on storage.objects for insert to authenticated with check (
  bucket_id = 'reports' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_patient());
create policy "report files read" on storage.objects for select to authenticated using (
  bucket_id = 'reports' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_doctor()));
create policy "report files delete" on storage.objects for delete to authenticated using (
  bucket_id = 'reports' and (storage.foldername(name))[1] = auth.uid()::text);

-- =====================================================================
-- MAKE THE DOCTOR'S ACCOUNT (run separately, after the doctor's login
-- exists: Authentication -> Users -> Add user, with the doctor's email
-- and a password). Replace the email, then run:
--
--   update public.profiles set role = 'doctor', status = 'confirmed',
--          full_name = 'Dr. Saravanan'
--    where email = 'doctor@example.com';
-- =====================================================================

-- ---------- Test payments (migration 003) ----------------------------
create table if not exists public.payments (
  id           uuid primary key default gen_random_uuid(),
  receipt_no   text not null unique,
  patient_id   uuid not null references public.profiles on delete cascade,
  paid_at      timestamptz not null default now(),
  description  text not null check (char_length(description) <= 200),
  amount       numeric(10,2) not null check (amount > 0 and amount <= 100000),
  currency     text not null check (currency in ('INR', 'USD')),
  method       text not null check (method in ('card', 'upi', 'netbanking')),
  booking_id   uuid references public.bookings on delete set null,
  plan_id      text check (plan_id is null or char_length(plan_id) <= 40),
  is_test      boolean not null default true
);
create index if not exists payments_patient on public.payments (patient_id, paid_at desc);
-- One payment per booking.
create unique index if not exists payments_one_per_booking on public.payments (booking_id) where booking_id is not null;

create table if not exists public.subscriptions (
  patient_id   uuid primary key references public.profiles on delete cascade,
  plan_id      text not null check (char_length(plan_id) <= 40),
  started_at   timestamptz not null default now(),
  renews_at    timestamptz not null,
  cancelled    boolean not null default false,
  is_test      boolean not null default true
);

alter table public.payments      enable row level security;
alter table public.subscriptions enable row level security;
revoke all on public.payments, public.subscriptions from anon, authenticated;
grant select on public.payments, public.subscriptions to authenticated;

drop policy if exists "payments read"      on public.payments;
drop policy if exists "subscriptions read" on public.subscriptions;
create policy "payments read"      on public.payments      for select to authenticated using (patient_id = auth.uid() or is_doctor());
create policy "subscriptions read" on public.subscriptions for select to authenticated using (patient_id = auth.uid() or is_doctor());

-- Record a TEST payment for the signed-in patient. p_months > 0 with a
-- plan id starts (or switches) their test plan.
create or replace function public.record_test_payment(
  p_description text, p_amount numeric, p_currency text, p_method text,
  p_booking uuid default null, p_plan text default null, p_months int default null
) returns public.payments
language plpgsql security definer set search_path = public as $$
declare
  r payments;
begin
  if auth.uid() is null then raise exception 'Please log in.' using errcode = 'P0001'; end if;
  if not exists (select 1 from profiles where id = auth.uid() and role = 'patient') then
    raise exception 'Only patients can make payments.' using errcode = 'P0001';
  end if;
  if p_booking is not null and not exists (
    select 1 from bookings where id = p_booking and patient_id = auth.uid() and status in ('booked', 'completed')
  ) then
    raise exception 'That appointment was not found.' using errcode = 'P0001';
  end if;
  if p_booking is not null and exists (select 1 from payments where booking_id = p_booking) then
    raise exception 'This appointment is already paid.' using errcode = 'P0001';
  end if;

  insert into payments (receipt_no, patient_id, description, amount, currency, method, booking_id, plan_id, is_test)
  values ('TEST-' || upper(substr(md5(gen_random_uuid()::text), 1, 8)), auth.uid(),
          left(p_description, 200), p_amount, p_currency, p_method, p_booking, p_plan, true)
  returning * into r;

  if p_plan is not null and coalesce(p_months, 0) between 1 and 12 then
    insert into subscriptions (patient_id, plan_id, started_at, renews_at, cancelled, is_test)
    values (auth.uid(), p_plan, now(), now() + make_interval(months => p_months), false, true)
    on conflict (patient_id) do update
      set plan_id = excluded.plan_id, started_at = excluded.started_at,
          renews_at = excluded.renews_at, cancelled = false, is_test = true;
  end if;
  return r;
end $$;

-- Cancel or resume the signed-in patient's plan.
create or replace function public.set_my_plan_cancelled(p_cancelled boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update subscriptions set cancelled = p_cancelled where patient_id = auth.uid();
end $$;

-- Remove the signed-in patient's TEST receipts and plan (never real ones).
create or replace function public.clear_my_test_payments() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from payments where patient_id = auth.uid() and is_test;
  delete from subscriptions where patient_id = auth.uid() and is_test;
end $$;

revoke all on function public.record_test_payment(text, numeric, text, text, uuid, text, int),
                       public.set_my_plan_cancelled(boolean), public.clear_my_test_payments() from public, anon;
grant execute on function public.record_test_payment(text, numeric, text, text, uuid, text, int),
                          public.set_my_plan_cancelled(boolean), public.clear_my_test_payments() to authenticated;
