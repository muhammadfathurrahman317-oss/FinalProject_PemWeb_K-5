-- CreateEnum
CREATE TYPE "TipeRuangan" AS ENUM ('AULA', 'AUDITORIUM', 'RUANG_SIDANG', 'SEMINAR');

-- CreateEnum
CREATE TYPE "StatusRuangan" AS ENUM ('TERSEDIA', 'PERAWATAN');

-- CreateEnum
CREATE TYPE "StatusPeminjaman" AS ENUM ('DIAJUKAN', 'DISETUJUI', 'BERLANGSUNG', 'SELESAI', 'DITOLAK', 'DIBATALKAN');

-- CreateTable
CREATE TABLE "kategori_aset" (
    "id" SERIAL NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kategori_aset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "peralatan" (
    "id" SERIAL NOT NULL,
    "kodeAlat" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kategoriId" INTEGER NOT NULL,
    "stokTotal" INTEGER NOT NULL DEFAULT 0,
    "stokTersedia" INTEGER NOT NULL DEFAULT 0,
    "stokRusak" INTEGER NOT NULL DEFAULT 0,
    "satuan" TEXT NOT NULL DEFAULT 'unit',
    "lokasiGudang" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "peralatan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ruangan" (
    "id" SERIAL NOT NULL,
    "kodeRuangan" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "tipe" "TipeRuangan" NOT NULL DEFAULT 'AULA',
    "gedung" TEXT NOT NULL,
    "lantai" TEXT,
    "kapasitas" INTEGER NOT NULL,
    "statusOperasional" "StatusRuangan" NOT NULL DEFAULT 'TERSEDIA',
    "deskripsi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ruangan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fasilitas" (
    "id" SERIAL NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fasilitas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ruangan_fasilitas" (
    "ruanganId" INTEGER NOT NULL,
    "fasilitasId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ruangan_fasilitas_pkey" PRIMARY KEY ("ruanganId","fasilitasId")
);

-- CreateTable
CREATE TABLE "peminjaman" (
    "id" SERIAL NOT NULL,
    "kodeBooking" TEXT NOT NULL,
    "namaKegiatan" TEXT NOT NULL,
    "organisasiPemohon" TEXT NOT NULL,
    "penanggungJawab" TEXT NOT NULL,
    "kontak" TEXT NOT NULL,
    "ruanganId" INTEGER,
    "jumlahPeserta" INTEGER NOT NULL DEFAULT 1,
    "waktuMulai" TIMESTAMP(3) NOT NULL,
    "waktuSelesai" TIMESTAMP(3) NOT NULL,
    "status" "StatusPeminjaman" NOT NULL DEFAULT 'DIAJUKAN',
    "catatanAdmin" TEXT,
    "disetujuiPada" TIMESTAMP(3),
    "diambilPada" TIMESTAMP(3),
    "dikembalikanPada" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "peminjaman_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "detail_peminjaman" (
    "id" SERIAL NOT NULL,
    "peminjamanId" INTEGER NOT NULL,
    "peralatanId" INTEGER NOT NULL,
    "jumlahPinjam" INTEGER NOT NULL,
    "jumlahKembaliBaik" INTEGER NOT NULL DEFAULT 0,
    "jumlahKembaliRusak" INTEGER NOT NULL DEFAULT 0,
    "catatanKondisi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "detail_peminjaman_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "log_aktivitas" (
    "id" SERIAL NOT NULL,
    "peminjamanId" INTEGER NOT NULL,
    "aksi" TEXT NOT NULL,
    "statusSebelum" "StatusPeminjaman",
    "statusSesudah" "StatusPeminjaman" NOT NULL,
    "keterangan" TEXT NOT NULL,
    "aktor" TEXT NOT NULL DEFAULT 'Petugas BMA',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "log_aktivitas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "kategori_aset_kode_key" ON "kategori_aset"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "kategori_aset_nama_key" ON "kategori_aset"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "peralatan_kodeAlat_key" ON "peralatan"("kodeAlat");

-- CreateIndex
CREATE INDEX "peralatan_kategoriId_idx" ON "peralatan"("kategoriId");

-- CreateIndex
CREATE UNIQUE INDEX "ruangan_kodeRuangan_key" ON "ruangan"("kodeRuangan");

-- CreateIndex
CREATE INDEX "ruangan_tipe_statusOperasional_idx" ON "ruangan"("tipe", "statusOperasional");

-- CreateIndex
CREATE UNIQUE INDEX "fasilitas_kode_key" ON "fasilitas"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "fasilitas_nama_key" ON "fasilitas"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "peminjaman_kodeBooking_key" ON "peminjaman"("kodeBooking");

-- CreateIndex
CREATE INDEX "peminjaman_status_idx" ON "peminjaman"("status");

-- CreateIndex
CREATE INDEX "peminjaman_ruanganId_waktuMulai_waktuSelesai_idx" ON "peminjaman"("ruanganId", "waktuMulai", "waktuSelesai");

-- CreateIndex
CREATE UNIQUE INDEX "detail_peminjaman_peminjamanId_peralatanId_key" ON "detail_peminjaman"("peminjamanId", "peralatanId");

-- CreateIndex
CREATE INDEX "log_aktivitas_peminjamanId_createdAt_idx" ON "log_aktivitas"("peminjamanId", "createdAt");

-- AddForeignKey
ALTER TABLE "peralatan" ADD CONSTRAINT "peralatan_kategoriId_fkey" FOREIGN KEY ("kategoriId") REFERENCES "kategori_aset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ruangan_fasilitas" ADD CONSTRAINT "ruangan_fasilitas_ruanganId_fkey" FOREIGN KEY ("ruanganId") REFERENCES "ruangan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ruangan_fasilitas" ADD CONSTRAINT "ruangan_fasilitas_fasilitasId_fkey" FOREIGN KEY ("fasilitasId") REFERENCES "fasilitas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "peminjaman" ADD CONSTRAINT "peminjaman_ruanganId_fkey" FOREIGN KEY ("ruanganId") REFERENCES "ruangan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detail_peminjaman" ADD CONSTRAINT "detail_peminjaman_peminjamanId_fkey" FOREIGN KEY ("peminjamanId") REFERENCES "peminjaman"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detail_peminjaman" ADD CONSTRAINT "detail_peminjaman_peralatanId_fkey" FOREIGN KEY ("peralatanId") REFERENCES "peralatan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "log_aktivitas" ADD CONSTRAINT "log_aktivitas_peminjamanId_fkey" FOREIGN KEY ("peminjamanId") REFERENCES "peminjaman"("id") ON DELETE CASCADE ON UPDATE CASCADE;
