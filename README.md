# MBG License Manager

Dashboard web statis untuk mengelola lisensi MBG AI melalui Supabase. Paket ini adalah starter implementasi yang perlu dikonfigurasi dan diuji pada project Supabase sebelum dipakai produksi.

## Isi paket
- `index.html`, `styles.css`, `app.js`: antarmuka dashboard responsif.
- `config.js`: tempat mengisi Project URL dan publishable/anon key.
- `supabase/setup.sql`: tabel admin dan kebijakan baca dashboard.
- `supabase/functions/admin-generate-license/index.ts`: Edge Function generator lisensi yang memeriksa akun Super Admin.
- `supabase/functions/_shared/cors.ts`: konfigurasi CORS.

## 1. Prasyarat Supabase
Paket ini mengasumsikan project sudah memiliki tabel `licenses`, `devices`, dan `license_events`, serta fungsi aktivasi/validasi lisensi yang sudah dibuat sebelumnya. Kolom yang digunakan dashboard/generator:

- `licenses`: `id`, `license_key_hash`, `status`, `duration_days`, `max_devices`, `activated_at`, `expires_at`, `created_at`.
- `devices`: `device_id`, `license_id`, `device_name`, `status`, `last_validation`, `lease_expires_at`, `activated_at`.
- `license_events`: `created_at`, `event_type` atau `type`, `license_id`, `device_id`, `details` atau `message`.

**Periksa skema aktual terlebih dahulu.** Jika nama kolom berbeda atau ada kolom wajib tambahan, sesuaikan query/insert sebelum deployment. Jangan menghapus tabel lama.

## 2. Buat akun Super Admin
1. Buka Supabase Dashboard → Authentication → Users.
2. Buat akun email/password untuk Super Admin.
3. Salin User UID akun tersebut.
4. Buka SQL Editor, jalankan `supabase/setup.sql`.
5. Jalankan perintah berikut dengan UUID yang benar:

```sql
insert into public.admin_users (user_id)
values ('GANTI-DENGAN-USER-UUID');
```

Jangan membuat policy yang memberi akses admin kepada semua user terautentikasi.

## 3. Konfigurasi frontend
Edit `config.js`:

```js
window.MBG_CONFIG = {
  SUPABASE_URL: 'https://PROJECT_REF.supabase.co',
  SUPABASE_ANON_KEY: 'PUBLISHABLE_ATAU_ANON_KEY'
};
```

Gunakan publishable/anon key saja. **Jangan pernah menaruh `service_role` key atau private signing key di file frontend, GitHub, atau extension.**

## 4. Deploy Edge Function generator
Gunakan Supabase CLI dari folder project Supabase yang sudah terhubung ke project yang benar:

```bash
supabase functions deploy admin-generate-license
```

Function menggunakan environment bawaan Supabase `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY`. Service role hanya digunakan di sisi server Edge Function.

Pastikan verifikasi JWT aktif untuk function ini. Function memvalidasi JWT pengguna dan memeriksa keberadaan UUID pada `admin_users` sebelum membuat lisensi.

## 5. Hosting GitHub Pages
1. Buat repository GitHub, misalnya `mbg-license-manager`.
2. Upload isi folder ini ke root repository.
3. Buka Settings → Pages.
4. Pilih Deploy from a branch → `main` → `/ (root)` → Save.
5. Buka URL Pages yang diberikan GitHub.

## 6. Alur penggunaan
- Login dengan akun yang terdaftar di `admin_users`.
- Generate 1–100 kode per batch, durasi 30/90/180/365 hari.
- Kode asli hanya muncul sekali setelah dibuat. Simpan/ekspor secara aman.
- Daftar lisensi, perangkat, dan aktivitas dibaca dari Supabase.

## Batasan versi awal
- Generator membuat kode dan menyimpan SHA-256 hash; tidak menyimpan kode mentah.
- Daftar lisensi menampilkan ID dan metadata, bukan kode lisensi asli.
- Tombol revoke/perpanjang belum diaktifkan pada versi awal karena perlu disesuaikan dengan skema dan kontrak Edge Function yang sudah ada. Jangan mengubah status langsung dari browser.
- Tabel aktivitas bergantung pada nama kolom yang tersedia di `license_events`.
- UI menampilkan hingga 500 baris per tabel; ini bukan laporan audit/pagination final.

## Checklist sebelum dipakai
- Cocokkan skema tabel dengan bagian Prasyarat.
- Uji login admin dan pastikan user non-admin ditolak.
- Uji generate satu kode menggunakan lisensi uji.
- Pastikan extension dapat mengaktifkan kode yang dihasilkan.
- Pastikan `license-activate` menghitung `expires_at` dan menyimpan device sesuai desain yang sudah ada.
- Jangan memasukkan key rahasia ke repository.
