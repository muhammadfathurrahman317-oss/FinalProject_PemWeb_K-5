import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { BuildingIcon, ShieldIcon, UserIcon } from "../components/Icons.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";

export function LoginPage() {
  const { user, login, switchDemoRole } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@bma.its.ac.id");
  const [password, setPassword] = useState("bma2026");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const signedIn = await login({ email, password });
      navigate(signedIn.role === "PETUGAS_BMA" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleQuickRole(role) {
    setLoading(true);
    setError("");
    try {
      await switchDemoRole(role);
      navigate(role === "PETUGAS_BMA" ? "/admin" : "/peminjaman/baru");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F5F5F3] px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#141416] text-white">
              <BuildingIcon className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#141416]">SIM-BMA ITS</p>
              <p className="text-[11px] text-[#71717A]">Portal Akses &amp; Peran Pengguna</p>
            </div>
          </Link>
          <Link
            to="/dashboard"
            className="text-xs font-medium text-[#52525B] underline underline-offset-2 hover:text-[#141416]"
          >
            Masuk ke Dashboard →
          </Link>
        </div>

        <ErrorAlert message={error} onDismiss={() => setError("")} />

        {/* 1-Click Demo Role Switcher */}
        <div className="rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-1">
          <div className="rounded-lg border border-[#E6E6E2] bg-white p-5">
            <p className="font-mono-num text-[10px] font-medium uppercase tracking-wider text-[#71717A]">
              AKSES CEPAT DEMO (2 PENGGUNA APLIKASI)
            </p>
            <p className="mt-1 text-xs text-[#52525B]">
              Peran aktif saat ini:{" "}
              <strong className="text-[#141416]">{user?.name}</strong>{" "}
              <span className="font-mono-num text-[11px] text-[#71717A]">({user?.role})</span>
            </p>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleQuickRole("PETUGAS_BMA")}
                className="flex flex-col items-start rounded-lg border border-[#141416] bg-[#141416] p-3 text-left text-white transition-colors hover:bg-[#27272A] disabled:opacity-50"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <ShieldIcon className="h-3.5 w-3.5" />
                  Petugas BMA
                </span>
                <span className="mt-1 text-[11px] text-[#A1A1AA]">
                  Setujui, tolak, serah terima &amp; kelola master aset
                </span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleQuickRole("PEMOHON")}
                className="flex flex-col items-start rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-3 text-left text-[#141416] transition-colors hover:bg-white disabled:opacity-50"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <UserIcon className="h-3.5 w-3.5" />
                  Pemohon Unit
                </span>
                <span className="mt-1 text-[11px] text-[#52525B]">
                  Ajukan ruangan/sarpras &amp; pantau kalender/status
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Standard Email/Password Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-[#E6E6E2] bg-white p-6"
        >
          <div>
            <h1 className="text-base font-semibold text-[#141416]">Masuk dengan Akun BMA</h1>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Demo Admin: <code className="font-mono-num">admin@bma.its.ac.id / bma2026</code> ·
              Pemohon: <code className="font-mono-num">pemohon@its.ac.id / its2026</code>
            </p>
          </div>

          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-[#141416]">
              Email Kampus
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-sm text-[#141416]"
            />
          </div>

          <div>
            <label htmlFor="login-pass" className="block text-xs font-semibold text-[#141416]">
              Kata Sandi
            </label>
            <input
              id="login-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-sm text-[#141416]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#141416] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#27272A] disabled:opacity-50"
          >
            {loading ? "Memverifikasi..." : "Masuk Portal"}
          </button>
        </form>
      </div>
    </div>
  );
}
