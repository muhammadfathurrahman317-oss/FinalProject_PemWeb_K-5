import { z } from "zod";
import { AppError } from "./errors.js";

export function formatZodIssues(issues = []) {
  const fieldErrors = {};
  const messages = [];

  for (const issue of issues) {
    const pathKey = issue.path?.length ? issue.path.join(".") : "_form";
    if (!fieldErrors[pathKey]) {
      fieldErrors[pathKey] = issue.message;
    }
    messages.push(issue.message);
  }

  return {
    message: messages[0] || "Input tidak valid.",
    fieldErrors,
    issues: messages,
  };
}

export function parseIdParam(req, paramName = "id") {
  const raw = req.params?.[paramName];
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError(400, `Parameter ${paramName} tidak valid.`);
  }
  return parsed;
}

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const formatted = formatZodIssues(result.error.issues);
      return next(
        new AppError(400, formatted.message, {
          fieldErrors: formatted.fieldErrors,
          issues: formatted.issues,
        })
      );
    }
    req.body = result.data;
    return next();
  };
}

const optionalTrimmedString = z.preprocess(
  (val) => {
    if (val === undefined || val === null) return null;
    const str = String(val).trim();
    return str === "" ? null : str;
  },
  z.string().nullable()
);

const validDateString = z
  .string({ error: "Tanggal dan waktu wajib diisi." })
  .trim()
  .min(1, "Tanggal dan waktu wajib diisi.")
  .refine((val) => !Number.isNaN(new Date(val).getTime()), {
    message: "Format tanggal dan waktu tidak valid.",
  });

export const bookingItemSchema = z.object({
  peralatanId: z.coerce
    .number({ error: "ID peralatan wajib berupa angka." })
    .int("ID peralatan harus bilangan bulat.")
    .positive("ID peralatan tidak valid."),
  jumlahPinjam: z.coerce
    .number({ error: "Jumlah pinjam wajib berupa angka." })
    .int("Jumlah pinjam harus bilangan bulat.")
    .min(1, "Jumlah pinjam minimal 1."),
});

export const createOrUpdatePeminjamanSchema = z.object({
  namaKegiatan: z
    .string({ error: "Nama kegiatan wajib diisi." })
    .trim()
    .min(3, "Nama kegiatan minimal 3 karakter.")
    .max(180, "Nama kegiatan maksimal 180 karakter."),
  organisasiPemohon: z
    .string({ error: "Organisasi / unit pemohon wajib diisi." })
    .trim()
    .min(2, "Organisasi / unit pemohon minimal 2 karakter.")
    .max(150, "Organisasi / unit pemohon maksimal 150 karakter."),
  penanggungJawab: z
    .string({ error: "Nama penanggung jawab wajib diisi." })
    .trim()
    .min(2, "Nama penanggung jawab minimal 2 karakter.")
    .max(120, "Nama penanggung jawab maksimal 120 karakter."),
  kontak: z
    .string({ error: "Kontak penanggung jawab wajib diisi." })
    .trim()
    .min(6, "Kontak penanggung jawab minimal 6 karakter.")
    .max(60, "Kontak penanggung jawab maksimal 60 karakter."),
  ruanganId: z.preprocess(
    (val) => (val === undefined || val === null || val === "" ? null : Number(val)),
    z
      .number({ error: "ID ruangan tidak valid." })
      .int("ID ruangan harus bilangan bulat.")
      .positive("ID ruangan tidak valid.")
      .nullable()
  ),
  jumlahPeserta: z.preprocess(
    (val) => (val === undefined || val === null || val === "" ? 1 : Number(val)),
    z
      .number({ error: "Jumlah peserta wajib berupa angka." })
      .int("Jumlah peserta harus bilangan bulat.")
      .min(1, "Jumlah peserta minimal 1 orang.")
  ),
  waktuMulai: validDateString,
  waktuSelesai: validDateString,
  catatanAdmin: optionalTrimmedString.optional(),
  dokumenNama: optionalTrimmedString.optional(),
  dokumenPath: optionalTrimmedString
    .refine((val) => val === null || /^[0-9a-f-]{36}\.pdf$/i.test(val), {
      message: "Referensi dokumen PDF tidak valid.",
    })
    .optional(),
  dokumenUkuran: z.preprocess(
    (val) => (val === undefined || val === null || val === "" ? null : Number(val)),
    z
      .number({ error: "Ukuran dokumen tidak valid." })
      .int("Ukuran dokumen harus bilangan bulat.")
      .positive("Ukuran dokumen harus lebih dari 0.")
      .max(5 * 1024 * 1024, "Ukuran file PDF maksimal 5 MB.")
      .nullable()
      .optional()
  ),
  items: z.array(bookingItemSchema).optional().default([]),
});

export const approveSchema = z.object({
  catatanAdmin: optionalTrimmedString.optional(),
  aktor: optionalTrimmedString.optional(),
});

export const reasonActionSchema = z.object({
  catatanAdmin: z
    .string({ error: "Alasan wajib diisi." })
    .trim()
    .min(3, "Alasan wajib diisi minimal 3 karakter.")
    .max(500, "Alasan maksimal 500 karakter."),
  aktor: optionalTrimmedString.optional(),
});

export const startSchema = z.object({
  catatanAdmin: optionalTrimmedString.optional(),
  aktor: optionalTrimmedString.optional(),
});

export const returnItemSchema = z
  .object({
    detailId: z.coerce.number().int().positive().optional(),
    peralatanId: z.coerce.number().int().positive().optional(),
    jumlahKembaliBaik: z.coerce
      .number({ error: "Jumlah kembali baik wajib berupa angka." })
      .int("Jumlah kembali baik harus bilangan bulat.")
      .min(0, "Jumlah kembali baik minimal 0."),
    jumlahKembaliRusak: z.preprocess(
      (val) => (val === undefined || val === null || val === "" ? 0 : Number(val)),
      z
        .number({ error: "Jumlah kembali rusak wajib berupa angka." })
        .int("Jumlah kembali rusak harus bilangan bulat.")
        .min(0, "Jumlah kembali rusak minimal 0.")
    ),
    catatanKondisi: optionalTrimmedString.optional(),
  })
  .refine((item) => item.detailId !== undefined || item.peralatanId !== undefined, {
    message: "Setiap item pengembalian wajib menyertakan detailId atau peralatanId.",
  });

export const completeSchema = z.object({
  catatanAdmin: optionalTrimmedString.optional(),
  aktor: optionalTrimmedString.optional(),
  items: z.array(returnItemSchema).nullable().optional(),
});

export const ruanganSchema = z.object({
  kodeRuangan: z
    .string({ error: "Kode ruangan wajib diisi." })
    .trim()
    .min(2, "Kode ruangan minimal 2 karakter.")
    .transform((v) => v.toUpperCase()),
  nama: z
    .string({ error: "Nama ruangan wajib diisi." })
    .trim()
    .min(2, "Nama ruangan minimal 2 karakter."),
  tipe: z
    .string()
    .trim()
    .optional()
    .default("AULA")
    .transform((v) => v.toUpperCase())
    .refine((v) => ["AULA", "AUDITORIUM", "RUANG_SIDANG", "SEMINAR"].includes(v), {
      message: "Tipe ruangan tidak valid.",
    }),
  gedung: z
    .string({ error: "Nama gedung wajib diisi." })
    .trim()
    .min(2, "Nama gedung wajib diisi."),
  lantai: optionalTrimmedString.optional(),
  kapasitas: z.coerce
    .number({ error: "Kapasitas ruangan wajib berupa angka." })
    .int("Kapasitas ruangan harus bilangan bulat.")
    .min(1, "Kapasitas ruangan minimal 1 orang."),
  statusOperasional: z
    .string()
    .trim()
    .optional()
    .default("TERSEDIA")
    .transform((v) => v.toUpperCase())
    .refine((v) => ["TERSEDIA", "PERAWATAN"].includes(v), {
      message: "Status operasional ruangan tidak valid.",
    }),
  deskripsi: optionalTrimmedString.optional(),
  fasilitasIds: z
    .array(z.coerce.number().int().positive())
    .optional()
    .transform((arr) => (Array.isArray(arr) ? [...new Set(arr)] : undefined)),
});

export const peralatanSchema = z.object({
  kodeAlat: z
    .string({ error: "Kode alat wajib diisi." })
    .trim()
    .min(2, "Kode alat minimal 2 karakter.")
    .transform((v) => v.toUpperCase()),
  nama: z
    .string({ error: "Nama peralatan wajib diisi." })
    .trim()
    .min(2, "Nama peralatan minimal 2 karakter."),
  kategoriId: z.coerce
    .number({ error: "Kategori aset wajib dipilih." })
    .int("Kategori aset tidak valid.")
    .positive("Kategori aset tidak valid."),
  stokTotal: z.coerce
    .number({ error: "Stok total wajib berupa angka." })
    .int("Stok total harus bilangan bulat.")
    .min(0, "Stok total minimal 0."),
  stokRusak: z.preprocess(
    (val) => (val === undefined || val === null || val === "" ? 0 : Number(val)),
    z
      .number({ error: "Stok rusak wajib berupa angka." })
      .int("Stok rusak harus bilangan bulat.")
      .min(0, "Stok rusak minimal 0.")
  ),
  satuan: z.preprocess(
    (val) => (val === undefined || val === null || String(val).trim() === "" ? "unit" : String(val).trim()),
    z.string().min(1)
  ),
  lokasiGudang: optionalTrimmedString.optional(),
});

export const kategoriSchema = z.object({
  kode: z
    .string({ error: "Kode kategori wajib diisi." })
    .trim()
    .min(2, "Kode kategori minimal 2 karakter.")
    .transform((v) => v.toUpperCase()),
  nama: z
    .string({ error: "Nama kategori wajib diisi." })
    .trim()
    .min(2, "Nama kategori minimal 2 karakter."),
  deskripsi: optionalTrimmedString.optional(),
});

export const fasilitasSchema = z.object({
  kode: z
    .string({ error: "Kode fasilitas wajib diisi." })
    .trim()
    .min(2, "Kode fasilitas minimal 2 karakter.")
    .transform((v) => v.toUpperCase()),
  nama: z
    .string({ error: "Nama fasilitas wajib diisi." })
    .trim()
    .min(2, "Nama fasilitas minimal 2 karakter."),
  deskripsi: optionalTrimmedString.optional(),
});

export const loginSchema = z.object({
  email: z
    .string({ error: "Email wajib diisi." })
    .trim()
    .email("Format email tidak valid.")
    .transform((v) => v.toLowerCase()),
  password: z
    .string({ error: "Kata sandi wajib diisi." })
    .min(1, "Kata sandi wajib diisi."),
});

export const demoSwitchSchema = z.object({
  role: z.enum(["PETUGAS_BMA", "PEMOHON"], {
    error: "Peran harus PETUGAS_BMA atau PEMOHON.",
  }),
});
