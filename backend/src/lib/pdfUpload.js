import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import { AppError } from "./errors.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOAD_DIR = path.resolve(__dirname, "../../uploads/dokumen");
export const MAX_PDF_BYTES = 5 * 1024 * 1024;
export const PDF_FILENAME_REGEX = /^[0-9a-f-]{36}\.pdf$/i;

export const uploadPdfMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES,
    files: 1,
  },
}).single("dokumen");

export function runPdfUpload(req, res) {
  return new Promise((resolve, reject) => {
    uploadPdfMiddleware(req, res, (err) => {
      if (!err) return resolve();
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return reject(new AppError(400, "Ukuran file PDF maksimal 5 MB."));
        }
        return reject(new AppError(400, `Gagal mengunggah file: ${err.message}`));
      }
      return reject(err);
    });
  });
}

export function isValidPdfBuffer(buf) {
  return Buffer.isBuffer(buf) && buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
}

export function sanitizePdfDisplayName(name) {
  const base = path.basename(String(name || "dokumen-permohonan.pdf")).trim();
  const cleaned = base.replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, "_").replace(/\s+/g, " ");
  const bounded = cleaned.slice(0, 180) || "dokumen-permohonan.pdf";
  return bounded.toLowerCase().endsWith(".pdf") ? bounded : `${bounded}.pdf`;
}

export async function saveValidatedPdf(file) {
  if (!file) {
    throw new AppError(400, "File PDF surat permohonan wajib dipilih.");
  }

  const ext = path.extname(String(file.originalname || "")).toLowerCase();
  const mime = String(file.mimetype || "").toLowerCase();
  if (ext !== ".pdf" && mime !== "application/pdf") {
    throw new AppError(400, "Format dokumen tidak valid. Hanya file PDF (.pdf) yang diperbolehkan.");
  }

  if (file.size > MAX_PDF_BYTES || (file.buffer && file.buffer.length > MAX_PDF_BYTES)) {
    throw new AppError(400, "Ukuran file PDF maksimal 5 MB.");
  }

  if (!isValidPdfBuffer(file.buffer)) {
    throw new AppError(400, "Konten file bukan PDF yang valid (header %PDF- tidak ditemukan).");
  }

  await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
  const storedFilename = `${crypto.randomUUID()}.pdf`;
  const targetPath = path.join(UPLOAD_DIR, storedFilename);
  await fs.promises.writeFile(targetPath, file.buffer);

  return {
    dokumenNama: sanitizePdfDisplayName(file.originalname),
    dokumenPath: storedFilename,
    dokumenUkuran: file.size || file.buffer.length,
  };
}

export function resolvePdfPath(filename) {
  const raw = String(filename || "").trim();
  if (!PDF_FILENAME_REGEX.test(raw)) {
    throw new AppError(400, "Nama file dokumen tidak valid.");
  }
  return path.join(UPLOAD_DIR, raw);
}

export async function deletePdfIfExists(filename) {
  if (!filename || !PDF_FILENAME_REGEX.test(String(filename).trim())) return;
  try {
    await fs.promises.unlink(path.join(UPLOAD_DIR, String(filename).trim()));
  } catch {
    // Abaikan jika file sudah tidak ada
  }
}
