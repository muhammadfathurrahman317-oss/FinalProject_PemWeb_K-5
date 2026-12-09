import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../lib/errors.js";
import { STATUS_LIST, buildPeminjamanWhere } from "../services/peminjamanService.js";

const router = Router();

const MONTH_NAMES_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function buildMonthlyTrend(records = []) {
  const buckets = new Map();
  for (const row of records) {
    const d = new Date(row.waktuMulai);
    if (Number.isNaN(d.getTime())) continue;
    const year = d.getFullYear();
    const month = d.getMonth();
    const key = `${year}-${String(month + 1).padStart(2, "0")}`;
    const label = `${MONTH_NAMES_ID[month]} ${year}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        bulanKey: key,
        label,
        total: 0,
        aktifDisetujui: 0,
        pendingSelesai: 0,
        ditolakBatal: 0,
      });
    }
    const entry = buckets.get(key);
    entry.total += 1;
    if (row.status === "DISETUJUI" || row.status === "BERLANGSUNG") {
      entry.aktifDisetujui += 1;
    } else if (row.status === "DIAJUKAN" || row.status === "SELESAI") {
      entry.pendingSelesai += 1;
    } else {
      entry.ditolakBatal += 1;
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.bulanKey.localeCompare(b.bulanKey));
}

/**
 * GET /api/dashboard
 * Menghitung seluruh ringkasan langsung dari seluruh record di database yang memenuhi filter
 * (tidak terpotong pagination), sehingga selalu akurat dengan seluruh halaman daftar.
 */
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const where = buildPeminjamanWhere(req.query);

    const [
      totalPeminjaman,
      statusGroups,
      ruanganGroups,
      ruanganDanAlatCount,
      ruanganSajaCount,
      peralatanSajaCount,
      allRuangan,
      allKategori,
      peralatanStokMenipis,
      jadwalAktif,
      aktivitasTerbaru,
      trendRows,
    ] = await Promise.all([
      prisma.peminjaman.count({ where }),
      prisma.peminjaman.groupBy({
        by: ["status"],
        where,
        _count: { _all: true },
      }),
      prisma.peminjaman.groupBy({
        by: ["ruanganId"],
        where: { AND: [where, { ruanganId: { not: null } }] },
        _count: { _all: true },
      }),
      prisma.peminjaman.count({
        where: { AND: [where, { ruanganId: { not: null }, detailPeminjamans: { some: {} } }] },
      }),
      prisma.peminjaman.count({
        where: { AND: [where, { ruanganId: { not: null }, detailPeminjamans: { none: {} } }] },
      }),
      prisma.peminjaman.count({
        where: { AND: [where, { ruanganId: null, detailPeminjamans: { some: {} } }] },
      }),
      prisma.ruangan.findMany({
        orderBy: { nama: "asc" },
        select: {
          id: true,
          kodeRuangan: true,
          nama: true,
          tipe: true,
          gedung: true,
          kapasitas: true,
          statusOperasional: true,
        },
      }),
      prisma.kategoriAset.findMany({
        orderBy: { nama: "asc" },
        include: {
          peralatans: {
            select: {
              id: true,
              stokTotal: true,
              stokTersedia: true,
              stokRusak: true,
            },
          },
        },
      }),
      prisma.peralatan.findMany({
        where: { stokTersedia: { lte: 2 } },
        orderBy: [{ stokTersedia: "asc" }, { nama: "asc" }],
        include: { kategori: { select: { nama: true } } },
      }),
      prisma.peminjaman.findMany({
        where: {
          AND: [where, { status: { in: ["BERLANGSUNG", "DISETUJUI"] } }],
        },
        orderBy: { waktuMulai: "asc" },
        take: 8,
        include: {
          ruangan: { select: { id: true, nama: true, tipe: true, gedung: true } },
          _count: { select: { detailPeminjamans: true } },
        },
      }),
      prisma.logAktivitas.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        include: {
          peminjaman: {
            select: { id: true, kodeBooking: true, namaKegiatan: true },
          },
        },
      }),
      prisma.peminjaman.findMany({
        where,
        select: { waktuMulai: true, status: true },
        orderBy: { waktuMulai: "asc" },
      }),
    ]);

    const statusCountMap = new Map(statusGroups.map((g) => [g.status, g._count._all]));
    const ringkasanStatus = STATUS_LIST.map((st) => ({
      status: st,
      jumlah: statusCountMap.get(st) || 0,
    }));

    const ruanganCountMap = new Map(ruanganGroups.map((g) => [g.ruanganId, g._count._all]));
    const ringkasanRuangan = allRuangan
      .map((r) => ({
        ...r,
        totalPeminjaman: ruanganCountMap.get(r.id) || 0,
      }))
      .sort((a, b) => b.totalPeminjaman - a.totalPeminjaman || a.nama.localeCompare(b.nama));

    const tipeMap = new Map();
    for (const r of ringkasanRuangan) {
      const prev = tipeMap.get(r.tipe) || { tipe: r.tipe, jumlahRuangan: 0, totalPeminjaman: 0 };
      prev.jumlahRuangan += 1;
      prev.totalPeminjaman += r.totalPeminjaman;
      tipeMap.set(r.tipe, prev);
    }

    const ringkasanKategoriPeralatan = allKategori.map((kat) => {
      const stokTotal = kat.peralatans.reduce((acc, p) => acc + p.stokTotal, 0);
      const stokTersedia = kat.peralatans.reduce((acc, p) => acc + p.stokTersedia, 0);
      const stokRusak = kat.peralatans.reduce((acc, p) => acc + p.stokRusak, 0);
      const sedangDipinjam = Math.max(0, stokTotal - stokTersedia - stokRusak);
      return {
        id: kat.id,
        kode: kat.kode,
        nama: kat.nama,
        jumlahJenisAlat: kat.peralatans.length,
        stokTotal,
        stokTersedia,
        stokRusak,
        sedangDipinjam,
      };
    });

    const totalStokAlat = ringkasanKategoriPeralatan.reduce((acc, k) => acc + k.stokTotal, 0);
    const totalTersediaAlat = ringkasanKategoriPeralatan.reduce((acc, k) => acc + k.stokTersedia, 0);
    const totalDipinjamAlat = ringkasanKategoriPeralatan.reduce((acc, k) => acc + k.sedangDipinjam, 0);
    const totalRusakAlat = ringkasanKategoriPeralatan.reduce((acc, k) => acc + k.stokRusak, 0);

    res.json({
      generatedAt: new Date().toISOString(),
      appliedFilters: {
        search: req.query.search || "",
        status: req.query.status || "",
        ruanganId: req.query.ruanganId || "",
        tipePeminjaman: req.query.tipePeminjaman || "",
        tanggalDari: req.query.tanggalDari || "",
        tanggalSampai: req.query.tanggalSampai || "",
      },
      kpi: {
        totalPeminjaman,
        menungguVerifikasi: statusCountMap.get("DIAJUKAN") || 0,
        sedangBerlangsung: statusCountMap.get("BERLANGSUNG") || 0,
        disetujuiMendatang: statusCountMap.get("DISETUJUI") || 0,
        selesai: statusCountMap.get("SELESAI") || 0,
        totalRuangan: allRuangan.length,
        ruanganTersedia: allRuangan.filter((r) => r.statusOperasional === "TERSEDIA").length,
        totalStokAlat,
        totalTersediaAlat,
        totalDipinjamAlat,
        totalRusakAlat,
      },
      trenBulanan: buildMonthlyTrend(trendRows),
      ringkasanStatus,
      ringkasanTipePeminjaman: [
        { tipe: "RUANGAN_DAN_PERALATAN", label: "Ruangan + Peralatan", jumlah: ruanganDanAlatCount },
        { tipe: "RUANGAN_SAJA", label: "Ruangan Saja", jumlah: ruanganSajaCount },
        { tipe: "PERALATAN_SAJA", label: "Peralatan Saja", jumlah: peralatanSajaCount },
      ],
      ringkasanTipeRuangan: Array.from(tipeMap.values()),
      ringkasanRuangan,
      ringkasanKategoriPeralatan,
      peralatanStokMenipis,
      jadwalAktif,
      aktivitasTerbaru,
    });
  })
);

export default router;
