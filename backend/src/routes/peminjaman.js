import fs from "node:fs";
import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError, asyncHandler } from "../lib/errors.js";
import {
  resolvePdfPath,
  runPdfUpload,
  sanitizePdfDisplayName,
  saveValidatedPdf,
} from "../lib/pdfUpload.js";
import {
  approveSchema,
  completeSchema,
  createOrUpdatePeminjamanSchema,
  parseIdParam,
  reasonActionSchema,
  startSchema,
  validateBody,
} from "../lib/validation.js";
import { requireAdmin, resolveActor } from "../middleware/auth.js";
import {
  ALLOWED_TRANSITIONS,
  PEMINJAMAN_INCLUDE,
  approvePeminjaman,
  buildPeminjamanWhere,
  cancelPeminjaman,
  completePeminjaman,
  createPeminjaman,
  deletePeminjaman,
  findLowStockItems,
  findRoomScheduleConflict,
  rejectPeminjaman,
  startPeminjaman,
  updatePeminjaman,
} from "../services/peminjamanService.js";

const router = Router();

/**
 * GET /api/peminjaman/kalender
 * Hanya menampilkan peminjaman berstatus DISETUJUI dan BERLANGSUNG.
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
 * Pencarian, filter, pengurutan, pagination, dan pre-check konflik untuk Panel Admin.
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
            lowStockItems = findLowStockItems(item.detailPeminjamans);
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

/**
 * POST /api/peminjaman/upload-dokumen
 * Unggah dokumen PDF surat permohonan / proposal kegiatan (maks 5 MB).
 */
router.post(
  "/upload-dokumen",
  asyncHandler(async (req, res) => {
    await runPdfUpload(req, res);
    const saved = await saveValidatedPdf(req.file);
    res.status(201).json({
      data: {
        ...saved,
        url: `/api/peminjaman/dokumen/${saved.dokumenPath}`,
      },
    });
  })
);

/**
 * GET /api/peminjaman/dokumen/:filename
 * Pratinjau inline dokumen PDF yang baru diunggah atau tersimpan (UUID .pdf).
 */
router.get(
  "/dokumen/:filename",
  asyncHandler(async (req, res) => {
    const filePath = resolvePdfPath(req.params.filename);
    if (!fs.existsSync(filePath)) {
      throw new AppError(404, "File dokumen PDF tidak ditemukan.");
    }
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", 'inline; filename="dokumen-permohonan.pdf"');
    res.sendFile(filePath);
  })
);

/**
 * GET /api/peminjaman/:id/dokumen
 * Unduh atau pratinjau dokumen PDF milik pengajuan peminjaman tertentu.
 */
router.get(
  "/:id/dokumen",
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const peminjaman = await prisma.peminjaman.findUnique({
      where: { id },
      select: { id: true, dokumenNama: true, dokumenPath: true },
    });
    if (!peminjaman || !peminjaman.dokumenPath) {
      throw new AppError(404, "Dokumen PDF tidak tersedia untuk pengajuan ini.");
    }
    const filePath = resolvePdfPath(peminjaman.dokumenPath);
    if (!fs.existsSync(filePath)) {
      throw new AppError(404, "File dokumen PDF tidak ditemukan di server.");
    }
    const safeName = sanitizePdfDisplayName(peminjaman.dokumenNama);
    const disposition = req.query.download === "1" ? "attachment" : "inline";
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", `${disposition}; filename="${safeName}"`);
    res.sendFile(filePath);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);

    const peminjaman = await prisma.peminjaman.findUnique({
      where: { id },
      include: PEMINJAMAN_INCLUDE,
    });
    if (!peminjaman) {
      throw new AppError(404, "Data peminjaman tidak ditemukan.");
    }

    let roomConflict = null;
    let lowStockItems = [];
    if (peminjaman.status === "DIAJUKAN") {
      if (peminjaman.ruanganId) {
        roomConflict = await findRoomScheduleConflict(prisma, {
          ruanganId: peminjaman.ruanganId,
          waktuMulai: peminjaman.waktuMulai,
          waktuSelesai: peminjaman.waktuSelesai,
          excludeId: peminjaman.id,
        });
      }
      lowStockItems = findLowStockItems(peminjaman.detailPeminjamans);
    }

    res.json({
      data: peminjaman,
      meta: {
        allowedTransitions: ALLOWED_TRANSITIONS[peminjaman.status] || [],
        canEdit: peminjaman.status === "DIAJUKAN",
        canDelete: peminjaman.status === "DIAJUKAN",
        roomConflict,
        lowStockItems,
      },
    });
  })
);

router.post(
  "/",
  validateBody(createOrUpdatePeminjamanSchema),
  asyncHandler(async (req, res) => {
    const created = await createPeminjaman(req.body, {
      aktor: req.user?.name || req.body.penanggungJawab,
    });
    res.status(201).json({ data: created });
  })
);

router.put(
  "/:id",
  validateBody(createOrUpdatePeminjamanSchema),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const updated = await updatePeminjaman(id, req.body, {
      aktor: req.user?.name || req.body.penanggungJawab,
    });
    res.json({ data: updated });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const result = await deletePeminjaman(id);
    res.json({ message: "Pengajuan peminjaman berhasil dihapus.", data: result });
  })
);

router.post(
  "/:id/approve",
  requireAdmin,
  validateBody(approveSchema),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const updated = await approvePeminjaman(id, {
      ...req.body,
      aktor: resolveActor(req, "Petugas BMA"),
    });
    res.json({ message: "Pengajuan berhasil disetujui.", data: updated });
  })
);

router.post(
  "/:id/reject",
  requireAdmin,
  validateBody(reasonActionSchema),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const updated = await rejectPeminjaman(id, {
      ...req.body,
      aktor: resolveActor(req, "Petugas BMA"),
    });
    res.json({ message: "Pengajuan telah ditolak.", data: updated });
  })
);

router.post(
  "/:id/cancel",
  requireAdmin,
  validateBody(reasonActionSchema),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const updated = await cancelPeminjaman(id, {
      ...req.body,
      aktor: resolveActor(req, "Petugas BMA"),
    });
    res.json({
      message: "Peminjaman dibatalkan; jadwal ruangan dibebaskan dan stok dikembalikan.",
      data: updated,
    });
  })
);

router.post(
  "/:id/start",
  requireAdmin,
  validateBody(startSchema),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const updated = await startPeminjaman(id, {
      ...req.body,
      aktor: resolveActor(req, "Petugas BMA"),
    });
    res.json({ message: "Status peminjaman berubah menjadi BERLANGSUNG.", data: updated });
  })
);

router.post(
  "/:id/complete",
  requireAdmin,
  validateBody(completeSchema),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const updated = await completePeminjaman(id, {
      ...req.body,
      aktor: resolveActor(req, "Petugas BMA"),
    });
    res.json({ message: "Pengembalian berhasil dicatat dan status menjadi SELESAI.", data: updated });
  })
);

export default router;
