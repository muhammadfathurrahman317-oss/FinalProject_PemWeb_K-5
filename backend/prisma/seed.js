import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATASET_DIR = path.resolve(__dirname, "../../dataset");

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 20_000,
  connectionTimeoutMillis: 15_000,
  keepAlive: true,
});
pool.on("error", (err) => {
  console.error("[seed pg.Pool] Idle client error:", err.message);
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

/**
 * Parser CSV sederhana sesuai RFC-4180 (mendukung field dalam tanda kutip ganda)
 */
function parseCsv(filename) {
  const filePath = path.join(DATASET_DIR, filename);
  const content = fs.readFileSync(filePath, "utf8").trim();
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];
    const next = content[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== "")) {
      rows.push(row);
    }
  }

  const [headers, ...dataRows] = rows;
  return dataRows.map((values) => {
    const obj = {};
    headers.forEach((header, idx) => {
      obj[header] = values[idx] ?? "";
    });
    return obj;
  });
}

async function seed() {
  console.log("Memulai proses seeding Biro Manajemen Aset Kampus dari folder dataset/...");

  // Bersihkan data lama dengan urutan foreign key yang aman (idempoten)
  await prisma.logAktivitas.deleteMany();
  await prisma.detailPeminjaman.deleteMany();
  await prisma.peminjaman.deleteMany();
  await prisma.ruanganFasilitas.deleteMany();
  await prisma.peralatan.deleteMany();
  await prisma.ruangan.deleteMany();
  await prisma.fasilitas.deleteMany();
  await prisma.kategoriAset.deleteMany();

  // 1. Seed KategoriAset
  const kategoriRows = parseCsv("kategori_aset.csv");
  const kategoriMap = new Map();
  for (const row of kategoriRows) {
    const created = await prisma.kategoriAset.create({
      data: {
        kode: row.kode,
        nama: row.nama,
        deskripsi: row.deskripsi || null,
      },
    });
    kategoriMap.set(created.kode, created);
  }
  console.log(`- KategoriAset: ${kategoriMap.size} data`);

  // 2. Seed Fasilitas
  const fasilitasRows = parseCsv("fasilitas.csv");
  const fasilitasMap = new Map();
  for (const row of fasilitasRows) {
    const created = await prisma.fasilitas.create({
      data: {
        kode: row.kode,
        nama: row.nama,
        deskripsi: row.deskripsi || null,
      },
    });
    fasilitasMap.set(created.kode, created);
  }
  console.log(`- Fasilitas: ${fasilitasMap.size} data`);

  // 3. Seed Ruangan
  const ruanganRows = parseCsv("ruangan.csv");
  const ruanganMap = new Map();
  for (const row of ruanganRows) {
    const created = await prisma.ruangan.create({
      data: {
        kodeRuangan: row.kodeRuangan,
        nama: row.nama,
        tipe: row.tipe,
        gedung: row.gedung,
        lantai: row.lantai || null,
        kapasitas: Number(row.kapasitas),
        statusOperasional: row.statusOperasional,
        deskripsi: row.deskripsi || null,
      },
    });
    ruanganMap.set(created.kodeRuangan, created);
  }
  console.log(`- Ruangan: ${ruanganMap.size} data`);

  // 4. Seed RuanganFasilitas (Many-to-Many)
  const rfRows = parseCsv("ruangan_fasilitas.csv");
  for (const row of rfRows) {
    const ruangan = ruanganMap.get(row.kodeRuangan);
    const fasilitas = fasilitasMap.get(row.kodeFasilitas);
    if (ruangan && fasilitas) {
      await prisma.ruanganFasilitas.create({
        data: {
          ruanganId: ruangan.id,
          fasilitasId: fasilitas.id,
        },
      });
    }
  }
  console.log(`- RuanganFasilitas (M:N): ${rfRows.length} relasi`);

  // 5. Seed Peralatan (hitung stokTersedia sementara = stokTotal - stokRusak)
  const peralatanRows = parseCsv("peralatan.csv");
  const peralatanMap = new Map();
  for (const row of peralatanRows) {
    const kategori = kategoriMap.get(row.kodeKategori);
    const stokTotal = Number(row.stokTotal);
    const stokRusak = Number(row.stokRusak);
    const created = await prisma.peralatan.create({
      data: {
        kodeAlat: row.kodeAlat,
        nama: row.nama,
        kategoriId: kategori.id,
        stokTotal,
        stokRusak,
        stokTersedia: stokTotal - stokRusak,
        satuan: row.satuan || "unit",
        lokasiGudang: row.lokasiGudang || null,
      },
    });
    peralatanMap.set(created.kodeAlat, created);
  }
  console.log(`- Peralatan: ${peralatanMap.size} data`);

  // 6. Seed Peminjaman + LogAktivitas historis
  const peminjamanRows = parseCsv("peminjaman.csv");
  const peminjamanMap = new Map();
  const baseCreated = new Date("2026-11-01T08:00:00+07:00");

  for (let i = 0; i < peminjamanRows.length; i += 1) {
    const row = peminjamanRows[i];
    const ruangan = row.kodeRuangan ? ruanganMap.get(row.kodeRuangan) : null;
    const waktuMulai = new Date(row.waktuMulai);
    const waktuSelesai = new Date(row.waktuSelesai);
    const createdAt = new Date(baseCreated.getTime() + i * 24 * 60 * 60 * 1000);

    const disetujuiPada = ["DISETUJUI", "BERLANGSUNG", "SELESAI", "DIBATALKAN"].includes(row.status)
      ? new Date(createdAt.getTime() + 2 * 60 * 60 * 1000)
      : null;
    const diambilPada = ["BERLANGSUNG", "SELESAI"].includes(row.status)
      ? new Date(waktuMulai.getTime() - 30 * 60 * 1000)
      : null;
    const dikembalikanPada = row.status === "SELESAI"
      ? new Date(waktuSelesai.getTime() + 15 * 60 * 1000)
      : null;

    const created = await prisma.peminjaman.create({
      data: {
        kodeBooking: row.kodeBooking,
        namaKegiatan: row.namaKegiatan,
        organisasiPemohon: row.organisasiPemohon,
        penanggungJawab: row.penanggungJawab,
        kontak: row.kontak,
        ruanganId: ruangan ? ruangan.id : null,
        jumlahPeserta: Number(row.jumlahPeserta),
        waktuMulai,
        waktuSelesai,
        status: row.status,
        catatanAdmin: row.catatanAdmin || null,
        disetujuiPada,
        diambilPada,
        dikembalikanPada,
        createdAt,
      },
    });
    peminjamanMap.set(created.kodeBooking, created);

    // Bangun riwayat LogAktivitas sesuai status akhir
    const logs = [
      {
        peminjamanId: created.id,
        aksi: "AJUKAN",
        statusSebelum: null,
        statusSesudah: "DIAJUKAN",
        keterangan: `Pengajuan baru oleh ${created.organisasiPemohon} (${created.penanggungJawab})`,
        aktor: created.penanggungJawab,
        createdAt,
      },
    ];

    if (row.status === "DITOLAK") {
      logs.push({
        peminjamanId: created.id,
        aksi: "TOLAK",
        statusSebelum: "DIAJUKAN",
        statusSesudah: "DITOLAK",
        keterangan: row.catatanAdmin || "Pengajuan ditolak oleh Petugas BMA",
        aktor: "Petugas BMA",
        createdAt: new Date(createdAt.getTime() + 3 * 60 * 60 * 1000),
      });
    }

    if (["DISETUJUI", "BERLANGSUNG", "SELESAI", "DIBATALKAN"].includes(row.status)) {
      logs.push({
        peminjamanId: created.id,
        aksi: "SETUJUI",
        statusSebelum: "DIAJUKAN",
        statusSesudah: "DISETUJUI",
        keterangan: "Pengajuan diverifikasi dan disetujui; jadwal ruangan serta stok peralatan dialokasikan",
        aktor: "Petugas BMA",
        createdAt: disetujuiPada,
      });
    }

    if (row.status === "DIBATALKAN") {
      logs.push({
        peminjamanId: created.id,
        aksi: "BATALKAN",
        statusSebelum: "DISETUJUI",
        statusSesudah: "DIBATALKAN",
        keterangan: row.catatanAdmin || "Peminjaman dibatalkan; stok peralatan dikembalikan",
        aktor: "Petugas BMA",
        createdAt: new Date(disetujuiPada.getTime() + 6 * 60 * 60 * 1000),
      });
    }

    if (["BERLANGSUNG", "SELESAI"].includes(row.status)) {
      logs.push({
        peminjamanId: created.id,
        aksi: "MULAI",
        statusSebelum: "DISETUJUI",
        statusSesudah: "BERLANGSUNG",
        keterangan: "Kunci ruangan dan/atau peralatan telah diserahkan kepada penanggung jawab acara",
        aktor: "Petugas BMA",
        createdAt: diambilPada,
      });
    }

    if (row.status === "SELESAI") {
      logs.push({
        peminjamanId: created.id,
        aksi: "SELESAI",
        statusSebelum: "BERLANGSUNG",
        statusSesudah: "SELESAI",
        keterangan: row.catatanAdmin || "Peminjaman selesai dan seluruh peralatan telah dikembalikan",
        aktor: "Petugas BMA",
        createdAt: dikembalikanPada,
      });
    }

    await prisma.logAktivitas.createMany({ data: logs });
  }
  console.log(`- Peminjaman: ${peminjamanMap.size} data`);

  // 7. Seed DetailPeminjaman + sinkronkan stokTersedia untuk peminjaman aktif (DISETUJUI & BERLANGSUNG)
  const detailRows = parseCsv("detail_peminjaman.csv");
  const activeAllocated = new Map();

  for (const row of detailRows) {
    const peminjaman = peminjamanMap.get(row.kodeBooking);
    const peralatan = peralatanMap.get(row.kodeAlat);
    if (!peminjaman || !peralatan) continue;

    const jumlahPinjam = Number(row.jumlahPinjam);
    await prisma.detailPeminjaman.create({
      data: {
        peminjamanId: peminjaman.id,
        peralatanId: peralatan.id,
        jumlahPinjam,
        jumlahKembaliBaik: Number(row.jumlahKembaliBaik || 0),
        jumlahKembaliRusak: Number(row.jumlahKembaliRusak || 0),
        catatanKondisi: row.catatanKondisi || null,
      },
    });

    if (["DISETUJUI", "BERLANGSUNG"].includes(peminjaman.status)) {
      activeAllocated.set(
        peralatan.id,
        (activeAllocated.get(peralatan.id) || 0) + jumlahPinjam
      );
    }
  }

  // Kurangi stokTersedia sesuai alokasi aktif agar 100% sinkron dengan database
  for (const [peralatanId, allocated] of activeAllocated.entries()) {
    await prisma.peralatan.update({
      where: { id: peralatanId },
      data: {
        stokTersedia: { decrement: allocated },
      },
    });
  }

  const totalLogs = await prisma.logAktivitas.count();
  console.log(`- DetailPeminjaman: ${detailRows.length} data`);
  console.log(`- LogAktivitas: ${totalLogs} data`);
  console.log("Seeding selesai dengan sukses!");
}

seed()
  .catch((error) => {
    console.error("Gagal melakukan seeding:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
