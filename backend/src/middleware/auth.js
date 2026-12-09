import crypto from "node:crypto";
import { AppError } from "../lib/errors.js";

const AUTH_SECRET = process.env.AUTH_SECRET || "sim-bma-its-dev-secret-2026";
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 hari

export const DEMO_USERS = [
  {
    id: 1,
    email: "admin@bma.its.ac.id",
    password: process.env.DEMO_ADMIN_PASSWORD || "bma2026",
    role: "PETUGAS_BMA",
    name: "Petugas BMA (Verdya)",
    unit: "Biro Manajemen Aset ITS",
  },
  {
    id: 2,
    email: "pemohon@its.ac.id",
    password: process.env.DEMO_PEMOHON_PASSWORD || "its2026",
    role: "PEMOHON",
    name: "Andi Wijaya",
    unit: "Himpunan Mahasiswa Informatika",
  },
];

function toBase64Url(value) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function fromBase64Url(value) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signPayload(encodedPayload) {
  return crypto.createHmac("sha256", AUTH_SECRET).update(encodedPayload).digest("base64url");
}

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    unit: user.unit,
  };
}

export function issueToken(user) {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    unit: user.unit,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = signPayload(encoded);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(fromBase64Url(encoded));
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return sanitizeUser(parsed);
  } catch {
    return null;
  }
}

export function attachUser(req, _res, next) {
  const authHeader = req.headers?.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const user = verifyToken(token);
    if (user) {
      req.user = user;
      return next();
    }
  }

  const headerRole = String(req.headers?.["x-bma-role"] || "").trim().toUpperCase();
  if (headerRole === "PEMOHON") {
    req.user = sanitizeUser(DEMO_USERS[1]);
  } else if (headerRole === "PETUGAS_BMA") {
    req.user = sanitizeUser(DEMO_USERS[0]);
  } else {
    req.user = null;
  }
  return next();
}

export function requireAdmin(req, _res, next) {
  if (req.user && req.user.role !== "PETUGAS_BMA") {
    return next(
      new AppError(
        403,
        "Akses ditolak: tindakan ini hanya dapat dilakukan oleh Petugas BMA."
      )
    );
  }

  if (!req.user && process.env.STRICT_AUTH === "true") {
    return next(
      new AppError(401, "Autentikasi Petugas BMA diperlukan untuk tindakan ini.")
    );
  }

  return next();
}

export function resolveActor(req, fallback = "Petugas BMA") {
  const fromBody = req.body?.aktor ? String(req.body.aktor).trim() : "";
  if (fromBody) return fromBody;
  if (req.user?.name) return req.user.name;
  return fallback;
}
