process.env.DATABASE_URL ||= "postgresql://bma_user:bma_password@localhost:5432/bma_campus_assets";

import test from "node:test";
import assert from "node:assert/strict";

const {
  ALLOWED_TRANSITIONS,
  STATUS_LIST,
  approvePeminjaman,
  assertTransitionAllowed,
  buildPeminjamanWhere,
  completePeminjaman,
  deletePeminjaman,
  findLowStockItems,
  normalizeItems,
  startPeminjaman,
} = await import("../src/services/peminjamanService.js");
const {
  completeSchema,
  createOrUpdatePeminjamanSchema,
  parseIdParam,
  peralatanSchema,
  reasonActionSchema,
  ruanganSchema,
  validateBody,
} = await import("../src/lib/validation.js");
const {
  DEMO_USERS,
  attachUser,
  issueToken,
  requireAdmin,
  sanitizeUser,
  verifyToken,
} = await import("../src/middleware/auth.js");
const { AppError } = await import("../src/lib/errors.js");
const {
  PDF_FILENAME_REGEX,
  isValidPdfBuffer,
  sanitizePdfDisplayName,
} = await import("../src/lib/pdfUpload.js");

test("1. State machine enforces all 36 (from, to) status transitions", () => {
  assert.equal(STATUS_LIST.length, 6);
  for (const from of STATUS_LIST) {
    const allowed = ALLOWED_TRANSITIONS[from];
    for (const to of STATUS_LIST) {
      if (from === to) {
        assert.throws(
          () => assertTransitionAllowed(from, to),
          (err) => err instanceof AppError && err.statusCode === 409
        );
      } else if (allowed.includes(to)) {
        assert.doesNotThrow(() => assertTransitionAllowed(from, to));
      } else {
        assert.throws(
          () => assertTransitionAllowed(from, to),
          (err) => err instanceof AppError && err.statusCode === 400
        );
      }
    }
  }
});

test("2. buildPeminjamanWhere combines ruanganId and tipePeminjaman via AND without overwriting", () => {
  const emptyWhere = buildPeminjamanWhere({});
  assert.deepEqual(emptyWhere, {});

  const roomOnly = buildPeminjamanWhere({
    ruanganId: "3",
    tipePeminjaman: "RUANGAN_SAJA",
    status: "DISETUJUI",
    search: "Seminar",
    tanggalDari: "2026-12-01",
    tanggalSampai: "2026-12-31",
  });

  assert.ok(Array.isArray(roomOnly.AND), "Conditions should be joined with AND");
  assert.deepEqual(roomOnly.AND[1], { status: "DISETUJUI" });
  assert.deepEqual(roomOnly.AND[2], { ruanganId: 3 });
  assert.deepEqual(roomOnly.AND[3], { ruanganId: { not: null } });
  assert.deepEqual(roomOnly.AND[4], { detailPeminjamans: { none: {} } });

  const equipOnly = buildPeminjamanWhere({
    ruanganId: "3",
    tipePeminjaman: "PERALATAN_SAJA",
  });
  assert.ok(equipOnly.AND.some((c) => c.ruanganId === 3));
  assert.ok(equipOnly.AND.some((c) => c.ruanganId === null));
  assert.ok(equipOnly.AND.some((c) => c.detailPeminjamans?.some));

  const both = buildPeminjamanWhere({
    ruanganId: "2",
    tipePeminjaman: "RUANGAN_DAN_PERALATAN",
  });
  assert.ok(both.AND.some((c) => c.ruanganId === 2));
  assert.ok(both.AND.some((c) => c.detailPeminjamans?.some));
});

test("3. Zod validation schemas and parseIdParam reject invalid input cleanly", () => {
  assert.equal(parseIdParam({ params: { id: "12" } }), 12);
  for (const bad of ["abc", "0", "-5", "1.5", ""]) {
    assert.throws(
      () => parseIdParam({ params: { id: bad } }),
      (err) => err instanceof AppError && err.statusCode === 400
    );
  }

  const validBooking = createOrUpdatePeminjamanSchema.safeParse({
    namaKegiatan: "Seminar Nasional AI",
    organisasiPemohon: "HMTI ITS",
    penanggungJawab: "Andi Wijaya",
    kontak: "08123456789",
    ruanganId: "2",
    jumlahPeserta: "120",
    waktuMulai: "2026-12-22T08:00:00+07:00",
    waktuSelesai: "2026-12-22T16:00:00+07:00",
    items: [{ peralatanId: "1", jumlahPinjam: "2" }],
  });
  assert.equal(validBooking.success, true);
  assert.equal(validBooking.data.ruanganId, 2);
  assert.equal(validBooking.data.items[0].jumlahPinjam, 2);

  const badReason = reasonActionSchema.safeParse({ catatanAdmin: "  " });
  assert.equal(badReason.success, false);

  const badRoom = ruanganSchema.safeParse({ kodeRuangan: "r", nama: "A", gedung: "B", kapasitas: 0 });
  assert.equal(badRoom.success, false);

  const goodEquip = peralatanSchema.safeParse({
    kodeAlat: "alt-099",
    nama: "Mixer Audio",
    kategoriId: "1",
    stokTotal: "5",
    stokRusak: "1",
  });
  assert.equal(goodEquip.success, true);
  assert.equal(goodEquip.data.kodeAlat, "ALT-099");

  const badComplete = completeSchema.safeParse({
    items: [{ jumlahKembaliBaik: 1, jumlahKembaliRusak: 0 }],
  });
  assert.equal(badComplete.success, false);

  // validateBody forwards fieldErrors
  let forwardedErr = null;
  validateBody(reasonActionSchema)({ body: { catatanAdmin: "" } }, {}, (e) => {
    forwardedErr = e;
  });
  assert.ok(forwardedErr instanceof AppError);
  assert.equal(forwardedErr.statusCode, 400);
  assert.ok(forwardedErr.details?.fieldErrors?.catatanAdmin);
});

test("4. Auth tokens and RBAC requireAdmin enforce role separation", () => {
  const adminUser = sanitizeUser(DEMO_USERS[0]);
  const pemohonUser = sanitizeUser(DEMO_USERS[1]);

  const adminToken = issueToken(adminUser);
  const pemohonToken = issueToken(pemohonUser);

  assert.equal(verifyToken(adminToken)?.role, "PETUGAS_BMA");
  assert.equal(verifyToken(pemohonToken)?.role, "PEMOHON");
  assert.equal(verifyToken(`${adminToken}tampered`), null);

  // attachUser parses Bearer token
  const reqPemohon = { headers: { authorization: `Bearer ${pemohonToken}` } };
  attachUser(reqPemohon, {}, () => {});
  assert.equal(reqPemohon.user?.role, "PEMOHON");

  let err403 = null;
  requireAdmin(reqPemohon, {}, (e) => {
    err403 = e;
  });
  assert.ok(err403 instanceof AppError);
  assert.equal(err403.statusCode, 403);

  const reqAdmin = { headers: { authorization: `Bearer ${adminToken}` } };
  attachUser(reqAdmin, {}, () => {});
  let errAdmin = null;
  requireAdmin(reqAdmin, {}, (e) => {
    errAdmin = e;
  });
  assert.equal(errAdmin, undefined);
});

test("5. Service edge cases: completePeminjaman dual-map, startPeminjaman PERAWATAN guard, deletePeminjaman race, normalizeItems & lowStock", async () => {
  // normalizeItems duplicate guard
  assert.throws(
    () =>
      normalizeItems([
        { peralatanId: 1, jumlahPinjam: 1 },
        { peralatanId: 1, jumlahPinjam: 2 },
      ]),
    (err) => err instanceof AppError && err.statusCode === 400
  );

  // findLowStockItems
  const low = findLowStockItems([
    { peralatanId: 1, jumlahPinjam: 3, peralatan: { nama: "Proyektor", stokTersedia: 1, satuan: "unit" } },
    { peralatanId: 2, jumlahPinjam: 2, peralatan: { nama: "Mic", stokTersedia: 5, satuan: "set" } },
  ]);
  assert.equal(low.length, 1);
  assert.equal(low[0].nama, "Proyektor");

  // completePeminjaman non-colliding detailId vs peralatanId
  const updatedDetails = [];
  const updatedEquip = [];
  const mockDbComplete = {
    $transaction: async (fn) =>
      fn({
        peminjaman: {
          findUnique: async () => ({
            id: 23,
            status: "BERLANGSUNG",
            detailPeminjamans: [
              { id: 10, peralatanId: 20, jumlahPinjam: 3, peralatan: { nama: "Mic" } },
              { id: 20, peralatanId: 10, jumlahPinjam: 5, peralatan: { nama: "Kursi" } },
            ],
          }),
          updateMany: async () => ({ count: 1 }),
        },
        detailPeminjaman: {
          update: async ({ where, data }) => {
            updatedDetails.push({ id: where.id, ...data });
          },
        },
        peralatan: {
          update: async ({ where, data }) => {
            updatedEquip.push({ id: where.id, ...data });
          },
        },
        logAktivitas: {
          create: async () => ({}),
        },
      }),
  };

  await completePeminjaman(
    23,
    {
      items: [
        { detailId: 10, jumlahKembaliBaik: 2, jumlahKembaliRusak: 1 },
        { detailId: 20, jumlahKembaliBaik: 5, jumlahKembaliRusak: 0 },
      ],
      aktor: "Petugas BMA",
    },
    mockDbComplete
  );

  assert.deepEqual(updatedDetails, [
    { id: 10, jumlahKembaliBaik: 2, jumlahKembaliRusak: 1, catatanKondisi: "1 unit rusak saat dikembalikan" },
    { id: 20, jumlahKembaliBaik: 5, jumlahKembaliRusak: 0, catatanKondisi: "Kondisi baik" },
  ]);
  assert.equal(updatedEquip[0].id, 20);
  assert.equal(updatedEquip[0].stokTersedia.increment, 2);
  assert.equal(updatedEquip[0].stokRusak.increment, 1);

  // startPeminjaman blocks room under PERAWATAN
  const mockDbStart = {
    $transaction: async (fn) =>
      fn({
        peminjaman: {
          findUnique: async () => ({
            id: 50,
            status: "DISETUJUI",
            ruangan: { id: 8, nama: "Aula Timur", statusOperasional: "PERAWATAN" },
          }),
        },
      }),
  };
  await assert.rejects(
    () => startPeminjaman(50, {}, mockDbStart),
    (err) => err instanceof AppError && err.statusCode === 400
  );

  // deletePeminjaman rejects 409 when atomic deleteMany count === 0
  const mockDbDelete = {
    $transaction: async (fn) =>
      fn({
        peminjaman: {
          findUnique: async () => ({ id: 99, status: "DIAJUKAN", kodeBooking: "BMA-2026-0099" }),
          deleteMany: async () => ({ count: 0 }),
        },
      }),
  };
  await assert.rejects(
    () => deletePeminjaman(99, mockDbDelete),
    (err) => err instanceof AppError && err.statusCode === 409
  );

  // approvePeminjaman calls room lock + returns 409 on schedule conflict
  let lockCalled = false;
  const mockDbApprove = {
    $transaction: async (fn) =>
      fn({
        $executeRaw: async () => {
          lockCalled = true;
        },
        peminjaman: {
          findUnique: async () => ({
            id: 21,
            status: "DIAJUKAN",
            ruanganId: 1,
            jumlahPeserta: 500,
            waktuMulai: new Date("2026-12-15T10:00:00+07:00"),
            waktuSelesai: new Date("2026-12-15T15:00:00+07:00"),
            ruangan: { id: 1, nama: "Auditorium", kapasitas: 1200, statusOperasional: "TERSEDIA" },
            detailPeminjamans: [],
          }),
          updateMany: async () => ({ count: 1 }),
          findFirst: async () => ({
            id: 15,
            kodeBooking: "BMA-2026-0015",
            namaKegiatan: "Dies Natalis",
          }),
        },
        ruangan: {
          findUnique: async () => ({
            id: 1,
            nama: "Auditorium",
            kapasitas: 1200,
            statusOperasional: "TERSEDIA",
          }),
        },
      }),
  };
  await assert.rejects(
    () => approvePeminjaman(21, {}, mockDbApprove),
    (err) => err instanceof AppError && err.statusCode === 409
  );
  assert.equal(lockCalled, true);
});

test("6. PDF upload validation: magic bytes, display name sanitization, UUID filename regex, and Zod dokumenPath guard", () => {
  assert.equal(isValidPdfBuffer(Buffer.from("%PDF-1.4\n1 0 obj\n%%EOF")), true);
  assert.equal(isValidPdfBuffer(Buffer.from("<html>not pdf</html>")), false);
  assert.equal(isValidPdfBuffer(null), false);

  const sanitized = sanitizePdfDisplayName("../../Surat Permohonan: Acara*2026");
  assert.ok(sanitized.endsWith(".pdf"));
  assert.equal(sanitized.includes(".."), false);
  assert.equal(sanitized.includes("/"), false);

  const validUuidPdf = "123e4567-e89b-12d3-a456-426614174000.pdf";
  assert.equal(PDF_FILENAME_REGEX.test(validUuidPdf), true);
  assert.equal(PDF_FILENAME_REGEX.test("../evil.pdf"), false);

  const badZod = createOrUpdatePeminjamanSchema.safeParse({
    namaKegiatan: "Rapat Kerja",
    organisasiPemohon: "BEM ITS",
    penanggungJawab: "Budi",
    kontak: "08123456789",
    ruanganId: 1,
    jumlahPeserta: 20,
    waktuMulai: "2027-01-10T09:00:00.000Z",
    waktuSelesai: "2027-01-10T12:00:00.000Z",
    dokumenPath: "../evil.pdf",
  });
  assert.equal(badZod.success, false);

  const goodZod = createOrUpdatePeminjamanSchema.safeParse({
    namaKegiatan: "Rapat Kerja",
    organisasiPemohon: "BEM ITS",
    penanggungJawab: "Budi",
    kontak: "08123456789",
    ruanganId: 1,
    jumlahPeserta: 20,
    waktuMulai: "2027-01-10T09:00:00.000Z",
    waktuSelesai: "2027-01-10T12:00:00.000Z",
    dokumenNama: "surat-permohonan.pdf",
    dokumenPath: validUuidPdf,
    dokumenUkuran: 10240,
  });
  assert.equal(goodZod.success, true);
});
