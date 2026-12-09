import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError, asyncHandler } from "../lib/errors.js";
import {
  ALLOWED_TRANSITIONS,
  PEMINJAMAN_INCLUDE,
  approvePeminjaman,
  buildPeminjamanWhere,
  cancelPeminjaman,
  completePeminjaman,
  createPeminjaman,
  deletePeminjaman,
  findRoomScheduleConflict,
  rejectPeminjaman,
  startPeminjaman,
  updatePeminjaman,
} from "../services/peminjamanService.js";

const router = Router();

/**
 * GET /api/peminjaman/kalender
 * Kalender ketersediaan ruangan & aset.
 * ATURAN WAJIB:
 * - Hanya menampilkan peminjaman berstatus DISETUJUI dan BERLANGSUNG.
 * - Pengajuan DIAJUKAN (Pending), DITOLAK (Rejected), dan DIBATALKAN tidak boleh muncul
 *   di kalender agar slot ruangan/tanggal tersebut tetap terlihat kosong dan dapat dipinjam.
 */
router.get(
  "/kalender",
  asyncHandler(async (req, res) => {
    const {
      startDate = "",
      endDate = "",
      ruanganId = "",
      tipeRuangan = "",
      search = "",
    } = req.query;

    const now = new Date();
    const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    let rangeStart = startDate ? new Date(String(startDate)) : defaultStart;
    let rangeEnd = endDate ? new Date(String(endDate)) : defaultEnd;
    if (Number.isNaN(rangeStart.getTime())) rangeStart = defaultStart;
    if (Number.isNaN(rangeEnd.getTime())) rangeEnd = defaultEnd;
    if (String(endDate).length === 10) {
      rangeEnd.setHours(23, 59, 59, 999);
    }

    const where = {
      status: { in: ["DISETUJUI", "BERLANGSUNG"] },
      waktuMulai: { lte: rangeEnd },
      waktuSelesai: { gte: rangeStart },
    };

    if (ruanganId && !Number.isNaN(Number(ruanganId))) {
      where.ruanganId = Number(ruanganId);
    }

    if (tipeRuangan && ["AULA", "AUDITORIUM", "RUANG_SIDANG", "SEMINAR"].includes(tipeRuangan)) {
      where.ruangan = { is: { tipe: tipeRuangan } };
    }

    const trimmed = String(search).trim();
    if (trimmed) {
      where.OR = [
        { kodeBooking: { contains: trimmed, mode: "insensitive" } },
        { namaKegiatan: { contains: trimmed, mode: "insensitive" } },
        { organisasiPemohon: { contains: trimmed, mode: "insensitive" } },
        { penanggungJawab: { contains: trimmed, mode: "insensitive" } },
        { ruangan: { is: { nama: { contains: trimmed, mode: "insensitive" } } } },
      ];
    }

    const events = await prisma.peminjaman.findMany({
      where,
      orderBy: [{ waktuMulai: "asc" }, { id: "asc" }],
      include: {
        ruangan: {
          include: {
            ruanganFasilitas: {
              include: { fasilitas: true },
              orderBy: { fasilitas: { nama: "asc" } },
            },
          },
        },
        detailPeminjamans: {
          orderBy: { id: "asc" },
          include: {
            peralatan: {
              select: { id: true, kodeAlat: true, nama: true, satuan: true },
            },
          },
        },
      },
    });

    res.json({
      data: events,
      meta: {
        rangeStart: rangeStart.toISOString(),
        rangeEnd: rangeEnd.toISOString(),
        includedStatuses: ["DISETUJUI", "BERLANGSUNG"],
        total: events.length,
      },
    });
  })
);

/**
 * GET /api/peminjaman
 * Mendukung pencarian (search), filter (status, ruanganId, tipePeminjaman, tanggalDari/Sampai),
 * pengurutan (sortBy, sortOrder), pagination (page, limit), serta deteksi konflik untuk Panel Admin.
 */
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const where = buildPeminjamanWhere(req.query);
    const includeConflicts = req.query.includeConflicts === "true";

    const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(String(req.query.limit ?? "10"), 10) || 10)
    );
    const skip = (page - 1) * limit;

    const allowedSort = ["waktuMulai", "createdAt", "kodeBooking", "jumlahPeserta", "status", "namaKegiatan"];
    const sortBy = allowedSort.includes(req.query.sortBy) ? req.query.sortBy : "createdAt";
    const sortOrder = req.query.sortOrder === "asc" ? "asc" : "desc";

    const [total, items, statusCounts] = await Promise.all([
      prisma.peminjaman.count({ where }),
      prisma.peminjaman.findMany({
        where,
        orderBy: [{ [sortBy]: sortOrder }, { id: "desc" }],
        skip,
        take: limit,
        include: {
          ruangan: {
            select: {
              id: true,
              kodeRuangan: true,
              nama: true,
              tipe: true,
              gedung: true,
              kapasitas: true,
              statusOperasional: true,
            },
          },
          detailPeminjamans: {
            include: {
              peralatan: {
                select: { id: true, kodeAlat: true, nama: true, satuan: true, stokTersedia: true },
              },
            },
          },
          _count: {
            select: { detailPeminjamans: true, logAktivitas: true },
          },
        },
      }),
      includeConflicts
        ? prisma.peminjaman.groupBy({
            by: ["status"],
            _count: { _all: true },
          })
        : Promise.resolve(null),
    ]);

    let enrichedItems = items;
    if (includeConflicts) {
      enrichedItems = await Promise.all(
        items.map(async (item) => {
          let roomConflict = null;
          let lowStockItems = [];

          if (item.status === "DIAJUKAN") {
            if (item.ruanganId) {
              roomConflict = await findRoomScheduleConflict(prisma, {
                ruanganId: item.ruanganId,
                waktuMulai: item.waktuMulai,
                waktuSelesai: item.waktuSelesai,
                excludeId: item.id,
              });
            }
            lowStockItems = (item.detailPeminjamans || [])
              .filter((d) => d.jumlahPinjam > (d.peralatan?.stokTersedia ?? 0))
              .map((d) => ({
                nama: d.peralatan?.nama,
                diminta: d.jumlahPinjam,
                tersedia: d.peralatan?.stokTersedia ?? 0,
                satuan: d.peralatan?.satuan || "unit",
              }));
          }

          return {
            ...item,
            roomConflict,
            lowStockItems,
          };
        })
      );
    }

    const summary = statusCounts
      ? Object.fromEntries(statusCounts.map((row) => [row.status, row._count._all]))
      : undefined;

    res.json({
      data: enrichedItems,
      ...(summary ? { statusSummary: summary } : {}),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError(400, "ID peminjaman tidak valid.");
    }

    const peminjaman = await prisma.peminjaman.findUnique({
      where: { id },
      include: PEMINJAMAN_INCLUDE,
    });
    if (!peminjaman) {
      throw new AppError(404, "Data peminjaman tidak ditemukan.");
    }

    // Pratinjau konflik ruangan untuk membantu petugas BMA sebelum menyetujui
    let roomConflict = null;
    if (peminjaman.status === "DIAJUKAN" && peminjaman.ruanganId) {
      roomConflict = await findRoomScheduleConflict(prisma, {
        ruanganId: peminjaman.ruanganId,
        waktuMulai: peminjaman.waktuMulai,
        waktuSelesai: peminjaman.waktuSelesai,
        excludeId: peminjaman.id,
      });
    }

    res.json({
      data: peminjaman,
      meta: {
        allowedTransitions: ALLOWED_TRANSITIONS[peminjaman.status] || [],
        canEdit: peminjaman.status === "DIAJUKAN",
        canDelete: peminjaman.status === "DIAJUKAN",
        roomConflict,
      },
    });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const created = await createPeminjaman(req.body);
    res.status(201).json({ data: created });
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await updatePeminjaman(id, req.body);
    res.json({ data: updated });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const result = await deletePeminjaman(id);
    res.json({ message: "Pengajuan peminjaman berhasil dihapus.", data: result });
  })
);

// Endpoint aksi transisi status bisnis
router.post(
  "/:id/approve",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await approvePeminjaman(id, req.body);
    res.json({ message: "Pengajuan berhasil disetujui.", data: updated });
  })
);

router.post(
  "/:id/reject",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await rejectPeminjaman(id, req.body);
    res.json({ message: "Pengajuan telah ditolak.", data: updated });
  })
);

router.post(
  "/:id/cancel",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await cancelPeminjaman(id, req.body);
    res.json({
      message: "Peminjaman dibatalkan; jadwal ruangan dibebaskan dan stok dikembalikan.",
      data: updated,
    });
  })
);

router.post(
  "/:id/start",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await startPeminjaman(id, req.body);
    res.json({ message: "Status peminjaman berubah menjadi BERLANGSUNG.", data: updated });
  })
);

router.post(
  "/:id/complete",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await completePeminjaman(id, req.body);
    res.json({ message: "Pengembalian berhasil dicatat dan status menjadi SELESAI.", data: updated });
  })
);

export default router;
