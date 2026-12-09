import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError, asyncHandler } from "../lib/errors.js";

const router = Router();

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const data = await prisma.fasilitas.findMany({
      orderBy: { nama: "asc" },
      include: {
        _count: { select: { ruanganFasilitas: true } },
      },
    });
    res.json({ data });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const kode = String(req.body.kode ?? "").trim().toUpperCase();
    const nama = String(req.body.nama ?? "").trim();
    const deskripsi = req.body.deskripsi ? String(req.body.deskripsi).trim() : null;

    if (!kode || !nama) {
      throw new AppError(400, "Kode dan nama fasilitas wajib diisi.");
    }

    const created = await prisma.fasilitas.create({
      data: { kode, nama, deskripsi },
    });
    res.status(201).json({ data: created });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    await prisma.fasilitas.delete({ where: { id } });
    res.json({ message: "Fasilitas berhasil dihapus." });
  })
);

export default router;
