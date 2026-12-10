-- Student payment plans and the payments recorded against them.
--
-- `payments` is one row per student plan (the `payment_plan` column holds the
-- schedule: paid in full, 30/30/40 instalments, or monthly). Each actual
-- payment is a `payment_histories` row pointing back at its plan, with the
-- method and the uploaded transaction screenshot.

create type public.payment_plan_type as enum ('100%', '30/30/40', 'monthly');
create type public.payment_status as enum ('paid', 'unpaid');
create type public.payment_method as enum ('cash', 'banking');

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  payment_plan public.payment_plan_type not null,
  amount numeric(12, 2) not null,
  status public.payment_status not null default 'unpaid',
  created_at timestamptz not null default now()
);

create table public.payment_histories (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  payment_id uuid not null references public.payments(id) on delete cascade,
  amount numeric(12, 2) not null,
  payment_method public.payment_method not null,
  -- Storage object path for the uploaded receipt, not a public URL.
  transaction_screenshot text,
  created_at timestamptz not null default now()
);

create index payments_student_id_idx on public.payments (student_id);
create index payment_histories_student_id_idx on public.payment_histories (student_id);
create index payment_histories_payment_id_idx on public.payment_histories (payment_id);

alter table public.payments enable row level security;
alter table public.payment_histories enable row level security;

-- Admins manage every row; a student only ever reads their own.
create policy "Admin Policy" on public.payments
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Student Policy" on public.payments
  for select to authenticated
  using (public.is_student() and student_id = auth.uid());

create policy "Admin Policy" on public.payment_histories
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Student Policy" on public.payment_histories
  for select to authenticated
  using (public.is_student() and student_id = auth.uid());
