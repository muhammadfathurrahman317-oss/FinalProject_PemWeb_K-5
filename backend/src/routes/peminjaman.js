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
 * GET /api/peminjaman
 * Mendukung pencarian (search), filter (status, ruanganId, tipePeminjaman, tanggalDari/Sampai),
 * pengurutan (sortBy, sortOrder), dan pagination (page, limit).
 */
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const where = buildPeminjamanWhere(req.query);

    const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(String(req.query.limit ?? "10"), 10) || 10)
    );
    const skip = (page - 1) * limit;

    const allowedSort = ["waktuMulai", "createdAt", "kodeBooking", "jumlahPeserta", "status", "namaKegiatan"];
    const sortBy = allowedSort.includes(req.query.sortBy) ? req.query.sortBy : "createdAt";
    const sortOrder = req.query.sortOrder === "asc" ? "asc" : "desc";

    const [total, items] = await Promise.all([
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
    ]);

    res.json({
      data: items,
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
