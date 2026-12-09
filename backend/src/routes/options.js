import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../lib/errors.js";
import { ALLOWED_TRANSITIONS, STATUS_LIST } from "../services/peminjamanService.js";

const router = Router();

/**
 * GET /api/options
 * Endpoint dropdown backend untuk mengisi semua pilihan select/filter di frontend
 */
router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const [kategoris, fasilitass, ruangans, peralatans] = await Promise.all([
      prisma.kategoriAset.findMany({ orderBy: { nama: "asc" } }),
      prisma.fasilitas.findMany({ orderBy: { nama: "asc" } }),
      prisma.ruangan.findMany({
        orderBy: [{ tipe: "asc" }, { nama: "asc" }],
        include: {
          ruanganFasilitas: {
            include: { fasilitas: true },
            orderBy: { fasilitas: { nama: "asc" } },
          },
        },
      }),
      prisma.peralatan.findMany({
        orderBy: { nama: "asc" },
        include: { kategori: true },
      }),
    ]);

    res.json({
      statuses: STATUS_LIST,
      allowedTransitions: ALLOWED_TRANSITIONS,
      tipeRuangans: ["AULA", "AUDITORIUM", "RUANG_SIDANG", "SEMINAR"],
      statusRuangans: ["TERSEDIA", "PERAWATAN"],
      tipePeminjamans: [
        { value: "RUANGAN_DAN_PERALATAN", label: "Ruangan + Peralatan" },
        { value: "RUANGAN_SAJA", label: "Ruangan Saja" },
        { value: "PERALATAN_SAJA", label: "Peralatan Saja" },
      ],
      kategoris,
      fasilitass,
      ruangans: ruangans.map((r) => ({
        ...r,
        fasilitas: r.ruanganFasilitas.map((rf) => rf.fasilitas),
      })),
      peralatans,
    });
  })
);

export default router;
