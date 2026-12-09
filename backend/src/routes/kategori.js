import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError, asyncHandler } from "../lib/errors.js";

const router = Router();

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const data = await prisma.kategoriAset.findMany({
      orderBy: { nama: "asc" },
      include: {
        _count: { select: { peralatans: true } },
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
      throw new AppError(400, "Kode dan nama kategori aset wajib diisi.");
    }

    const created = await prisma.kategoriAset.create({
      data: { kode, nama, deskripsi },
    });
    res.status(201).json({ data: created });
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const kode = String(req.body.kode ?? "").trim().toUpperCase();
    const nama = String(req.body.nama ?? "").trim();
    const deskripsi = req.body.deskripsi ? String(req.body.deskripsi).trim() : null;

    if (!kode || !nama) {
      throw new AppError(400, "Kode dan nama kategori aset wajib diisi.");
    }

    const updated = await prisma.kategoriAset.update({
      where: { id },
      data: { kode, nama, deskripsi },
    });
    res.json({ data: updated });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const count = await prisma.peralatan.count({ where: { kategoriId: id } });
    if (count > 0) {
      throw new AppError(
        409,
        `Kategori tidak dapat dihapus karena masih digunakan oleh ${count} peralatan.`
      );
    }
    await prisma.kategoriAset.delete({ where: { id } });
    res.json({ message: "Kategori aset berhasil dihapus." });
  })
);

export default router;
