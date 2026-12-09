import assert from "node:assert/strict";
import "dotenv/config";
import { createApp } from "../src/app.js";
import { prisma, pool } from "../src/lib/prisma.js";

async function runTests() {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  async function api(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const body = await res.json();
    return { status: res.status, body };
  }

  const createdIds = [];

  try {
    console.log("=== Memulai Pengujian 3 Skenario Wajib BMA Campus Assets ===\n");

    const optionsRes = await api("/options");
    assert.equal(optionsRes.status, 200);
    const aulaPusat = optionsRes.body.ruangans.find((r) => r.kodeRuangan === "RGN-002");
    const auditorium = optionsRes.body.ruangans.find((r) => r.kodeRuangan === "RGN-001");
    const ruangSidang = optionsRes.body.ruangans.find((r) => r.kodeRuangan === "RGN-005");
    const proyektor = optionsRes.body.peralatans.find((p) => p.kodeAlat === "ALT-001");
    const mic = optionsRes.body.peralatans.find((p) => p.kodeAlat === "ALT-003");
    assert.ok(aulaPusat && auditorium && ruangSidang && proyektor && mic, "Data seed utama harus tersedia");

    // -------------------------------------------------------------------------
    // SKENARIO 1: Alur Berhasil End-to-End (DIAJUKAN -> DISETUJUI -> BERLANGSUNG -> SELESAI)
    // -------------------------------------------------------------------------
    console.log("1) Menguji Skenario 1: Alur Berhasil End-to-End...");
    const stokProyektorAwal = proyektor.stokTersedia;
    const stokMicAwal = mic.stokTersedia;

    const createRes = await api("/peminjaman", {
      method: "POST",
      body: JSON.stringify({
        namaKegiatan: "Uji Coba Seminar Teknologi Informasi",
        organisasiPemohon: "Departemen Teknologi Informasi",
        penanggungJawab: "Tim Uji BMA",
        kontak: "081200009999",
        ruanganId: aulaPusat.id,
        jumlahPeserta: 180,
        waktuMulai: "2026-12-28T08:00:00+07:00",
        waktuSelesai: "2026-12-28T14:00:00+07:00",
        items: [
          { peralatanId: proyektor.id, jumlahPinjam: 1 },
          { peralatanId: mic.id, jumlahPinjam: 2 },
        ],
      }),
    });
    assert.equal(createRes.status, 201, `Create gagal: ${JSON.stringify(createRes.body)}`);
    const testId = createRes.body.data.id;
    createdIds.push(testId);
    assert.equal(createRes.body.data.status, "DIAJUKAN");
    assert.equal(createRes.body.data.logAktivitas.length, 1);

    // Approve -> stok berkurang
    const approveRes = await api(`/peminjaman/${testId}/approve`, {
      method: "POST",
      body: JSON.stringify({ catatanAdmin: "Disetujui untuk pengujian", aktor: "Tester BMA" }),
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.status, "DISETUJUI");
    assert.equal(approveRes.body.data.logAktivitas.length, 2);

    const proyektorAfterApprove = await prisma.peralatan.findUnique({ where: { id: proyektor.id } });
    const micAfterApprove = await prisma.peralatan.findUnique({ where: { id: mic.id } });
    assert.equal(proyektorAfterApprove.stokTersedia, stokProyektorAwal - 1);
    assert.equal(micAfterApprove.stokTersedia, stokMicAwal - 2);

    // Start -> BERLANGSUNG
    const startRes = await api(`/peminjaman/${testId}/start`, {
      method: "POST",
      body: JSON.stringify({ aktor: "Tester BMA" }),
    });
    assert.equal(startRes.status, 200);
    assert.equal(startRes.body.data.status, "BERLANGSUNG");

    // Complete -> SELESAI & stok kembali
    const completeRes = await api(`/peminjaman/${testId}/complete`, {
      method: "POST",
      body: JSON.stringify({
        aktor: "Tester BMA",
        catatanAdmin: "Semua alat dikembalikan kondisi baik",
        items: approveRes.body.data.detailPeminjamans.map((d) => ({
          detailId: d.id,
          jumlahKembaliBaik: d.jumlahPinjam,
          jumlahKembaliRusak: 0,
          catatanKondisi: "Baik",
        })),
      }),
    });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.data.status, "SELESAI");
    assert.equal(completeRes.body.data.logAktivitas.length, 4);

    const proyektorAfterReturn = await prisma.peralatan.findUnique({ where: { id: proyektor.id } });
    const micAfterReturn = await prisma.peralatan.findUnique({ where: { id: mic.id } });
    assert.equal(proyektorAfterReturn.stokTersedia, stokProyektorAwal);
    assert.equal(micAfterReturn.stokTersedia, stokMicAwal);
    console.log("   [PASS] Alur berhasil end-to-end, stok sinkron, dan 4 log tercatat.\n");

    // -------------------------------------------------------------------------
    // SKENARIO 2: Positive & Negative Cases (Aturan Bisnis + Rollback Transaksi)
    // -------------------------------------------------------------------------
    console.log("2) Menguji Skenario 2: Positive & Negative Cases + Rollback...");

    // 2A. Negative: Bentrok jadwal Auditorium (BMA-2026-0021 bentrok dengan BMA-2026-0015)
    const bookingConflict = await prisma.peminjaman.findUnique({ where: { kodeBooking: "BMA-2026-0021" } });
    assert.ok(bookingConflict);
    const conflictApproveRes = await api(`/peminjaman/${bookingConflict.id}/approve`, {
      method: "POST",
      body: JSON.stringify({ aktor: "Tester BMA" }),
    });
    assert.equal(conflictApproveRes.status, 409, "Harus 409 Conflict karena jadwal Auditorium bentrok");
    const conflictCheck = await prisma.peminjaman.findUnique({ where: { id: bookingConflict.id } });
    const micAfterConflict = await prisma.peralatan.findUnique({ where: { id: mic.id } });
    assert.equal(conflictCheck.status, "DIAJUKAN", "Status harus tetap DIAJUKAN (rollback)");
    assert.equal(micAfterConflict.stokTersedia, stokMicAwal, "Stok mic harus utuh (rollback)");
    console.log("   [PASS] 2A: Anti bentrok jadwal Auditorium + rollback stok.");

    // 2B. Negative: Stok tidak mencukupi (BMA-2026-0022 minta 3 proyektor saat tersisa 1 + 3 mic)
    const bookingLowStock = await prisma.peminjaman.findUnique({ where: { kodeBooking: "BMA-2026-0022" } });
    assert.ok(bookingLowStock);
    const lowStockApproveRes = await api(`/peminjaman/${bookingLowStock.id}/approve`, {
      method: "POST",
      body: JSON.stringify({ aktor: "Tester BMA" }),
    });
    assert.equal(lowStockApproveRes.status, 400, "Harus 400 karena stok proyektor kurang");
    const lowStockCheck = await prisma.peminjaman.findUnique({ where: { id: bookingLowStock.id } });
    const micAfterLowStock = await prisma.peralatan.findUnique({ where: { id: mic.id } });
    assert.equal(lowStockCheck.status, "DIAJUKAN", "Status harus tetap DIAJUKAN (rollback)");
    assert.equal(micAfterLowStock.stokTersedia, stokMicAwal, "Stok mic tidak ikut berkurang (rollback)");
    console.log("   [PASS] 2B: Stok tidak mencukupi memicu rollback penuh.");

    // 2C. Negative: Permintaan berulang (double approve pada BMA-2026-0015 yang sudah DISETUJUI)
    const alreadyApproved = await prisma.peminjaman.findUnique({ where: { kodeBooking: "BMA-2026-0015" } });
    const doubleApproveRes = await api(`/peminjaman/${alreadyApproved.id}/approve`, {
      method: "POST",
      body: JSON.stringify({ aktor: "Tester BMA" }),
    });
    assert.equal(doubleApproveRes.status, 409, "Double approve harus ditolak 409 Conflict");
    const proyektorAfterDouble = await prisma.peralatan.findUnique({ where: { id: proyektor.id } });
    assert.equal(proyektorAfterDouble.stokTersedia, stokProyektorAwal, "Stok tidak boleh terpotong dua kali");
    console.log("   [PASS] 2C: Permintaan persetujuan ganda ditolak (409) & stok aman.");

    // 2D. Negative: Transisi status ilegal (langsung /complete dari DIAJUKAN)
    const illegalTransitionRes = await api(`/peminjaman/${bookingLowStock.id}/complete`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    assert.equal(illegalTransitionRes.status, 400, "Transisi ilegal DIAJUKAN -> SELESAI harus 400");
    console.log("   [PASS] 2D: Pembatasan perpindahan status (state machine) bekerja.");

    // 2E. Negative: Jumlah peserta melebihi kapasitas Ruang Sidang (80)
    const overCapacityRes = await api("/peminjaman", {
      method: "POST",
      body: JSON.stringify({
        namaKegiatan: "Rapat Besar Melebihi Kapasitas",
        organisasiPemohon: "Unit Uji",
        penanggungJawab: "Tester",
        kontak: "081200001111",
        ruanganId: ruangSidang.id,
        jumlahPeserta: 200,
        waktuMulai: "2026-12-29T09:00:00+07:00",
        waktuSelesai: "2026-12-29T12:00:00+07:00",
        items: [],
      }),
    });
    assert.equal(overCapacityRes.status, 400, "Peserta melebihi kapasitas harus ditolak 400");
    console.log("   [PASS] 2E: Validasi kapasitas ruangan berdasarkan data tersimpan bekerja.");

    // 2F. Positive: Pembatalan dari DISETUJUI mengembalikan stok
    const cancelCreateRes = await api("/peminjaman", {
      method: "POST",
      body: JSON.stringify({
        namaKegiatan: "Uji Pembatalan Pengembalian Stok",
        organisasiPemohon: "Unit Uji",
        penanggungJawab: "Tester",
        kontak: "081200002222",
        ruanganId: null,
        jumlahPeserta: 30,
        waktuMulai: "2026-12-29T09:00:00+07:00",
        waktuSelesai: "2026-12-29T12:00:00+07:00",
        items: [{ peralatanId: mic.id, jumlahPinjam: 2 }],
      }),
    });
    assert.equal(cancelCreateRes.status, 201);
    const cancelId = cancelCreateRes.body.data.id;
    createdIds.push(cancelId);

    const cancelApprove = await api(`/peminjaman/${cancelId}/approve`, {
      method: "POST",
      body: JSON.stringify({ aktor: "Tester BMA" }),
    });
    assert.equal(cancelApprove.status, 200);
    assert.equal((await prisma.peralatan.findUnique({ where: { id: mic.id } })).stokTersedia, stokMicAwal - 2);

    const cancelRes = await api(`/peminjaman/${cancelId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ catatanAdmin: "Acara dibatalkan panitia", aktor: "Tester BMA" }),
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.status, "DIBATALKAN");
    assert.equal((await prisma.peralatan.findUnique({ where: { id: mic.id } })).stokTersedia, stokMicAwal);
    console.log("   [PASS] 2F: Pembatalan dari DISETUJUI mengembalikan stok peralatan.\n");

    // -------------------------------------------------------------------------
    // SKENARIO 3: Dashboard Sesuai Seluruh Data Lintas Halaman Pagination
    // -------------------------------------------------------------------------
    console.log("3) Menguji Skenario 3: Konsistensi Dashboard Lintas Halaman Pagination...");

    async function collectAllPages(queryString) {
      const all = [];
      let page = 1;
      let totalPages = 1;
      while (page <= totalPages) {
        const res = await api(`/peminjaman?${queryString}&page=${page}&limit=5`);
        assert.equal(res.status, 200);
        all.push(...res.body.data);
        totalPages = res.body.pagination.totalPages;
        page += 1;
      }
      return { all, totalPages };
    }

    // 3A. Tanpa filter (seluruh data lintas banyak halaman)
    const dashAll = await api("/dashboard");
    const { all: allRecords, totalPages: pagesAll } = await collectAllPages("sortBy=createdAt&sortOrder=desc");
    assert.ok(pagesAll >= 3, `Harus ada minimal 3 halaman pagination, ditemukan ${pagesAll}`);
    assert.equal(dashAll.body.kpi.totalPeminjaman, allRecords.length);

    for (const item of dashAll.body.ringkasanStatus) {
      const manualCount = allRecords.filter((r) => r.status === item.status).length;
      assert.equal(
        item.jumlah,
        manualCount,
        `Rekap status ${item.status} dashboard (${item.jumlah}) != total lintas halaman (${manualCount})`
      );
    }

    // 3B. Dengan filter ruanganId = Auditorium Utama
    const dashFiltered = await api(`/dashboard?ruanganId=${auditorium.id}`);
    const { all: filteredRecords } = await collectAllPages(`ruanganId=${auditorium.id}`);
    assert.equal(dashFiltered.body.kpi.totalPeminjaman, filteredRecords.length);
    for (const item of dashFiltered.body.ringkasanStatus) {
      const manualCount = filteredRecords.filter((r) => r.status === item.status).length;
      assert.equal(item.jumlah, manualCount);
    }

    console.log(
      `   [PASS] Dashboard 100% cocok dengan seluruh ${allRecords.length} data (${pagesAll} halaman) & data terfilter Auditorium (${filteredRecords.length} data).\n`
    );

    // -------------------------------------------------------------------------
    // SKENARIO 4: Kalender Ketersediaan & Panel Admin Approval
    // -------------------------------------------------------------------------
    console.log("4) Menguji Skenario 4: Logika Kalender (Approved tampil, Pending & Rejected tidak tampil)...");
    const calCreateApprove = await api("/peminjaman", {
      method: "POST",
      body: JSON.stringify({
        namaKegiatan: "Uji Kalender Disetujui",
        organisasiPemohon: "Unit Uji Kalender",
        penanggungJawab: "Admin Uji",
        kontak: "081299990001",
        ruanganId: aulaPusat.id,
        jumlahPeserta: 120,
        waktuMulai: "2027-03-10T08:00:00+07:00",
        waktuSelesai: "2027-03-10T12:00:00+07:00",
        items: [],
      }),
    });
    assert.equal(calCreateApprove.status, 201);
    const calApproveId = calCreateApprove.body.data.id;
    createdIds.push(calApproveId);

    const calCreateReject = await api("/peminjaman", {
      method: "POST",
      body: JSON.stringify({
        namaKegiatan: "Uji Kalender Ditolak",
        organisasiPemohon: "Unit Uji Kalender",
        penanggungJawab: "Admin Uji",
        kontak: "081299990002",
        ruanganId: aulaPusat.id,
        jumlahPeserta: 90,
        waktuMulai: "2027-03-11T08:00:00+07:00",
        waktuSelesai: "2027-03-11T12:00:00+07:00",
        items: [],
      }),
    });
    assert.equal(calCreateReject.status, 201);
    const calRejectId = calCreateReject.body.data.id;
    createdIds.push(calRejectId);

    // Sebelum disetujui (status Pending/DIAJUKAN): keduanya TIDAK boleh muncul di kalender
    const calBefore = await api("/peminjaman/kalender?startDate=2027-03-01&endDate=2027-03-31");
    assert.equal(calBefore.status, 200);
    assert.equal(calBefore.body.data.some((e) => e.id === calApproveId), false, "Pending tidak boleh tampil di kalender");
    assert.equal(calBefore.body.data.some((e) => e.id === calRejectId), false, "Pending tidak boleh tampil di kalender");

    // Setujui satu, Tolak satu
    const doApprove = await api(`/peminjaman/${calApproveId}/approve`, {
      method: "POST",
      body: JSON.stringify({ aktor: "Admin BMA" }),
    });
    assert.equal(doApprove.status, 200);

    const doReject = await api(`/peminjaman/${calRejectId}/reject`, {
      method: "POST",
      body: JSON.stringify({ catatanAdmin: "Ditolak untuk uji arsip admin", aktor: "Admin BMA" }),
    });
    assert.equal(doReject.status, 200);

    // Setelah diproses: yang Approved OTOMATIS muncul di kalender; yang Rejected TIDAK BOLEH muncul
    const calAfter = await api("/peminjaman/kalender?startDate=2027-03-01&endDate=2027-03-31");
    assert.equal(calAfter.status, 200);
    assert.equal(calAfter.body.data.some((e) => e.id === calApproveId), true, "Disetujui wajib tampil di kalender");
    assert.equal(calAfter.body.data.some((e) => e.id === calRejectId), false, "Ditolak tidak boleh tampil di kalender");

    // Tetapi yang Ditolak tetap tercatat di Panel Admin sebagai arsip
    const adminList = await api("/peminjaman?status=DITOLAK&includeConflicts=true&limit=50");
    assert.equal(adminList.status, 200);
    assert.equal(adminList.body.data.some((e) => e.id === calRejectId), true, "Ditolak wajib tetap tersimpan di arsip Admin");

    console.log("   [PASS] Kalender hanya menampilkan Disetujui/Berlangsung; Pending & Ditolak tetap tersembunyi (arsip Admin).\n");

    console.log("=== SEMUA 4 SKENARIO UJI BERHASIL LULUS (100% PASS) ===");
  } finally {
    // Bersihkan record uji agar database kembali persis seperti hasil seed awal
    if (createdIds.length > 0) {
      await prisma.peminjaman.deleteMany({ where: { id: { in: createdIds } } });
    }
    server.close();
    await prisma.$disconnect();
    await pool.end();
  }
}

runTests().catch((err) => {
  console.error("Pengujian GAGAL:", err);
  process.exit(1);
});
