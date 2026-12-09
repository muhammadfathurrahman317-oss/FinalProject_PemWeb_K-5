import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError, asyncHandler } from "../lib/errors.js";
import { kategoriSchema, parseIdParam, validateBody } from "../lib/validation.js";
import { requireAdmin } from "../middleware/auth.js";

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
  requireAdmin,
  validateBody(kategoriSchema),
  asyncHandler(async (req, res) => {
    const { kode, nama, deskripsi } = req.body;
    const created = await prisma.kategoriAset.create({
      data: { kode, nama, deskripsi: deskripsi ?? null },
    });
    res.status(201).json({ data: created });
  })
);

router.put(
  "/:id",
  requireAdmin,
  validateBody(kategoriSchema),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    const { kode, nama, deskripsi } = req.body;
    const updated = await prisma.kategoriAset.update({
      where: { id },
      data: { kode, nama, deskripsi: deskripsi ?? null },
    });
    res.json({ data: updated });
  })
);

router.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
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
