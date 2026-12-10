# Tumbuh — Monitoring Karyawan dan Evaluasi Kinerja

Aplikasi Laravel 13, Inertia, React, TypeScript, dan Tailwind untuk pengelolaan
karyawan, kontrak PKWT, penempatan kebun/unit pada Regional 1–8, serta penilaian
kinerja.

## Fitur

- Dashboard karyawan, tren nilai, distribusi regional, dan pengingat kontrak.
- Input karyawan, impor CSV, pembaruan berdasarkan NIK, ekspor, arsip, dan pemulihan.
- Evaluasi individu dan unggahan kolektif per kebun untuk periode harian, bulanan,
  atau tahunan. Template CSV dapat diunduh dari aplikasi.
- Validasi setiap baris impor, transaksi menyeluruh, dan riwayat unggahan.
- Daftar kandidat pengangkatan berdasarkan nilai rata-rata.
- Login/logout, pengaturan akun, dan manajemen pengguna oleh admin.

## Peran

| Akses                                          | Admin | Petugas Input |
| ---------------------------------------------- | ----- | ------------- |
| Input karyawan dan penilaian baru              | Ya    | Ya            |
| Impor data baru dan unduh template             | Ya    | Ya            |
| Edit data / ganti nilai periode yang sudah ada | Ya    | Tidak         |
| Ekspor laporan, arsip, dan pemulihan           | Ya    | Tidak         |
| Kelola pengguna dan reset password             | Ya    | Tidak         |

Otorisasi diperiksa di server. Pendaftaran mandiri dinonaktifkan.

## Instalasi lokal

Gunakan PHP 8.5, Composer 2, Node.js 22, npm, serta ekstensi SQLite/PDO SQLite.

```sh
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate
npm ci
npm run build
```

Atur `APP_URL` di `.env` sesuai alamat aplikasi. Konfigurasi awal menggunakan
SQLite, session database, dan antrean database.

Buat akun awal:

```sh
php artisan workspace:create-user admin@example.com --name="Admin Pusat" --role=admin
php artisan workspace:create-user input@example.com --name="Petugas Input" --role=input
```

Perintah menampilkan password acak saat akun dibuat; tidak ada password akun
bawaan di kode. Pengguna berikutnya dapat dikelola melalui menu **Manajemen User**.

Data demonstrasi opsional, hanya untuk database yang belum memiliki karyawan:

```sh
php artisan db:seed --class=WorkforceSeeder
```

Seeder menambahkan 248 karyawan fiktif dan riwayat penilaian. Data karyawan lokal
dan akun dari instalasi lain tidak disertakan dalam repositori.

Jalankan aplikasi:

```sh
php artisan serve
```

Untuk pengembangan frontend, jalankan `npm run dev` pada terminal lain, atau
gunakan Laravel Herd dengan domain `.test`. Buka `/login`.

## Pemeriksaan

```sh
composer ci:check
npm run build
```

Pemeriksaan mencakup format/lint frontend, TypeScript, Pint, PHPStan, serta
pengujian fitur, otorisasi, impor CSV, dan migrasi regional.

## Catatan penggunaan

- Gunakan template CSV terbaru dari menu PKWT atau penilaian kolektif.
- Impor gagal seluruhnya jika ada baris tidak valid; hasil kesalahan menyebutkan
  nomor baris untuk diperbaiki.
- Pengingat kontrak dan kandidat pengangkatan merupakan alat bantu peninjauan.
  Kandidat ditampilkan berdasarkan nilai rata-rata minimal 85; keputusan akhir
  dilakukan melalui proses organisasi.
- Konfigurasi email diperlukan untuk mengirim tautan reset password.
- `.env`, database SQLite, log, `vendor`, `node_modules`, dan build lokal
  dikecualikan dari Git. Buat `.env` dan akun baru untuk setiap instalasi.

## Menjalankan di server

Arahkan document root ke folder `public`, gunakan HTTPS, atur `APP_ENV=production`
dan `APP_DEBUG=false`, konfigurasi database/email, lalu jalankan:

```sh
composer install --no-dev --optimize-autoloader
npm ci
npm run build
php artisan migrate --force
php artisan optimize
```

Jangan jalankan Vite development server di produksi. Jalankan queue worker jika
menggunakan pekerjaan antrean. Unggah kode ke GitHub tidak otomatis menerbitkan
aplikasi ke hosting.
