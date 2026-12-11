import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../lib/errors.js";
import { requireAdmin } from "../middleware/auth.js";
import { STATUS_LIST } from "../services/peminjamanService.js";

const router = Router();

router.get(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const {
      search = "",
      aksi = "",
      statusSesudah = "",
      page: rawPage = "1",
      limit: rawLimit = "15",
    } = req.query;

    const page = Math.max(1, Number.parseInt(String(rawPage), 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(String(rawLimit), 10) || 15));
    const skip = (page - 1) * limit;

    const conditions = [];
    const trimmed = String(search).trim();
    if (trimmed) {
      conditions.push({
        OR: [
          { aktor: { contains: trimmed, mode: "insensitive" } },
          { keterangan: { contains: trimmed, mode: "insensitive" } },
          { peminjaman: { is: { kodeBooking: { contains: trimmed, mode: "insensitive" } } } },
          { peminjaman: { is: { namaKegiatan: { contains: trimmed, mode: "insensitive" } } } },
        ],
      });
    }

    const trimmedAksi = String(aksi).trim().toUpperCase();
    if (trimmedAksi) {
      conditions.push({ aksi: trimmedAksi });
    }

    if (statusSesudah && STATUS_LIST.includes(statusSesudah)) {
      conditions.push({ statusSesudah });
    }

    const where = conditions.length > 0 ? { AND: conditions } : {};

    const [total, items, aksiCounts] = await Promise.all([
      prisma.logAktivitas.count({ where }),
      prisma.logAktivitas.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip,
        take: limit,
        include: {
          peminjaman: {
            select: {
              id: true,
              kodeBooking: true,
              namaKegiatan: true,
              organisasiPemohon: true,
              status: true,
            },
          },
        },
      }),
      prisma.logAktivitas.groupBy({
        by: ["aksi"],
        _count: { _all: true },
        orderBy: { aksi: "asc" },
      }),
    ]);

    res.json({
      data: items,
      meta: {
        aksiSummary: aksiCounts.map((row) => ({ aksi: row.aksi, jumlah: row._count._all })),
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  })
);

export default router;
