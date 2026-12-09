import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError, asyncHandler } from "../lib/errors.js";
import { parseIdParam, peralatanSchema, validateBody } from "../lib/validation.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const {
      search = "",
      kategoriId = "",
      stokMenipis = "",
      sortBy = "nama",
      sortOrder = "asc",
    } = req.query;

    const where = {};
    const trimmed = String(search).trim();
    if (trimmed) {
      where.OR = [
        { kodeAlat: { contains: trimmed, mode: "insensitive" } },
        { nama: { contains: trimmed, mode: "insensitive" } },
        { lokasiGudang: { contains: trimmed, mode: "insensitive" } },
      ];
    }
    if (kategoriId && !Number.isNaN(Number(kategoriId))) {
      where.kategoriId = Number(kategoriId);
    }
    if (stokMenipis === "true") {
      where.stokTersedia = { lte: 2 };
    }

    const allowedSort = ["nama", "kodeAlat", "stokTotal", "stokTersedia", "stokRusak", "createdAt"];
    const orderField = allowedSort.includes(sortBy) ? sortBy : "nama";
    const orderDir = sortOrder === "desc" ? "desc" : "asc";

    const data = await prisma.peralatan.findMany({
      where,
      orderBy: { [orderField]: orderDir },
      include: {
        kategori: true,
        _count: { select: { detailPeminjamans: true } },
      },
    });

    res.json({ data });
  })
);

router.post(
  "/",
  requireAdmin,
  validateBody(peralatanSchema),
  asyncHandler(async (req, res) => {
    const { kodeAlat, nama, kategoriId, stokTotal, stokRusak, satuan, lokasiGudang } = req.body;

    if (stokRusak > stokTotal) {
      throw new AppError(400, "Stok rusak harus berada di antara 0 hingga stok total.", {
        fieldErrors: { stokRusak: "Stok rusak tidak boleh melebihi stok total." },
      });
    }

    const created = await prisma.peralatan.create({
      data: {
        kodeAlat,
        nama,
        kategoriId,
        stokTotal,
        stokRusak,
        stokTersedia: stokTotal - stokRusak,
        satuan,
        lokasiGudang: lokasiGudang ?? null,
      },
      include: { kategori: true },
    });

    res.status(201).json({ data: created });
  })
);

router.put(
  "/:id",
  requireAdmin,
  validateBody(peralatanSchema),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const existing = await prisma.peralatan.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, "Peralatan tidak ditemukan.");
    }

    const { kodeAlat, nama, kategoriId, stokTotal, stokRusak, satuan, lokasiGudang } = req.body;

    const activeAgg = await prisma.detailPeminjaman.aggregate({
      where: {
        peralatanId: id,
        peminjaman: { status: { in: ["DISETUJUI", "BERLANGSUNG"] } },
      },
      _sum: { jumlahPinjam: true },
    });
    const sedangDipinjam = activeAgg._sum.jumlahPinjam || 0;

    if (stokTotal < sedangDipinjam + stokRusak) {
      throw new AppError(
        400,
        `Stok total (${stokTotal}) tidak boleh lebih kecil dari gabungan stok sedang dipinjam (${sedangDipinjam}) + stok rusak (${stokRusak}).`
      );
    }

    const stokTersedia = stokTotal - sedangDipinjam - stokRusak;

    const updated = await prisma.peralatan.update({
      where: { id },
      data: {
        kodeAlat,
        nama,
        kategoriId,
        stokTotal,
        stokRusak,
        stokTersedia,
        satuan,
        lokasiGudang: lokasiGudang ?? null,
      },
      include: { kategori: true },
    });

    res.json({ data: updated });
  })
);

router.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const usedCount = await prisma.detailPeminjaman.count({ where: { peralatanId: id } });
    if (usedCount > 0) {
      throw new AppError(
        409,
        `Peralatan tidak dapat dihapus karena masih tercatat pada ${usedCount} rincian peminjaman.`
      );
    }
    await prisma.peralatan.delete({ where: { id } });
    res.json({ message: "Peralatan berhasil dihapus." });
  })
);

export default router;
