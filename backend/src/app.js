import express from "express";
import cors from "cors";
import { attachUser } from "./middleware/auth.js";
import authRouter from "./routes/auth.js";
import optionsRouter from "./routes/options.js";
import kategoriRouter from "./routes/kategori.js";
import fasilitasRouter from "./routes/fasilitas.js";
import ruanganRouter from "./routes/ruangan.js";
import peralatanRouter from "./routes/peralatan.js";
import peminjamanRouter from "./routes/peminjaman.js";
import dashboardRouter from "./routes/dashboard.js";
import auditLogRouter from "./routes/auditLog.js";
import { errorMiddleware } from "./lib/errors.js";

export function createApp() {
  const app = express();

  const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173";
  app.use(
    cors({
      origin: corsOrigin.split(",").map((s) => s.trim()),
      allowedHeaders: ["Content-Type", "Authorization", "X-BMA-Role"],
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(attachUser);

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "BMA Campus Assets API",
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/options", optionsRouter);
  app.use("/api/kategori", kategoriRouter);
  app.use("/api/fasilitas", fasilitasRouter);
  app.use("/api/ruangan", ruanganRouter);
  app.use("/api/peralatan", peralatanRouter);
  app.use("/api/peminjaman", peminjamanRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/audit-log", auditLogRouter);

  app.use((_req, res) => {
    res.status(404).json({
      error: true,
      message: "Endpoint API tidak ditemukan.",
    });
  });

  app.use(errorMiddleware);
  return app;
}
