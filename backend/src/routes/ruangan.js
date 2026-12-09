import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError, asyncHandler } from "../lib/errors.js";
import { parseIdParam, ruanganSchema, validateBody } from "../lib/validation.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();

const TIPE_RUANGAN_LIST = ["AULA", "AUDITORIUM", "RUANG_SIDANG", "SEMINAR"];
const STATUS_RUANGAN_LIST = ["TERSEDIA", "PERAWATAN"];

function formatRuangan(r) {
  return {
    ...r,
    fasilitas: (r.ruanganFasilitas || []).map((rf) => rf.fasilitas),
  };
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const {
      search = "",
      tipe = "",
      statusOperasional = "",
      fasilitasId = "",
      minKapasitas = "",
      sortBy = "nama",
      sortOrder = "asc",
    } = req.query;

    const where = {};
    const trimmed = String(search).trim();
    if (trimmed) {
      where.OR = [
        { kodeRuangan: { contains: trimmed, mode: "insensitive" } },
        { nama: { contains: trimmed, mode: "insensitive" } },
        { gedung: { contains: trimmed, mode: "insensitive" } },
      ];
    }
    if (tipe && TIPE_RUANGAN_LIST.includes(tipe)) {
      where.tipe = tipe;
    }
    if (statusOperasional && STATUS_RUANGAN_LIST.includes(statusOperasional)) {
      where.statusOperasional = statusOperasional;
    }
    if (fasilitasId && !Number.isNaN(Number(fasilitasId))) {
      where.ruanganFasilitas = {
        some: { fasilitasId: Number(fasilitasId) },
      };
    }
    if (minKapasitas && !Number.isNaN(Number(minKapasitas))) {
      where.kapasitas = { gte: Number(minKapasitas) };
    }

    const allowedSort = ["nama", "kodeRuangan", "kapasitas", "tipe", "gedung", "createdAt"];
    const orderField = allowedSort.includes(sortBy) ? sortBy : "nama";
    const orderDir = sortOrder === "desc" ? "desc" : "asc";

    const ruangans = await prisma.ruangan.findMany({
      where,
      orderBy: { [orderField]: orderDir },
      include: {
        ruanganFasilitas: {
          include: { fasilitas: true },
          orderBy: { fasilitas: { nama: "asc" } },
        },
        peminjamans: {
          where: { status: { in: ["DISETUJUI", "BERLANGSUNG"] } },
          orderBy: { waktuMulai: "asc" },
          select: {
            id: true,
            kodeBooking: true,
            namaKegiatan: true,
            waktuMulai: true,
            waktuSelesai: true,
            status: true,
          },
        },
        _count: {
          select: { peminjamans: true },
        },
      },
    });

    res.json({ data: ruangans.map(formatRuangan) });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const ruangan = await prisma.ruangan.findUnique({
      where: { id },
      include: {
        ruanganFasilitas: {
          include: { fasilitas: true },
          orderBy: { fasilitas: { nama: "asc" } },
        },
        peminjamans: {
          orderBy: { waktuMulai: "desc" },
          take: 20,
          select: {
            id: true,
            kodeBooking: true,
            namaKegiatan: true,
            organisasiPemohon: true,
            jumlahPeserta: true,
            waktuMulai: true,
            waktuSelesai: true,
            status: true,
          },
        },
      },
    });
    if (!ruangan) {
      throw new AppError(404, "Ruangan tidak ditemukan.");
    }
    res.json({ data: formatRuangan(ruangan) });
  })
);

router.post(
  "/",
  requireAdmin,
  validateBody(ruanganSchema),
  asyncHandler(async (req, res) => {
    const {
      kodeRuangan,
      nama,
      tipe,
      gedung,
      lantai,
      kapasitas,
      statusOperasional,
      deskripsi,
      fasilitasIds = [],
    } = req.body;

    const created = await prisma.$transaction(async (tx) => {
      return tx.ruangan.create({
        data: {
          kodeRuangan,
          nama,
          tipe,
          gedung,
          lantai: lantai ?? null,
          kapasitas,
          statusOperasional,
          deskripsi: deskripsi ?? null,
          ruanganFasilitas: {
            create: fasilitasIds.map((fasilitasId) => ({ fasilitasId })),
          },
        },
        include: {
          ruanganFasilitas: { include: { fasilitas: true } },
        },
      });
    });

    res.status(201).json({ data: formatRuangan(created) });
  })
);

router.put(
  "/:id",
  requireAdmin,
  validateBody(ruanganSchema),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const {
      kodeRuangan,
      nama,
      tipe,
      gedung,
      lantai,
      kapasitas,
      statusOperasional,
      deskripsi,
      fasilitasIds,
    } = req.body;

    const updated = await prisma.$transaction(async (tx) => {
      if (Array.isArray(fasilitasIds)) {
        await tx.ruanganFasilitas.deleteMany({ where: { ruanganId: id } });
      }
      return tx.ruangan.update({
        where: { id },
        data: {
          kodeRuangan,
          nama,
          tipe,
          gedung,
          lantai: lantai ?? null,
          kapasitas,
          statusOperasional,
          deskripsi: deskripsi ?? null,
          ...(Array.isArray(fasilitasIds)
            ? {
                ruanganFasilitas: {
                  create: fasilitasIds.map((fasilitasId) => ({ fasilitasId })),
                },
              }
            : {}),
        },
        include: {
          ruanganFasilitas: { include: { fasilitas: true } },
        },
      });
    });

    res.json({ data: formatRuangan(updated) });
  })
);

router.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const usedCount = await prisma.peminjaman.count({ where: { ruanganId: id } });
    if (usedCount > 0) {
      throw new AppError(
        409,
        `Ruangan tidak dapat dihapus karena masih tercatat pada ${usedCount} riwayat peminjaman.`
      );
    }
    await prisma.ruangan.delete({ where: { id } });
    res.json({ message: "Ruangan berhasil dihapus." });
  })
);

export default router;
