import { prisma } from "../lib/prisma.js";
import { AppError } from "../lib/errors.js";

/**
 * Aturan Bisnis #1: Pembatasan perpindahan status (State Machine)
 */
export const ALLOWED_TRANSITIONS = {
  DIAJUKAN: ["DISETUJUI", "DITOLAK"],
  DISETUJUI: ["BERLANGSUNG", "DIBATALKAN"],
  BERLANGSUNG: ["SELESAI"],
  SELESAI: [],
  DITOLAK: [],
  DIBATALKAN: [],
};

export const STATUS_LIST = Object.keys(ALLOWED_TRANSITIONS);
const MAX_DURATION_HOURS = 72;

export const PEMINJAMAN_INCLUDE = {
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
        include: { kategori: true },
      },
    },
  },
  logAktivitas: {
    orderBy: { createdAt: "desc" },
  },
};

export function assertTransitionAllowed(currentStatus, targetStatus) {
  if (currentStatus === targetStatus) {
    throw new AppError(
      409,
      `Tindakan ganda ditolak: peminjaman sudah berstatus ${currentStatus}.`
    );
  }
  const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(targetStatus)) {
    throw new AppError(
      400,
      `Perpindahan status tidak diizinkan dari ${currentStatus} ke ${targetStatus}.`
    );
  }
}

/**
 * Builder klausa WHERE yang sama untuk /api/peminjaman dan /api/dashboard
 * agar rekap dashboard 100% konsisten dengan seluruh data hasil filter lintas pagination.
 */
export function buildPeminjamanWhere(query = {}) {
  const {
    search = "",
    status = "",
    ruanganId = "",
    tipePeminjaman = "",
    tanggalDari = "",
    tanggalSampai = "",
  } = query;

  const where = {};
  const trimmedSearch = String(search).trim();

  if (trimmedSearch) {
    where.OR = [
      { kodeBooking: { contains: trimmedSearch, mode: "insensitive" } },
      { namaKegiatan: { contains: trimmedSearch, mode: "insensitive" } },
      { organisasiPemohon: { contains: trimmedSearch, mode: "insensitive" } },
      { penanggungJawab: { contains: trimmedSearch, mode: "insensitive" } },
      { ruangan: { is: { nama: { contains: trimmedSearch, mode: "insensitive" } } } },
    ];
  }

  if (status && STATUS_LIST.includes(status)) {
    where.status = status;
  }

  if (ruanganId && !Number.isNaN(Number(ruanganId))) {
    where.ruanganId = Number(ruanganId);
  }

  if (tipePeminjaman === "RUANGAN_SAJA") {
    where.ruanganId = { not: null };
    where.detailPeminjamans = { none: {} };
  } else if (tipePeminjaman === "PERALATAN_SAJA") {
    where.ruanganId = null;
    where.detailPeminjamans = { some: {} };
  } else if (tipePeminjaman === "RUANGAN_DAN_PERALATAN") {
    where.ruanganId = { not: null };
    where.detailPeminjamans = { some: {} };
  }

  if (tanggalDari || tanggalSampai) {
    where.waktuMulai = {};
    if (tanggalDari) {
      const start = new Date(tanggalDari);
      if (!Number.isNaN(start.getTime())) {
        where.waktuMulai.gte = start;
      }
    }
    if (tanggalSampai) {
      const end = new Date(tanggalSampai);
      if (!Number.isNaN(end.getTime())) {
        // Jika format YYYY-MM-DD, sertakan sampai akhir hari
        if (String(tanggalSampai).length === 10) {
          end.setHours(23, 59, 59, 999);
        }
        where.waktuMulai.lte = end;
      }
    }
    if (Object.keys(where.waktuMulai).length === 0) {
      delete where.waktuMulai;
    }
  }

  return where;
}

function normalizeItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  const seen = new Set();
  const normalized = [];

  for (const item of rawItems) {
    const peralatanId = Number(item.peralatanId);
    const jumlahPinjam = Number(item.jumlahPinjam);

    if (!Number.isInteger(peralatanId) || peralatanId <= 0) {
      throw new AppError(400, "ID peralatan tidak valid.");
    }
    if (!Number.isInteger(jumlahPinjam) || jumlahPinjam <= 0) {
      throw new AppError(400, "Jumlah pinjam peralatan harus bilangan bulat minimal 1.");
    }
    if (seen.has(peralatanId)) {
      throw new AppError(
        400,
        "Peralatan duplikat terdeteksi dalam satu pengajuan. Gabungkan jumlahnya pada satu baris."
      );
    }
    seen.add(peralatanId);
    normalized.push({ peralatanId, jumlahPinjam });
  }

  return normalized;
}

async function validateBookingPayload(tx, payload) {
  const errors = [];
  const namaKegiatan = String(payload.namaKegiatan ?? "").trim();
  const organisasiPemohon = String(payload.organisasiPemohon ?? "").trim();
  const penanggungJawab = String(payload.penanggungJawab ?? "").trim();
  const kontak = String(payload.kontak ?? "").trim();
  const catatanAdmin = payload.catatanAdmin ? String(payload.catatanAdmin).trim() : null;

  if (!namaKegiatan) errors.push("Nama kegiatan wajib diisi.");
  if (!organisasiPemohon) errors.push("Organisasi / unit pemohon wajib diisi.");
  if (!penanggungJawab) errors.push("Nama penanggung jawab wajib diisi.");
  if (!kontak) errors.push("Kontak penanggung jawab wajib diisi.");

  const waktuMulai = new Date(payload.waktuMulai);
  const waktuSelesai = new Date(payload.waktuSelesai);
  if (Number.isNaN(waktuMulai.getTime())) errors.push("Waktu mulai tidak valid.");
  if (Number.isNaN(waktuSelesai.getTime())) errors.push("Waktu selesai tidak valid.");

  if (!Number.isNaN(waktuMulai.getTime()) && !Number.isNaN(waktuSelesai.getTime())) {
    if (waktuSelesai <= waktuMulai) {
      errors.push("Waktu selesai harus lebih akhir daripada waktu mulai.");
    } else {
      const durationHours = (waktuSelesai - waktuMulai) / (1000 * 60 * 60);
      if (durationHours > MAX_DURATION_HOURS) {
        errors.push(`Durasi peminjaman maksimal ${MAX_DURATION_HOURS} jam (3 hari).`);
      }
    }
  }

  const jumlahPeserta = Number(payload.jumlahPeserta ?? 1);
  if (!Number.isInteger(jumlahPeserta) || jumlahPeserta < 1) {
    errors.push("Jumlah peserta harus bilangan bulat minimal 1.");
  }

  const ruanganId =
    payload.ruanganId === null || payload.ruanganId === undefined || payload.ruanganId === ""
      ? null
      : Number(payload.ruanganId);

  if (ruanganId !== null && (!Number.isInteger(ruanganId) || ruanganId <= 0)) {
    errors.push("ID ruangan tidak valid.");
  }

  if (errors.length > 0) {
    throw new AppError(400, errors[0], errors);
  }

  const items = normalizeItems(payload.items ?? []);

  if (ruanganId === null && items.length === 0) {
    throw new AppError(
      400,
      "Pengajuan harus memilih minimal satu ruangan atau minimal satu peralatan sarpras."
    );
  }

  // Aturan Bisnis #2: Cek batas kapasitas & status ruangan dari data tersimpan
  if (ruanganId !== null) {
    const ruangan = await tx.ruangan.findUnique({ where: { id: ruanganId } });
    if (!ruangan) {
      throw new AppError(404, "Ruangan yang dipilih tidak ditemukan.");
    }
    if (ruangan.statusOperasional !== "TERSEDIA") {
      throw new AppError(
        400,
        `Ruangan "${ruangan.nama}" sedang berstatus ${ruangan.statusOperasional} dan tidak dapat diajukan.`
      );
    }
    if (jumlahPeserta > ruangan.kapasitas) {
      throw new AppError(
        400,
        `Jumlah peserta (${jumlahPeserta}) melebihi kapasitas "${ruangan.nama}" (maksimal ${ruangan.kapasitas} orang).`
      );
    }
  }

  // Cek validitas seluruh peralatan dari data tersimpan
  if (items.length > 0) {
    const ids = items.map((item) => item.peralatanId);
    const alats = await tx.peralatan.findMany({ where: { id: { in: ids } } });
    const alatMap = new Map(alats.map((a) => [a.id, a]));

    for (const item of items) {
      const alat = alatMap.get(item.peralatanId);
      if (!alat) {
        throw new AppError(404, `Peralatan dengan ID ${item.peralatanId} tidak ditemukan.`);
      }
      if (item.jumlahPinjam > alat.stokTotal) {
        throw new AppError(
          400,
          `Jumlah pinjam "${alat.nama}" (${item.jumlahPinjam} ${alat.satuan}) melebihi total inventaris kampus (${alat.stokTotal} ${alat.satuan}).`
        );
      }
    }
  }

  return {
    namaKegiatan,
    organisasiPemohon,
    penanggungJawab,
    kontak,
    ruanganId,
    jumlahPeserta,
    waktuMulai,
    waktuSelesai,
    catatanAdmin,
    items,
  };
}

async function generateKodeBooking(tx) {
  const year = new Date().getFullYear();
  const prefix = `BMA-${year}-`;
  const latest = await tx.peminjaman.findFirst({
    where: { kodeBooking: { startsWith: prefix } },
    orderBy: { kodeBooking: "desc" },
    select: { kodeBooking: true },
  });

  let nextNum = 1;
  if (latest?.kodeBooking) {
    const parsed = Number(latest.kodeBooking.slice(prefix.length));
    if (!Number.isNaN(parsed)) nextNum = parsed + 1;
  }

  return `${prefix}${String(nextNum).padStart(4, "0")}`;
}

export async function findRoomScheduleConflict(tx, { ruanganId, waktuMulai, waktuSelesai, excludeId }) {
  if (!ruanganId) return null;
  return tx.peminjaman.findFirst({
    where: {
      ...(excludeId ? { id: { not: excludeId } } : {}),
      ruanganId,
      status: { in: ["DISETUJUI", "BERLANGSUNG"] },
      waktuMulai: { lt: waktuSelesai },
      waktuSelesai: { gt: waktuMulai },
    },
    select: {
      id: true,
      kodeBooking: true,
      namaKegiatan: true,
      waktuMulai: true,
      waktuSelesai: true,
      status: true,
    },
  });
}

export async function createPeminjaman(payload) {
  return prisma.$transaction(async (tx) => {
    const data = await validateBookingPayload(tx, payload);
    const kodeBooking = await generateKodeBooking(tx);

    const created = await tx.peminjaman.create({
      data: {
        kodeBooking,
        namaKegiatan: data.namaKegiatan,
        organisasiPemohon: data.organisasiPemohon,
        penanggungJawab: data.penanggungJawab,
        kontak: data.kontak,
        ruanganId: data.ruanganId,
        jumlahPeserta: data.jumlahPeserta,
        waktuMulai: data.waktuMulai,
        waktuSelesai: data.waktuSelesai,
        status: "DIAJUKAN",
        catatanAdmin: data.catatanAdmin,
        detailPeminjamans: {
          create: data.items.map((item) => ({
            peralatanId: item.peralatanId,
            jumlahPinjam: item.jumlahPinjam,
          })),
        },
        logAktivitas: {
          create: {
            aksi: "AJUKAN",
            statusSebelum: null,
            statusSesudah: "DIAJUKAN",
            keterangan: `Pengajuan baru dibuat oleh ${data.organisasiPemohon} (${data.penanggungJawab})`,
            aktor: data.penanggungJawab,
          },
        },
      },
      include: PEMINJAMAN_INCLUDE,
    });

    return created;
  });
}

export async function updatePeminjaman(id, payload) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.peminjaman.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, "Data peminjaman tidak ditemukan.");
    }
    if (existing.status !== "DIAJUKAN") {
      throw new AppError(
        409,
        `Pengajuan berstatus ${existing.status} tidak dapat diubah. Hanya pengajuan berstatus DIAJUKAN yang boleh diedit.`
      );
    }

    const data = await validateBookingPayload(tx, payload);

    await tx.detailPeminjaman.deleteMany({ where: { peminjamanId: id } });

    const updated = await tx.peminjaman.update({
      where: { id },
      data: {
        namaKegiatan: data.namaKegiatan,
        organisasiPemohon: data.organisasiPemohon,
        penanggungJawab: data.penanggungJawab,
        kontak: data.kontak,
        ruanganId: data.ruanganId,
        jumlahPeserta: data.jumlahPeserta,
        waktuMulai: data.waktuMulai,
        waktuSelesai: data.waktuSelesai,
        detailPeminjamans: {
          create: data.items.map((item) => ({
            peralatanId: item.peralatanId,
            jumlahPinjam: item.jumlahPinjam,
          })),
        },
        logAktivitas: {
          create: {
            aksi: "UBAH_PENGAJUAN",
            statusSebelum: "DIAJUKAN",
            statusSesudah: "DIAJUKAN",
            keterangan: "Rincian pengajuan diperbarui sebelum verifikasi BMA",
            aktor: data.penanggungJawab,
          },
        },
      },
      include: PEMINJAMAN_INCLUDE,
    });

    return updated;
  });
}

export async function deletePeminjaman(id) {
  const existing = await prisma.peminjaman.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "Data peminjaman tidak ditemukan.");
  }
  if (existing.status !== "DIAJUKAN") {
    throw new AppError(
      409,
      `Pengajuan berstatus ${existing.status} tidak dapat dihapus. Gunakan pembatalan jika masih berstatus DISETUJUI.`
    );
  }
  await prisma.peminjaman.delete({ where: { id } });
  return { deletedId: id, kodeBooking: existing.kodeBooking };
}

/**
 * TRANSAKSI ATOMIK UTAMA: Setujui Pengajuan (DIAJUKAN -> DISETUJUI)
 * - Cegah persetujuan ganda (409)
 * - Cek ruangan masih TERSEDIA, kapasitas mencukupi, dan TIDAK bentrok jadwal (409 -> rollback)
 * - Kurangi stokTersedia seluruh peralatan secara atomik (400 jika kurang -> rollback total)
 * - Catat LogAktivitas di dalam transaksi yang sama
 */
export async function approvePeminjaman(id, { catatanAdmin, aktor = "Petugas BMA" } = {}) {
  return prisma.$transaction(async (tx) => {
    const peminjaman = await tx.peminjaman.findUnique({
      where: { id },
      include: {
        ruangan: true,
        detailPeminjamans: {
          orderBy: { peralatanId: "asc" },
          include: { peralatan: true },
        },
      },
    });

    if (!peminjaman) {
      throw new AppError(404, "Data peminjaman tidak ditemukan.");
    }

    assertTransitionAllowed(peminjaman.status, "DISETUJUI");

    // 1. Atomic conditional update mencegah race condition / klik ganda
    const statusUpdate = await tx.peminjaman.updateMany({
      where: { id, status: "DIAJUKAN" },
      data: {
        status: "DISETUJUI",
        disetujuiPada: new Date(),
        catatanAdmin: catatanAdmin ? String(catatanAdmin).trim() : peminjaman.catatanAdmin,
      },
    });
    if (statusUpdate.count === 0) {
      throw new AppError(
        409,
        "Tindakan ganda ditolak: status peminjaman sudah berubah sebelum transaksi ini selesai."
      );
    }

    // 2. Validasi ruangan & cegah bentrok jadwal (double booking)
    if (peminjaman.ruanganId) {
      const ruangan = await tx.ruangan.findUnique({ where: { id: peminjaman.ruanganId } });
      if (!ruangan || ruangan.statusOperasional !== "TERSEDIA") {
        throw new AppError(
          400,
          `Ruangan "${ruangan?.nama ?? peminjaman.ruanganId}" sedang dalam perawatan dan tidak dapat disetujui.`
        );
      }
      if (peminjaman.jumlahPeserta > ruangan.kapasitas) {
        throw new AppError(
          400,
          `Jumlah peserta (${peminjaman.jumlahPeserta}) melebihi kapasitas ruangan "${ruangan.nama}" (${ruangan.kapasitas}).`
        );
      }

      const conflict = await findRoomScheduleConflict(tx, {
        ruanganId: peminjaman.ruanganId,
        waktuMulai: peminjaman.waktuMulai,
        waktuSelesai: peminjaman.waktuSelesai,
        excludeId: id,
      });

      if (conflict) {
        throw new AppError(
          409,
          `Jadwal ruangan "${ruangan.nama}" bentrok dengan ${conflict.kodeBooking} (${conflict.namaKegiatan}). Seluruh perubahan dibatalkan.`,
          { conflict }
        );
      }
    }

    // 3. Kurangi stokTersedia setiap peralatan; jika salah satu kurang, throw error -> ROLLBACK TOTAL
    const ringkasanAlat = [];
    for (const detail of peminjaman.detailPeminjamans) {
      const updated = await tx.peralatan.updateMany({
        where: {
          id: detail.peralatanId,
          stokTersedia: { gte: detail.jumlahPinjam },
        },
        data: {
          stokTersedia: { decrement: detail.jumlahPinjam },
        },
      });

      if (updated.count === 0) {
        const currentAlat = await tx.peralatan.findUnique({
          where: { id: detail.peralatanId },
        });
        throw new AppError(
          400,
          `Stok tidak mencukupi untuk "${currentAlat?.nama ?? detail.peralatan.nama}". Diminta ${detail.jumlahPinjam}, tersedia ${currentAlat?.stokTersedia ?? 0}. Seluruh perubahan dibatalkan.`
        );
      }

      ringkasanAlat.push(`${detail.peralatan.nama} (${detail.jumlahPinjam} ${detail.peralatan.satuan})`);
    }

    // 4. Catat LogAktivitas dalam transaksi yang sama
    const parts = [];
    if (peminjaman.ruangan) {
      parts.push(`Ruangan ${peminjaman.ruangan.nama} diamankan`);
    }
    if (ringkasanAlat.length > 0) {
      parts.push(`stok dialokasikan: ${ringkasanAlat.join(", ")}`);
    }
    const keterangan =
      (catatanAdmin ? `${String(catatanAdmin).trim()} — ` : "") +
      (parts.length > 0 ? parts.join("; ") : "Pengajuan disetujui");

    await tx.logAktivitas.create({
      data: {
        peminjamanId: id,
        aksi: "SETUJUI",
        statusSebelum: "DIAJUKAN",
        statusSesudah: "DISETUJUI",
        keterangan,
        aktor: String(aktor || "Petugas BMA").trim(),
      },
    });

    return tx.peminjaman.findUnique({
      where: { id },
      include: PEMINJAMAN_INCLUDE,
    });
  });
}

export async function rejectPeminjaman(id, { catatanAdmin, aktor = "Petugas BMA" } = {}) {
  const alasan = String(catatanAdmin ?? "").trim();
  if (!alasan) {
    throw new AppError(400, "Alasan penolakan wajib diisi.");
  }

  return prisma.$transaction(async (tx) => {
    const peminjaman = await tx.peminjaman.findUnique({ where: { id } });
    if (!peminjaman) {
      throw new AppError(404, "Data peminjaman tidak ditemukan.");
    }

    assertTransitionAllowed(peminjaman.status, "DITOLAK");

    const updated = await tx.peminjaman.updateMany({
      where: { id, status: "DIAJUKAN" },
      data: { status: "DITOLAK", catatanAdmin: alasan },
    });
    if (updated.count === 0) {
      throw new AppError(409, "Tindakan ganda ditolak: pengajuan sudah diproses sebelumnya.");
    }

    await tx.logAktivitas.create({
      data: {
        peminjamanId: id,
        aksi: "TOLAK",
        statusSebelum: "DIAJUKAN",
        statusSesudah: "DITOLAK",
        keterangan: alasan,
        aktor: String(aktor || "Petugas BMA").trim(),
      },
    });

    return tx.peminjaman.findUnique({
      where: { id },
      include: PEMINJAMAN_INCLUDE,
    });
  });
}

/**
 * TRANSAKSI ATOMIK: Batalkan Pengajuan Disetujui (DISETUJUI -> DIBATALKAN)
 * - Mengembalikan seluruh stokTersedia peralatan & membebaskan slot ruangan + catat log
 */
export async function cancelPeminjaman(id, { catatanAdmin, aktor = "Petugas BMA" } = {}) {
  const alasan = String(catatanAdmin ?? "").trim();
  if (!alasan) {
    throw new AppError(400, "Alasan pembatalan wajib diisi.");
  }

  return prisma.$transaction(async (tx) => {
    const peminjaman = await tx.peminjaman.findUnique({
      where: { id },
      include: { detailPeminjamans: true, ruangan: true },
    });
    if (!peminjaman) {
      throw new AppError(404, "Data peminjaman tidak ditemukan.");
    }

    assertTransitionAllowed(peminjaman.status, "DIBATALKAN");

    const updated = await tx.peminjaman.updateMany({
      where: { id, status: "DISETUJUI" },
      data: { status: "DIBATALKAN", catatanAdmin: alasan },
    });
    if (updated.count === 0) {
      throw new AppError(409, "Tindakan ganda ditolak: status peminjaman sudah berubah.");
    }

    for (const detail of peminjaman.detailPeminjamans) {
      await tx.peralatan.update({
        where: { id: detail.peralatanId },
        data: { stokTersedia: { increment: detail.jumlahPinjam } },
      });
    }

    await tx.logAktivitas.create({
      data: {
        peminjamanId: id,
        aksi: "BATALKAN",
        statusSebelum: "DISETUJUI",
        statusSesudah: "DIBATALKAN",
        keterangan: `${alasan} — Slot ruangan dibebaskan dan stok peralatan dikembalikan`,
        aktor: String(aktor || "Petugas BMA").trim(),
      },
    });

    return tx.peminjaman.findUnique({
      where: { id },
      include: PEMINJAMAN_INCLUDE,
    });
  });
}

/**
 * Mulai / Check-in Pengambilan Kunci & Alat (DISETUJUI -> BERLANGSUNG)
 */
export async function startPeminjaman(id, { catatanAdmin, aktor = "Petugas BMA" } = {}) {
  return prisma.$transaction(async (tx) => {
    const peminjaman = await tx.peminjaman.findUnique({ where: { id } });
    if (!peminjaman) {
      throw new AppError(404, "Data peminjaman tidak ditemukan.");
    }

    assertTransitionAllowed(peminjaman.status, "BERLANGSUNG");

    const updated = await tx.peminjaman.updateMany({
      where: { id, status: "DISETUJUI" },
      data: {
        status: "BERLANGSUNG",
        diambilPada: new Date(),
        ...(catatanAdmin ? { catatanAdmin: String(catatanAdmin).trim() } : {}),
      },
    });
    if (updated.count === 0) {
      throw new AppError(409, "Tindakan ganda ditolak: peminjaman sudah berstatus BERLANGSUNG.");
    }

    await tx.logAktivitas.create({
      data: {
        peminjamanId: id,
        aksi: "MULAI",
        statusSebelum: "DISETUJUI",
        statusSesudah: "BERLANGSUNG",
        keterangan:
          String(catatanAdmin ?? "").trim() ||
          "Kunci ruangan dan/atau peralatan telah diserahkan kepada pemohon",
        aktor: String(aktor || "Petugas BMA").trim(),
      },
    });

    return tx.peminjaman.findUnique({
      where: { id },
      include: PEMINJAMAN_INCLUDE,
    });
  });
}

/**
 * TRANSAKSI ATOMIK: Selesai & Pengembalian (BERLANGSUNG -> SELESAI)
 * - Validasi jumlahKembaliBaik + jumlahKembaliRusak === jumlahPinjam
 * - Tambah stokTersedia (baik) & stokRusak (rusak)
 * - Catat LogAktivitas
 */
export async function completePeminjaman(
  id,
  { items = null, catatanAdmin, aktor = "Petugas BMA" } = {}
) {
  return prisma.$transaction(async (tx) => {
    const peminjaman = await tx.peminjaman.findUnique({
      where: { id },
      include: {
        detailPeminjamans: {
          orderBy: { peralatanId: "asc" },
          include: { peralatan: true },
        },
      },
    });
    if (!peminjaman) {
      throw new AppError(404, "Data peminjaman tidak ditemukan.");
    }

    assertTransitionAllowed(peminjaman.status, "SELESAI");

    const updated = await tx.peminjaman.updateMany({
      where: { id, status: "BERLANGSUNG" },
      data: {
        status: "SELESAI",
        dikembalikanPada: new Date(),
        catatanAdmin:
          String(catatanAdmin ?? "").trim() ||
          "Peminjaman selesai dan pengembalian telah diverifikasi",
      },
    });
    if (updated.count === 0) {
      throw new AppError(409, "Tindakan ganda ditolak: pengembalian sudah dicatat sebelumnya.");
    }

    const inputMap = new Map();
    if (Array.isArray(items)) {
      for (const item of items) {
        inputMap.set(Number(item.detailId ?? item.peralatanId), item);
      }
    }

    let totalRusak = 0;
    for (const detail of peminjaman.detailPeminjamans) {
      const provided = inputMap.get(detail.id) ?? inputMap.get(detail.peralatanId);
      const jumlahKembaliBaik = provided
        ? Number(provided.jumlahKembaliBaik)
        : detail.jumlahPinjam;
      const jumlahKembaliRusak = provided
        ? Number(provided.jumlahKembaliRusak ?? 0)
        : 0;
      const catatanKondisi = provided?.catatanKondisi
        ? String(provided.catatanKondisi).trim()
        : jumlahKembaliRusak > 0
          ? `${jumlahKembaliRusak} unit rusak saat dikembalikan`
          : "Kondisi baik";

      if (
        !Number.isInteger(jumlahKembaliBaik) ||
        !Number.isInteger(jumlahKembaliRusak) ||
        jumlahKembaliBaik < 0 ||
        jumlahKembaliRusak < 0 ||
        jumlahKembaliBaik + jumlahKembaliRusak !== detail.jumlahPinjam
      ) {
        throw new AppError(
          400,
          `Jumlah pengembalian "${detail.peralatan.nama}" tidak cocok (baik + rusak harus sama dengan ${detail.jumlahPinjam}).`
        );
      }

      totalRusak += jumlahKembaliRusak;

      await tx.detailPeminjaman.update({
        where: { id: detail.id },
        data: {
          jumlahKembaliBaik,
          jumlahKembaliRusak,
          catatanKondisi,
        },
      });

      await tx.peralatan.update({
        where: { id: detail.peralatanId },
        data: {
          stokTersedia: { increment: jumlahKembaliBaik },
          stokRusak: { increment: jumlahKembaliRusak },
        },
      });
    }

    const keterangan =
      String(catatanAdmin ?? "").trim() ||
      (totalRusak > 0
        ? `Pengembalian selesai dengan ${totalRusak} unit peralatan tercatat rusak`
        : "Seluruh ruangan dan peralatan dikembalikan dalam kondisi baik");

    await tx.logAktivitas.create({
      data: {
        peminjamanId: id,
        aksi: "SELESAI",
        statusSebelum: "BERLANGSUNG",
        statusSesudah: "SELESAI",
        keterangan,
        aktor: String(aktor || "Petugas BMA").trim(),
      },
    });

    return tx.peminjaman.findUnique({
      where: { id },
      include: PEMINJAMAN_INCLUDE,
    });
  });
}
