# SIM-BMA — Sistem Peminjaman Ruangan & Sarpras Biro Manajemen Aset Kampus

Aplikasi web full-stack terintegrasi (React + Tailwind CSS + Express + Prisma + PostgreSQL) untuk penugasan Proyek Akhir **Pemrograman Web (ET234305 | Semester 3 | Departemen Teknologi Informasi ITS)**.

---

## 1. Analisis Singkat Proses Bisnis

### Pengguna Aplikasi
1. **Pemohon (Unit Kerja / Departemen / Ormawa / Panitia Kegiatan Kampus)**  
   Mengajukan permohonan peminjaman ruangan publik kampus (**Aula**, **Auditorium**, **Ruang Sidang**, **Ruang Seminar**) beserta peralatan pendukung acara (**Sarpras**) dalam satu pengajuan, serta memantau status verifikasi hingga pengembalian.
2. **Petugas Biro Manajemen Aset (BMA)**  
   Mengelola master ruangan, fasilitas bawaan ruangan, kategori aset, dan stok peralatan; memverifikasi kelayakan jadwal dan stok; menyetujui/menolak; mencatat pengambilan (*check-in*) dan pengembalian kondisi baik/rusak; serta memantau dashboard secara otomatis.

### Permasalahan
- Pengajuan peminjaman aula/auditorium dan peralatan pendukung di BMA masih dilakukan terpisah secara manual (surat/spreadsheet).
- Sering terjadi **bentrok jadwal ruangan (*double booking*)** dan ketidaksesuaian kapasitas peserta.
- Stok peralatan tidak sinkron ketika beberapa kegiatan disetujui bersamaan, rawan tindakan ganda, dan kondisi barang saat dikembalikan (baik vs rusak) tidak tercatat rapi.

### Hasil yang Ingin Dicapai
- Satu alur terpadu untuk peminjaman **Ruangan Saja**, **Peralatan Saja**, atau **Ruangan + Peralatan**.
- Validasi otomatis di backend untuk perpindahan status, batas kapasitas/stok, pencegahan bentrok jadwal, dan anti tindakan ganda dengan transaksi atomik (`prisma.$transaction`) + pencatatan audit log.
- Dashboard monitoring real-time yang akurat terhadap seluruh data lintas halaman pagination.

### Alur Status & Tindakan yang Diizinkan (6 Status, 2 Percabangan Keputusan)

```mermaid
flowchart LR
  A[DIAJUKAN] -->|Setujui + Cek Jadwal & Potong Stok| B[DISETUJUI]
  A -->|Tolak + Alasan| C[DITOLAK]
  B -->|Mulai / Ambil Kunci & Alat| D[BERLANGSUNG]
  B -->|Batalkan + Kembalikan Stok| E[DIBATALKAN]
  D -->|Selesai + Kembalikan Baik/Rusak| F[SELESAI]
```

| Status | Tindakan yang Diizinkan |
|---|---|
| `DIAJUKAN` | Edit pengajuan, hapus pengajuan, **Setujui** (`→ DISETUJUI`), **Tolak** (`→ DITOLAK` dengan alasan wajib) |
| `DISETUJUI` | **Mulai / Check-in** (`→ BERLANGSUNG`), **Batalkan** (`→ DIBATALKAN` dengan alasan wajib; stok dikembalikan) |
| `BERLANGSUNG` | **Selesai & Kembalikan** (`→ SELESAI`, input jumlah kembali baik vs rusak per peralatan) |
| `DITOLAK` / `DIBATALKAN` / `SELESAI` | Hanya lihat detail & riwayat `LogAktivitas` *(status final)* |

---

## 2. Pemodelan Database Relasional (ERD — 8 Tabel)

- **Relasi Induk–Detail:** `Peminjaman` (1) → `DetailPeminjaman` (N)
- **Relasi Many-to-Many (Tabel Penghubung Eksplisit):**
  1. `Ruangan` ↔ `Fasilitas` melalui tabel penghubung `RuanganFasilitas`
  2. `Peminjaman` ↔ `Peralatan` melalui tabel penghubung `DetailPeminjaman`
- **Audit Log Transaksi:** `LogAktivitas` tercatat otomatis di dalam setiap transaksi basis data.

```mermaid
erDiagram
  KATEGORI_ASET ||--o{ PERALATAN : memiliki
  RUANGAN ||--o{ RUANGAN_FASILITAS : mempunyai
  FASILITAS ||--o{ RUANGAN_FASILITAS : terpasang_pada
  RUANGAN |o--o{ PEMINJAMAN : dipinjam_dalam
  PEMINJAMAN ||--o{ DETAIL_PEMINJAMAN : berisi
  PERALATAN ||--o{ DETAIL_PEMINJAMAN : dipinjam_pada
  PEMINJAMAN ||--o{ LOG_AKTIVITAS : mencatat

  KATEGORI_ASET {
    int id PK
    string kode UK
    string nama UK
    string deskripsi
  }
  PERALATAN {
    int id PK
    string kodeAlat UK
    string nama
    int kategoriId FK
    int stokTotal
    int stokTersedia
    int stokRusak
    string satuan
    string lokasiGudang
  }
  RUANGAN {
    int id PK
    string kodeRuangan UK
    string nama
    enum tipe
    string gedung
    string lantai
    int kapasitas
    enum statusOperasional
  }
  FASILITAS {
    int id PK
    string kode UK
    string nama UK
    string deskripsi
  }
  RUANGAN_FASILITAS {
    int ruanganId PK, FK
    int fasilitasId PK, FK
  }
  PEMINJAMAN {
    int id PK
    string kodeBooking UK
    string namaKegiatan
    string organisasiPemohon
    string penanggungJawab
    string kontak
    int ruanganId FK
    int jumlahPeserta
    datetime waktuMulai
    datetime waktuSelesai
    enum status
    string catatanAdmin
  }
  DETAIL_PEMINJAMAN {
    int id PK
    int peminjamanId FK
    int peralatanId FK
    int jumlahPinjam
    int jumlahKembaliBaik
    int jumlahKembaliRusak
    string catatanKondisi
  }
  LOG_AKTIVITAS {
    int id PK
    int peminjamanId FK
    string aksi
    enum statusSebelum
    enum statusSesudah
    string keterangan
    string aktor
    datetime createdAt
  }
```

### Dataset Awal (`dataset/*.csv`)
Folder [`dataset/`](./dataset) berisi 7 file CSV realistis konteks Biro Manajemen Aset Kampus yang dibaca langsung oleh [`backend/prisma/seed.js`](./backend/prisma/seed.js):
- `kategori_aset.csv` (5 kategori sarpras)
- `fasilitas.csv` (8 fasilitas ruangan)
- `ruangan.csv` (8 ruangan: Auditorium Utama, Aula Gedung Pusat, Auditorium Fakultas Teknologi, Aula Student Center, Ruang Sidang Senat, Teater A/B, dan Aula Serbaguna Timur berstatus `PERAWATAN`)
- `ruangan_fasilitas.csv` (42 relasi M:N ruangan–fasilitas)
- `peralatan.csv` (16 jenis peralatan sarpras)
- `peminjaman.csv` (36 transaksi lintas semua 6 status dari November 2026 hingga Februari 2027 untuk kalender beberapa bulan ke depan & 3+ halaman pagination)
- `detail_peminjaman.csv` (73 baris rincian peralatan)

---

## 3. Aturan Bisnis & Transaksi Basis Data (Backend)

1. **Pembatasan Perpindahan Status:** Diatur oleh `ALLOWED_TRANSITIONS` di `backend/src/services/peminjamanService.js`; transisi ilegal ditolak (`400 Bad Request`).
2. **Pemeriksaan Batas Berdasarkan Data Tersimpan:**
   - `jumlahPeserta <= ruangan.kapasitas` dan `ruangan.statusOperasional === "TERSEDIA"`.
   - `waktuSelesai > waktuMulai` dengan durasi maksimal 72 jam.
   - Setiap item saat persetujuan harus memenuhi `peralatan.stokTersedia >= jumlahPinjam`.
3. **Pencegahan Tindakan Ganda & Bertentangan (Concurrency-Safe):**
   - **Anti Bentrok Jadwal Ruangan (*Double Booking*):** Mengunci baris ruangan (`SELECT ... FOR UPDATE`) sebelum memeriksa irisan jadwal di dalam transaksi sehingga persetujuan paralel tidak lolos bersamaan; menolak `409 Conflict` jika ruangan sudah berstatus `DISETUJUI` atau `BERLANGSUNG`.
   - **Advisory Lock Nomor Booking:** `generateKodeBooking` menggunakan `pg_advisory_xact_lock` agar kode `BMA-YYYY-XXXX` aman dari race condition.
   - **Anti Tindakan Ganda & Race Hapus:** Conditional atomic update (`status` / `deleteMany`) mencegah persetujuan/pembatalan/pengembalian/hapus ganda (`409 Conflict`), serta `startPeminjaman` memblokir ruangan berstatus `PERAWATAN`.
   - **Validasi Skema Zod & RBAC Ringan:** Seluruh body request divalidasi dengan `zod` (mengembalikan `fieldErrors` per kolom pada `400 Bad Request`). Endpoint persetujuan & master aset dibatasi ke role `PETUGAS_BMA` (mengembalikan `403 Forbidden` jika diakses oleh sesi `PEMOHON`).
4. **Transaksi Atomik (`prisma.$transaction`) + Log + Rollback:**
   - `POST /api/peminjaman/:id/approve` memperbarui status, memvalidasi bentrok ruangan, mengurangi `stokTersedia` semua peralatan, dan menulis `LogAktivitas` dalam satu transaksi. Jika jadwal ruangan bentrok **atau** salah satu alat stoknya tidak cukup, seluruh perubahan otomatis di-rollback.
   - `POST /api/peminjaman/:id/cancel` dan `POST /api/peminjaman/:id/complete` juga berjalan secara transaksional beserta pencatatan `LogAktivitas`.

---

## 4. Ringkasan Endpoint API Express

| Method | Endpoint | Keterangan |
|---|---|---|
| `GET` | `/api/health` | Status server API |
| `POST / GET` | `/api/auth/login`, `/api/auth/demo-switch`, `/api/auth/me` | Autentikasi token HMAC & pengalihan akun demo (`PETUGAS_BMA` vs `PEMOHON`) |
| `GET` | `/api/options` | Opsi dropdown (ruangan, peralatan, kategori, fasilitas, status, tipe) |
| `GET` | `/api/dashboard` | Rekap monitoring lintas seluruh halaman + `trenBulanan` untuk grafik tren bulanan |
| `GET` | `/api/audit-log` | Rekam jejak `LogAktivitas` lintas transaksi (khusus `PETUGAS_BMA`) dengan filter aksi, status, dan pencarian |
| `GET` | `/api/peminjaman/kalender` | Jadwal kalender ketersediaan harian (**hanya** `DISETUJUI` & `BERLANGSUNG`; `Pending`/`Ditolak`/`Dibatalkan` tidak ditampilkan) |
| `POST / GET` | `/api/peminjaman/upload-dokumen`, `/api/peminjaman/:id/dokumen` | Unggah (`multer`, PDF <= 5 MB, cek magic bytes `%PDF-`), pratinjau inline, dan unduh surat permohonan PDF |
| `GET / POST` | `/api/peminjaman` | Daftar (`search`, `status`, `ruanganId`, `tipePeminjaman`, `tanggalDari`, `tanggalSampai`, `includeConflicts=true`, `sortBy`, `sortOrder`, `page`, `limit`) & buat baru |
| `GET / PUT / DELETE` | `/api/peminjaman/:id` | Detail + pratinjau konflik & stok kurang, ubah (`DIAJUKAN`), hapus (`DIAJUKAN`) |
| `POST` | `/api/peminjaman/:id/approve` | Setujui pengajuan (khusus `PETUGAS_BMA`; transaksi atomik + cek bentrok + potong stok + log) |
| `POST` | `/api/peminjaman/:id/reject` | Tolak pengajuan (khusus `PETUGAS_BMA`; wajib alasan + log) |
| `POST` | `/api/peminjaman/:id/start` | Mulai / serah terima kunci & alat (`DISETUJUI → BERLANGSUNG`) |
| `POST` | `/api/peminjaman/:id/cancel` | Batalkan (`DISETUJUI → DIBATALKAN`, kembalikan stok + log) |
| `POST` | `/api/peminjaman/:id/complete` | Pengembalian baik/rusak (`BERLANGSUNG → SELESAI`, update stok + log) |
| `GET / POST / PUT / DELETE` | `/api/ruangan` | CRUD master ruangan (tulis khusus `PETUGAS_BMA`) & relasi M:N `RuanganFasilitas` |
| `GET / POST / DELETE` | `/api/fasilitas` | CRUD master fasilitas ruangan (tulis khusus `PETUGAS_BMA`) |
| `GET / POST / PUT / DELETE` | `/api/peralatan` | CRUD master peralatan sarpras (tulis khusus `PETUGAS_BMA`) |
| `GET / POST / PUT / DELETE` | `/api/kategori` | CRUD master kategori aset (tulis khusus `PETUGAS_BMA`) |

### Akun Demo RBAC (`/masuk` & Role Switcher Sidebar)
- **Petugas BMA (`PETUGAS_BMA`):** `admin@bma.its.ac.id` / `bma2026` — Akses penuh panel persetujuan (`/admin`), audit log (`/audit-log`), pengembalian aset, serta CRUD master ruangan & peralatan.
- **Pemohon Unit (`PEMOHON`):** `pemohon@its.ac.id` / `its2026` — Mengajukan & mengedit pengajuan (`DIAJUKAN`) beserta lampiran surat permohonan PDF, melihat kalender/daftar/katalog; menu admin (`Panel Admin`, `Audit Log`) disembunyikan & rute admin dilindungi guard `403`.

---

## 5. Cara Menjalankan Aplikasi di Localhost

### Prasyarat
- Node.js v20+ & npm
- PostgreSQL lokal (bisa via `docker compose up -d`) **atau** database PostgreSQL di **Neon**

### Langkah 1 — Siapkan Database PostgreSQL
**Opsi A (PostgreSQL Lokal dengan Docker):**
```bash
docker compose up -d
```
**Opsi B (PostgreSQL Lokal manual / Neon):**
Salin `backend/.env.example` menjadi `backend/.env`, lalu isi `DATABASE_URL` sesuai koneksi PostgreSQL lokal atau Neon Anda.

### Langkah 2 — Jalankan Backend (Express + Prisma)
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev
```
Backend berjalan di `http://localhost:4000`.

### Langkah 3 — Jalankan Frontend (React + Vite + Tailwind CSS)
Buka terminal baru:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend berjalan di `http://localhost:5173`.

---

## 6. Pengujian 3 Skenario Uji Wajib

### Pengujian Otomatis (Unit Business Flow & Skenario DB)
Jalankan unit test state machine, filter query builder, validasi Zod, RBAC, dan logic guard tanpa memerlukan database aktif:
```bash
cd backend
npm test
```
Setelah migrasi dan seed PostgreSQL selesai, jalankan skenario integrasi end-to-end terhadap database:
```bash
cd backend
npm run test:scenarios
```

### Pengujian Manual Melalui Antarmuka (Data Seed Siap Demo)
1. **Alur Berhasil (Positive Case):**  
   Buka detail **`BMA-2026-0023`** (*Seminar Nasional Kecerdasan Buatan* — Aula Gedung Pusat + 1 Proyektor Laser + 2 Mikrofon Wireless + 20 Kursi Lipat + 2 Meja Registrasi) → klik **Setujui** (stok keempat alat berkurang & log bertambah) → klik **Mulai / Serahkan** → klik **Catat Pengembalian & Selesaikan** (stok kembali utuh).
2. **Negative Cases & Rollback Transaksi:**
   - **Bentrok Jadwal Auditorium + Rollback:** Buka **`BMA-2026-0021`** (*Konser Amal Paduan Suara Mahasiswa*, Auditorium Utama `15 Des 10:00–15:00`, bentrok dengan `BMA-2026-0015`) → klik **Setujui** → ditolak `409 Conflict`, status tetap `DIAJUKAN`, stok proyektor/mic/kursi tidak berkurang.
   - **Stok Tidak Mencukupi + Rollback:** Buka **`BMA-2026-0022`** (*Pameran Tugas Akhir*, minta 3 Proyektor Laser saat tersisa 1 + 3 Mikrofon Wireless) → klik **Setujui** → ditolak `400 Bad Request`, status tetap `DIAJUKAN`, stok Mikrofon Wireless tetap utuh.
   - **Permintaan Berulang:** Kirim ulang `POST /api/peminjaman/:id/approve` pada **`BMA-2026-0015`** (sudah `DISETUJUI`) → ditolak `409 Conflict`, stok tetap sama.
   - **Kapasitas Melebihi Batas:** Di halaman `/peminjaman/baru`, pilih *Ruang Sidang Senat Utama* (kapasitas 80) dan isi 200 peserta → ditolak `400 Bad Request`.
3. **Dashboard Sesuai Data Lintas Halaman Pagination:**  
   Buka `/dashboard`, pilih filter *Ruangan = Auditorium Utama Graha Kampus* (atau tanpa filter), catat angka total & per status, lalu klik **Cocokkan di Daftar →** dan ubah pagination ke 5 data/halaman untuk memverifikasi seluruh halaman cocok dengan rekap Dashboard.

---

## 7. Pembagian Kontribusi Anggota Kelompok

| Anggota (GitHub) | NRP | Area Kepemilikan & Kontribusi Utama |
|---|---|---|
| `muhammadfathurrahman317-oss` (Fathur) | *(Isi NRP)* | **Core Business Flow, Transactions & RBAC:** `peminjamanService.js` (state machine 6 status, `FOR UPDATE` row lock, `pg_advisory_xact_lock`, rollback atomik), `middleware/auth.js`, `RequireAdminRoute.jsx`, `AdminApprovalPage.jsx`, `AuditLogPage.jsx` |
| `verdyaa` | *(Isi NRP)* | **Database Schema, Seed & Master Asset CRUD:** Perancangan ERD, `schema.prisma` (8 tabel) & migrasi, dataset CSV, `prisma/seed.js`, CRUD API & UI Master (`ruangan.js`, `fasilitas.js`, `peralatan.js`, `kategori.js`, `RuanganPage.jsx`, `PeralatanPage.jsx`) |
| `Rehangg26` | *(Isi NRP)* | **Booking Form, PDF Upload & Detail Lifecycle:** `pdfUpload.js` (upload PDF `multer` + validasi `%PDF-`), `validation.js` (Zod), `routes/peminjaman.js`, `PeminjamanFormPage.jsx`, `PeminjamanDetailPage.jsx`, modal konfirmasi & pengembalian |
| `bomasahya` | *(Isi NRP)* | **Dashboard Analytics, Calendar & Filtering:** `routes/dashboard.js` (`trenBulanan` & agregasi lintas pagination), `DashboardPage.jsx`, `PixelMatrixChart.jsx`, `KalenderPage.jsx`, `PeminjamanListPage.jsx` (sinkronisasi URL filter) |
| *(Anggota 5 — isi GitHub)* | *(Isi NRP)* | **UI Design System, Navigation, Testing & Docs:** `Layout.jsx`, `LandingPage.jsx`, `LoginPage.jsx`, komponen UI monochrome, `tests/businessFlow.test.js`, `tests/scenarios.test.js`, `README.md` & screenshot demo |

---

## 8. Tangkapan Layar Aplikasi

*(Tambahkan screenshot hasil demo localhost di folder `docs/screenshots/` dan tautkan di bawah ini sebelum pengumpulan)*
- `docs/screenshots/01-dashboard.png` — Dashboard Monitoring (auto-refresh & filter)
- `docs/screenshots/02-daftar-peminjaman.png` — Daftar Peminjaman dengan pencarian, filter, pengurutan, dan pagination
- `docs/screenshots/03-form-peminjaman.png` — Formulir Pengajuan Ruangan (Aula/Auditorium) + Peralatan
- `docs/screenshots/04-detail-dan-rollback.png` — Halaman Detail, aksi status, bukti rollback bentrok jadwal/stok, dan timeline LogAktivitas
- `docs/screenshots/05-master-ruangan-peralatan.png` — Master Ruangan (M:N Fasilitas) & Master Peralatan
