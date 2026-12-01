# RUAGENTS 🟢

Command center konten **Kira & Nofri**: brand, tugas otomatis, overdue, talent reminder, kirim reminder ke pasangan, kalender, statistik, dan push notifikasi ke iPhone + Android.

- **Frontend:** React + Vite, PWA (bisa di-install ke home screen) → di-host di **Vercel**
- **Backend:** **Supabase** (database, login, realtime, cron, Edge Function untuk push)
- Semua gratis untuk pemakaian 2 orang.

---

## Setup (sekali saja, ±30 menit)

Siapkan file **`RUAGENTS-kunci-rahasia.txt`** (dikirim terpisah dari zip ini — jangan di-upload ke GitHub).

### 1. Bikin project Supabase
1. Buka **supabase.com** → *Start your project* → login pakai GitHub.
2. *New project* → nama `ruagents`, bikin password database (simpan), **Region: Southeast Asia (Singapore)** → *Create*.
3. Tunggu ±2 menit sampai project siap.

### 2. Bikin database
1. Menu kiri **SQL Editor** → *New query*.
2. Buka file `supabase/migrations/0001_init.sql`, copy **semua** isinya, paste, klik **Run**. Harus muncul *Success*.
3. Menu **Authentication → Users → Add user → Create new user**:
   - Email Kira + password, centang **Auto Confirm User** → *Create*.
   - Ulangi untuk Nofri.
4. Buka `supabase/seed.sql`, ganti `kira@email.com` dan `nofri@email.com` dengan 2 email tadi. Paste ke SQL Editor (query baru) → **Run**.
   → Ini bikin profil Kira (owner) & Nofri, 8 brand awal, dan tugas hari ini.
5. Biar orang lain nggak bisa daftar: **Authentication → Sign In / Providers** → matikan **Allow new users to sign up** → *Save*.

### 3. Pasang Edge Function untuk push notifikasi
1. Menu **Edge Functions** → *Deploy a new function* → **Via Editor**.
2. Nama function: `send-push` (harus persis).
3. Hapus contoh kodenya, paste isi file `supabase/functions/send-push/index.ts` → **Deploy**.
4. Buka function `send-push` → tab **Details / Settings** → matikan **Enforce JWT verification (Verify JWT)** → *Save*.
5. Menu **Edge Functions → Secrets** → tambahkan 4 secret (nilainya dari file kunci rahasia):
   | Name | Value |
   |---|---|
   | `VAPID_PUBLIC_KEY` | dari file kunci |
   | `VAPID_PRIVATE_KEY` | dari file kunci |
   | `VAPID_SUBJECT` | `mailto:email-kamu@gmail.com` |
   | `CRON_SECRET` | dari file kunci |

### 4. Nyalakan jadwal otomatis
1. Buka `supabase/cron.sql`. Ganti:
   - `https://PROJECT-REF.supabase.co` → **Project URL** kamu (ada di **Project Settings → Data API**, atau di URL dashboard: `supabase.com/dashboard/project/<PROJECT-REF>`).
   - `CRON_SECRET_YANG_SAMA_DENGAN_DI_EDGE_FUNCTION` → CRON_SECRET dari file kunci.
2. Paste ke SQL Editor → **Run**.

Sekarang tiap jam 00:00 WIB tugas harian dibuat otomatis, dan tiap menit server ngecek reminder yang perlu dikirim.

### 5. Upload kode ke GitHub
1. Unzip `ruagents.zip`.
2. Buka repo `ruagents` kamu di github.com → **uploading an existing file** (atau *Add file → Upload files*).
3. Drag **semua isi** folder `ruagents` (folder `src`, `public`, `supabase`, file `package.json`, dll.) ke halaman itu → **Commit changes**.

### 6. Online-kan di Vercel
1. Buka **vercel.com** → *Sign up* pakai GitHub.
2. **Add New… → Project** → pilih repo `ruagents` → *Import*.
3. Framework otomatis **Vite**. Buka **Environment Variables**, isi 3 ini:
   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | Project URL Supabase (`https://xxxx.supabase.co`) |
   | `VITE_SUPABASE_ANON_KEY` | **Project Settings → API Keys** → `anon` / *publishable* key |
   | `VITE_VAPID_PUBLIC_KEY` | VAPID_PUBLIC_KEY dari file kunci |
4. **Deploy**. Setelah selesai kamu dapat link, mis. `ruagents.vercel.app`.

> Ganti env variable nanti? Ubah di *Settings → Environment Variables*, lalu *Deployments → … → Redeploy*.

### 7. Install di HP
**Kira — iPhone (iOS 16.4 ke atas):**
1. Buka link Vercel di **Safari** → login.
2. Tap **Share** (kotak panah ke atas) → **Add to Home Screen** → *Add*.
3. Tutup Safari, buka **RUAGENTS dari ikon di home screen**, login lagi.
4. Tap avatar kamu (kiri atas) → nyalakan **Push notifikasi** → *Allow*.
   (Push di iPhone cuma jalan kalau dibuka dari ikon home screen.)

**Nofri — Android:**
1. Buka link di **Chrome** → login.
2. Tap **⋮ → Install app / Add to Home screen**.
3. Buka dari ikonnya → tap avatar → nyalakan **Push notifikasi** → *Allow*.

### 8. Tes
- Di HP Kira tap tombol hijau tengah → kirim reminder ke Nofri → HP Nofri bunyi dalam ±1 menit.
- Di menu avatar ada tombol **Kirim notifikasi tes** (tes lokal di HP itu).
- Cek log server: Supabase → Edge Functions → `send-push` → **Logs**, atau SQL: `select * from cron.job_run_details order by start_time desc limit 10;`

---

## Cara kerja singkat

| Fitur | Di mana |
|---|---|
| Tugas harian otomatis (`Brand – Post 1..n`) | fungsi SQL `generate_tasks()` — jalan 00:00 WIB + tiap app dibuka |
| Kuota mingguan/fleksibel | dibuat Senin, disebar dalam seminggu, deadline Minggu |
| Overdue | tugas belum Done & deadline lewat → tetap tampil, **tidak pernah dihapus** |
| Talent reminder | trigger SQL: kalau tugas punya talent → Warm-up (default 30 mnt sebelum), Shooting, Upload (kalau talent = uploader) |
| Produksi ≠ talent | jadi talent tidak otomatis jadi creator/uploader |
| Kirim reminder ke pasangan | tabel `messages` → push tiap 15 mnt sampai di-“Siap!” (maks 8x) |
| Notifikasi harian | jam di menu avatar (per orang): briefing, mulai, progress, sisa, review |
| Brand baru / lepas deal | menu **Kelola brand** (khusus owner). Lepas = arsip, riwayat aman. Hapus permanen = ikut hapus tugasnya |
| Realtime | perubahan di HP satu langsung muncul di HP lain |

**Akses:** Kira = owner (semua brand, semua tugas, kelola brand). Nofri = member (tugas yang dia kerjakan/upload + reminder talent dia).

## Ngoding lokal (opsional)
```bash
npm install
cp .env.example .env   # isi 3 variabel
npm run dev
```

## Troubleshooting
- **“Akun belum terdaftar”** → email login belum ada di `seed.sql`. Edit email-nya & run lagi.
- **Push nggak nyampe** → (1) push sudah dinyalakan di HP itu? (2) secrets Edge Function lengkap? (3) Verify JWT sudah dimatikan? (4) `cron.sql` sudah dijalankan dengan URL & secret yang benar? Cek Logs `send-push`.
- **iPhone nggak ada opsi push** → harus dibuka dari ikon Home Screen, bukan dari tab Safari.
- **Tugas hari ini kosong** → pastikan brand aktif & `deal_until` belum lewat. Buka ulang app (otomatis generate).
- **Mau ganti nama/role** → Supabase → Table Editor → `profiles`.
