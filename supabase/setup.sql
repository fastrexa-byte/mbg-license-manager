-- Jalankan di Supabase SQL Editor setelah memastikan nama kolom tabel inti cocok.
-- Buat akun Super Admin terlebih dahulu melalui Authentication > Users.
-- Ganti UUID di bagian paling bawah dengan User UID akun tersebut.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'super_admin' check (role = 'super_admin'),
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
alter table public.licenses enable row level security;
alter table public.devices enable row level security;
alter table public.license_events enable row level security;

-- Admin hanya dapat membaca baris identitas admin miliknya sendiri.
drop policy if exists "admin can read own admin record" on public.admin_users;
create policy "admin can read own admin record" on public.admin_users
for select to authenticated using (user_id = auth.uid());

-- Dashboard dapat membaca data operasional hanya untuk akun Super Admin.
drop policy if exists "super admin read licenses" on public.licenses;
create policy "super admin read licenses" on public.licenses
for select to authenticated using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

drop policy if exists "super admin read devices" on public.devices;
create policy "super admin read devices" on public.devices
for select to authenticated using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

drop policy if exists "super admin read license events" on public.license_events;
create policy "super admin read license events" on public.license_events
for select to authenticated using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

-- PENTING: setelah akun dibuat di Authentication, jalankan perintah ini dengan UUID akunmu.
-- insert into public.admin_users (user_id) values ('GANTI-DENGAN-USER-UUID');
