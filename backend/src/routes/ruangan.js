import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError, asyncHandler } from "../lib/errors.js";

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
    const id = Number(req.params.id);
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
  asyncHandler(async (req, res) => {
    const kodeRuangan = String(req.body.kodeRuangan ?? "").trim().toUpperCase();
    const nama = String(req.body.nama ?? "").trim();
    const tipe = String(req.body.tipe ?? "AULA").trim().toUpperCase();
    const gedung = String(req.body.gedung ?? "").trim();
    const lantai = req.body.lantai ? String(req.body.lantai).trim() : null;
    const kapasitas = Number(req.body.kapasitas);
    const statusOperasional = String(req.body.statusOperasional ?? "TERSEDIA")
      .trim()
      .toUpperCase();
    const deskripsi = req.body.deskripsi ? String(req.body.deskripsi).trim() : null;
    const fasilitasIds = Array.isArray(req.body.fasilitasIds)
      ? [...new Set(req.body.fasilitasIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))]
      : [];

    if (!kodeRuangan || !nama || !gedung) {
      throw new AppError(400, "Kode ruangan, nama ruangan, dan gedung wajib diisi.");
    }
    if (!TIPE_RUANGAN_LIST.includes(tipe)) {
      throw new AppError(400, "Tipe ruangan tidak valid.");
    }
    if (!STATUS_RUANGAN_LIST.includes(statusOperasional)) {
      throw new AppError(400, "Status operasional ruangan tidak valid.");
    }
    if (!Number.isInteger(kapasitas) || kapasitas < 1) {
      throw new AppError(400, "Kapasitas ruangan harus bilangan bulat minimal 1.");
    }

    const created = await prisma.$transaction(async (tx) => {
      const room = await tx.ruangan.create({
        data: {
          kodeRuangan,
          nama,
          tipe,
          gedung,
          lantai,
          kapasitas,
          statusOperasional,
          deskripsi,
          ruanganFasilitas: {
            create: fasilitasIds.map((fasilitasId) => ({ fasilitasId })),
          },
        },
        include: {
          ruanganFasilitas: { include: { fasilitas: true } },
        },
      });
      return room;
    });

    res.status(201).json({ data: formatRuangan(created) });
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const kodeRuangan = String(req.body.kodeRuangan ?? "").trim().toUpperCase();
    const nama = String(req.body.nama ?? "").trim();
    const tipe = String(req.body.tipe ?? "AULA").trim().toUpperCase();
    const gedung = String(req.body.gedung ?? "").trim();
    const lantai = req.body.lantai ? String(req.body.lantai).trim() : null;
    const kapasitas = Number(req.body.kapasitas);
    const statusOperasional = String(req.body.statusOperasional ?? "TERSEDIA")
      .trim()
      .toUpperCase();
    const deskripsi = req.body.deskripsi ? String(req.body.deskripsi).trim() : null;
    const fasilitasIds = Array.isArray(req.body.fasilitasIds)
      ? [...new Set(req.body.fasilitasIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))]
      : null;

    if (!kodeRuangan || !nama || !gedung) {
      throw new AppError(400, "Kode ruangan, nama ruangan, dan gedung wajib diisi.");
    }
    if (!TIPE_RUANGAN_LIST.includes(tipe)) {
      throw new AppError(400, "Tipe ruangan tidak valid.");
    }
    if (!STATUS_RUANGAN_LIST.includes(statusOperasional)) {
      throw new AppError(400, "Status operasional ruangan tidak valid.");
    }
    if (!Number.isInteger(kapasitas) || kapasitas < 1) {
      throw new AppError(400, "Kapasitas ruangan harus bilangan bulat minimal 1.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (fasilitasIds !== null) {
        await tx.ruanganFasilitas.deleteMany({ where: { ruanganId: id } });
      }
      return tx.ruangan.update({
        where: { id },
        data: {
          kodeRuangan,
          nama,
          tipe,
          gedung,
          lantai,
          kapasitas,
          statusOperasional,
          deskripsi,
          ...(fasilitasIds !== null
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
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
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
