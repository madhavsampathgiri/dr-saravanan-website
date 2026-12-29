-- 2026-12-29: test payments saved to the patient's account.
--
-- Stores RECEIPTS ONLY: what was paid for, amount, currency, date, method
-- type (card / UPI / net banking) and a test flag. Card numbers, expiry,
-- CVC, UPI IDs, bank names and names on cards are never sent here and
-- there are no columns for them.
--
-- Patients see only their own receipts and plan; the doctor sees all.
-- Nobody writes these tables directly: rows are added only through the
-- functions below, which always use the signed-in patient's id and always
-- mark rows as test. A real payment provider (e.g. Razorpay) must record
-- real payments from its server webhook, not from the browser.
-- Safe to run more than once.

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
