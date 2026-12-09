export class AppError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export function errorMiddleware(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: true,
      message: err.message,
      details: err.details,
    });
  }

  // Error kode Prisma yang umum
  if (err && typeof err === "object" && "code" in err) {
    if (err.code === "P2002") {
      return res.status(409).json({
        error: true,
        message: "Data duplikat: nilai unik sudah terdaftar di database.",
        details: err.meta ?? null,
      });
    }
    if (err.code === "P2003") {
      return res.status(409).json({
        error: true,
        message: "Aksi ditolak karena data masih terhubung dengan catatan lain.",
        details: err.meta ?? null,
      });
    }
    if (err.code === "P2025") {
      return res.status(404).json({
        error: true,
        message: "Data yang diminta tidak ditemukan.",
        details: err.meta ?? null,
      });
    }
  }

  console.error("Unhandled API error:", err);
  return res.status(500).json({
    error: true,
    message: "Terjadi kesalahan internal pada server.",
    details: process.env.NODE_ENV === "development" ? err.message : null,
  });
}
