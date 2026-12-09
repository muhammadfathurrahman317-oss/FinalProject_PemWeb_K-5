import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../lib/errors.js";
import { fasilitasSchema, parseIdParam, validateBody } from "../lib/validation.js";
import { requireAdmin } from "../middleware/auth.js";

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
  requireAdmin,
  validateBody(fasilitasSchema),
  asyncHandler(async (req, res) => {
    const { kode, nama, deskripsi } = req.body;
    const created = await prisma.fasilitas.create({
      data: { kode, nama, deskripsi: deskripsi ?? null },
    });
    res.status(201).json({ data: created });
  })
);

router.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req);
    await prisma.fasilitas.delete({ where: { id } });
    res.json({ message: "Fasilitas berhasil dihapus." });
  })
);

export default router;
