UJI COBA WEBSITE

step by step running website:

pastikan file .env namanya sudah tidak ada .example nya

frontend:
npm install (ngga perlu install lagi karena sudah, tapi kalau blm bisa, boleh install lagi)
npm run dev 

backend:
npm install (ngga perlu install lagi karena sudah, tapi kalau blm bisa, boleh install lagi)
npm run prisma:generate
npm run prisma:migrate
npm run prisma:deploy
npm run seed
npm run dev

testing:
npm run test
npm run test:scenarios


1.Start Front-End
- npm install
- npm run dev
![alt text](image.png)

Hasil sukses

2.Start Back-End
- npm install
- prisma
npm run prisma:generate
npm run prisma:migrate
npm run prisma:deploy
- npm run seed
- npm run dev
![alt text](image-1.png)

Hasil akhir:
![alt text](image-2.png)


3.Tes Engine Website
Command: npm run test
Hasil:
> bma-campus-assets-backend@1.0.0 test
> node --test tests/businessFlow.test.js

✔ 1. State machine enforces all 36 (from, to) status transitions (11.7483ms)
✔ 2. buildPeminjamanWhere combines ruanganId and tipePeminjaman via AND without overwriting (4.6393ms)
✔ 3. Zod validation schemas and parseIdParam reject invalid input cleanly (21.9012ms)
✔ 4. Auth tokens and RBAC requireAdmin enforce role separation (3.0592ms)
✔ 5. Service edge cases: completePeminjaman dual-map, startPeminjaman PERAWATAN guard, deletePeminjaman race, normalizeItems & lowStock (5.8085ms)
✔ 6. PDF upload validation: magic bytes, display name sanitization, UUID filename regex, and Zod dokumenPath guard (1.8958ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1285.512
![alt text](image-3.png)

Sukses


4.Uji Coba Skenario
Command: run test:scenarios
Hasil:
> bma-campus-assets-backend@1.0.0 test:scenarios
> node tests/scenarios.test.js

=== Memulai Pengujian 3 Skenario Wajib BMA Campus Assets ===

1) Menguji Skenario 1: Alur Berhasil End-to-End...
(node:4044) DeprecationWarning: Calling client.query() when the client is already executing a query is deprecated and will be removed in pg@9.0. Use async/await or an external async flow control mechanism instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
   [PASS] Alur berhasil end-to-end, stok sinkron, dan 4 log tercatat.

2) Menguji Skenario 2: Positive & Negative Cases + Rollback...
   [PASS] 2A: Anti bentrok jadwal Auditorium + rollback stok.
   [PASS] 2B: Stok tidak mencukupi memicu rollback penuh.
   [PASS] 2C: Permintaan persetujuan ganda ditolak (409) & stok aman.
   [PASS] 2D: Pembatasan perpindahan status (state machine) bekerja.
   [PASS] 2E: Validasi kapasitas ruangan berdasarkan data tersimpan bekerja.
   [PASS] 2F: Pembatalan dari DISETUJUI mengembalikan stok peralatan.

3) Menguji Skenario 3: Konsistensi Dashboard Lintas Halaman Pagination...
   [PASS] Dashboard 100% cocok dengan seluruh 38 data (8 halaman) & data terfilter Auditorium (9 data).

4) Menguji Skenario 4: Logika Kalender (Approved tampil, Pending & Rejected tidak tampil)...
   [PASS] Kalender hanya menampilkan Disetujui/Berlangsung; Pending & Ditolak tetap tersembunyi (arsip Admin).

![alt text](image-4.png)
![alt text](image-5.png)
=== SEMUA 4 SKENARIO UJI BERHASIL LULUS (100% PASS) ===

