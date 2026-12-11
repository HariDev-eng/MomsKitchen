-- Amma's Kitchen: run this entire file in Supabase SQL Editor.
-- All timestamps are stored as timestamptz. Meal period is derived using Asia/Kolkata.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null default 'student' check (role in ('admin','student')),
  created_at timestamptz not null default now()
);

create table if not exists public.dishes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(10,2) not null check (price > 0),
  image_url text,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.meal_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.profiles(id),
  dish_id uuid not null references public.dishes(id),
  dish_name text not null default '',
  dish_image_url text,
  quantity integer not null check (quantity between 1 and 30),
  unit_price numeric(10,2) not null default 0,
  total_price numeric(10,2) not null default 0,
  meal_period text not null default 'night' check (meal_period in ('morning','afternoon','night')),
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id),
  amount numeric(10,2) not null check (amount > 0),
  description text,
  period_start date,
  period_end date,
  status text not null default 'unpaid' check (status in ('unpaid','partially_paid','paid')),
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id),
  student_id uuid not null references public.profiles(id),
  amount numeric(10,2) not null check (amount > 0),
  method text not null default 'cash',
  paid_at timestamptz not null default now()
);

create index if not exists meal_entries_student_created_idx on public.meal_entries(student_id, created_at desc);
create index if not exists meal_entries_status_created_idx on public.meal_entries(status, created_at desc);
create index if not exists bills_student_created_idx on public.bills(student_id, created_at desc);

-- Create a profile automatically for every new Auth user. New users are students by default.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), 'student')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- The database sets the immutable price snapshot and meal period.
create or replace function public.prepare_meal_entry()
returns trigger language plpgsql security definer set search_path = public as $$
declare d public.dishes%rowtype; local_time time;
begin
  if tg_op = 'INSERT' then
    if new.student_id is null then new.student_id := auth.uid(); end if;
    select * into d from public.dishes where id = new.dish_id and is_available = true;
    if not found then raise exception 'Dish is unavailable'; end if;
    new.dish_name := d.name;
    new.dish_image_url := d.image_url;
    new.unit_price := d.price;
    new.total_price := d.price * new.quantity;
    local_time := (now() at time zone 'Asia/Kolkata')::time;
    if local_time >= time '05:00' and local_time < time '11:00' then new.meal_period := 'morning';
    elsif local_time >= time '11:00' and local_time < time '16:00' then new.meal_period := 'afternoon';
    else new.meal_period := 'night';
    end if;
    new.status := 'pending';
    new.created_at := now();
  else
    -- Admin can change only status. Protect the financial and identity fields.
    if new.student_id <> old.student_id or new.dish_id <> old.dish_id or
       new.quantity <> old.quantity or new.unit_price <> old.unit_price or
       new.total_price <> old.total_price or new.meal_period <> old.meal_period or
       new.dish_name <> old.dish_name or new.created_at <> old.created_at then
      raise exception 'Meal details cannot be edited after submission';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists meal_entry_prepare on public.meal_entries;
create trigger meal_entry_prepare before insert or update on public.meal_entries
for each row execute function public.prepare_meal_entry();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Update bill status whenever payment is added.
create or replace function public.refresh_bill_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare total_paid numeric(10,2); bill_total numeric(10,2);
begin
  select amount into bill_total from public.bills where id = new.bill_id;
  select coalesce(sum(amount),0) into total_paid from public.payments where bill_id = new.bill_id;
  update public.bills set status = case when total_paid >= bill_total then 'paid'
    when total_paid > 0 then 'partially_paid' else 'unpaid' end where id = new.bill_id;
  return new;
end;
$$;
drop trigger if exists payment_updates_bill on public.payments;
create trigger payment_updates_bill after insert on public.payments
for each row execute function public.refresh_bill_status();

alter table public.profiles enable row level security;
alter table public.dishes enable row level security;
alter table public.meal_entries enable row level security;
alter table public.bills enable row level security;
alter table public.payments enable row level security;

-- Profiles: each student sees only their own profile; admin sees all.
drop policy if exists "profile read self or admin" on public.profiles;
create policy "profile read self or admin" on public.profiles for select
using (id = auth.uid() or public.is_admin());
drop policy if exists "admin update profiles" on public.profiles;
create policy "admin update profiles" on public.profiles for update
using (public.is_admin()) with check (public.is_admin());

-- Dishes are visible to authenticated users; only admin manages them.
drop policy if exists "authenticated read dishes" on public.dishes;
create policy "authenticated read dishes" on public.dishes for select to authenticated using (true);
drop policy if exists "admin insert dishes" on public.dishes;
create policy "admin insert dishes" on public.dishes for insert to authenticated with check (public.is_admin());
drop policy if exists "admin update dishes" on public.dishes;
create policy "admin update dishes" on public.dishes for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin delete dishes" on public.dishes;
create policy "admin delete dishes" on public.dishes for delete to authenticated using (public.is_admin());

-- Students can only create their own entries. They can read only pending entries of their own.
-- Admin can read and update all entries. Verified/rejected entries disappear from student view.
drop policy if exists "read pending own or admin all" on public.meal_entries;
create policy "read pending own or admin all" on public.meal_entries for select to authenticated
using (public.is_admin() or (student_id = auth.uid() and status = 'pending'));
drop policy if exists "student insert own meal" on public.meal_entries;
create policy "student insert own meal" on public.meal_entries for insert to authenticated
with check (student_id = auth.uid() and status = 'pending');
drop policy if exists "admin update meal status" on public.meal_entries;
create policy "admin update meal status" on public.meal_entries for update to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Billing and payments are strictly admin-only.
drop policy if exists "admin bills only" on public.bills;
create policy "admin bills only" on public.bills for all to authenticated
using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin payments only" on public.payments;
create policy "admin payments only" on public.payments for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Storage bucket for dish photos. Public reads are okay because these are menu photos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dish-images','dish-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists "public read dish photos" on storage.objects;
create policy "public read dish photos" on storage.objects for select using (bucket_id = 'dish-images');
drop policy if exists "admin upload dish photos" on storage.objects;
create policy "admin upload dish photos" on storage.objects for insert to authenticated
with check (bucket_id = 'dish-images' and public.is_admin());
drop policy if exists "admin update dish photos" on storage.objects;
create policy "admin update dish photos" on storage.objects for update to authenticated
using (bucket_id = 'dish-images' and public.is_admin()) with check (bucket_id = 'dish-images' and public.is_admin());
drop policy if exists "admin delete dish photos" on storage.objects;
create policy "admin delete dish photos" on storage.objects for delete to authenticated
using (bucket_id = 'dish-images' and public.is_admin());

-- IMPORTANT: after creating your own admin Auth user, promote it once:
-- update public.profiles set role='admin', full_name='Amma' where id='YOUR_AUTH_USER_UUID';
