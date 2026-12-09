import { Router } from "express";
import { AppError, asyncHandler } from "../lib/errors.js";
import { demoSwitchSchema, loginSchema, validateBody } from "../lib/validation.js";
import { DEMO_USERS, issueToken, sanitizeUser } from "../middleware/auth.js";

const router = Router();

router.post(
  "/login",
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const matched = DEMO_USERS.find((u) => u.email === email && u.password === password);
    if (!matched) {
      throw new AppError(401, "Email atau kata sandi tidak sesuai.");
    }
    const user = sanitizeUser(matched);
    const token = issueToken(user);
    res.json({
      message: `Berhasil masuk sebagai ${user.name}.`,
      token,
      user,
    });
  })
);

router.post(
  "/demo-switch",
  validateBody(demoSwitchSchema),
  asyncHandler(async (req, res) => {
    const { role } = req.body;
    const matched = DEMO_USERS.find((u) => u.role === role);
    if (!matched) {
      throw new AppError(404, "Akun demo tidak ditemukan.");
    }
    const user = sanitizeUser(matched);
    const token = issueToken(user);
    res.json({
      message: `Mode aktif dialihkan ke ${user.name}.`,
      token,
      user,
    });
  })
);

router.get(
  "/me",
  asyncHandler(async (req, res) => {
    res.json({ user: req.user || null });
  })
);

export default router;
