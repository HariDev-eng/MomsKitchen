-- Amma's Kitchen: transparent personal history + admin payment ledger.
-- Run once in Supabase SQL Editor. Safe to re-run for the additive parts.

alter table public.profiles add column if not exists username text;
create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username)) where username is not null;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9_]{3,20}$');

-- Student history: students may read all of their own entries, admin may read all.
drop policy if exists "read pending own or admin all" on public.meal_entries;
drop policy if exists "read own meals or admin all" on public.meal_entries;
create policy "read own meals or admin all" on public.meal_entries
  for select to authenticated
  using (student_id = auth.uid() or public.is_admin());

-- Students can see their own bills and payment history; admin retains full access.
drop policy if exists "admin bills only" on public.bills;
drop policy if exists "read own bills or admin all" on public.bills;
create policy "read own bills or admin all" on public.bills
  for select to authenticated
  using (student_id = auth.uid() or public.is_admin());
drop policy if exists "admin manage bills" on public.bills;
create policy "admin manage bills" on public.bills
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Payments are standalone receipts, not required to be attached to a manually created bill.
alter table public.payments alter column bill_id drop not null;
alter table public.payments add column if not exists description text;

drop policy if exists "admin payments only" on public.payments;
drop policy if exists "read own payments or admin all" on public.payments;
create policy "read own payments or admin all" on public.payments
  for select to authenticated
  using (student_id = auth.uid() or public.is_admin());
drop policy if exists "admin manage payments" on public.payments;
create policy "admin manage payments" on public.payments
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Students may change only their username. Column-level grant prevents changing role/name.
drop policy if exists "student update own username" on public.profiles;
create policy "student update own username" on public.profiles
  for update to authenticated
  using (id = auth.uid() and role = 'student')
  with check (id = auth.uid() and role = 'student');
grant update (username) on public.profiles to authenticated;

-- Username lookup for the existing username + password login screen.
create or replace function public.get_student_login_email(p_username text)
returns text
language sql
security definer
set search_path = ''
as $$
  select u.email::text
  from auth.users u
  join public.profiles p on p.id = u.id
  where lower(p.username) = lower(trim(p_username))
    and p.role = 'student'
  limit 1;
$$;
revoke all on function public.get_student_login_email(text) from public;
grant execute on function public.get_student_login_email(text) to anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.dishes to authenticated;
grant select, insert, update on public.meal_entries to authenticated;
grant select, insert, update, delete on public.bills to authenticated;
grant select, insert, update, delete on public.payments to authenticated;
