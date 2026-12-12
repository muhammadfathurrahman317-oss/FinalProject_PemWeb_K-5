import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { ShieldIcon } from "./Icons.jsx";

export function RequireAdminRoute({ children }) {
  const { isAdmin, user, switching, switchDemoRole } = useAuth();

  if (isAdmin) {
    return children;
  }

  return (
    <div className="mx-auto max-w-xl py-8">
      <div className="rounded-2xl border border-[#E6E6E2] bg-[#F7F7F5] p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E6E2] bg-white text-[#141416]">
            <ShieldIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              403 — Akses Terbatas
            </p>
            <h1 className="text-lg font-semibold text-[#141416]">
              Halaman Khusus Petugas BMA
            </h1>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-[#52525B]">
          Akun Anda saat ini masuk sebagai{" "}
          <strong className="text-[#141416]">
            {user?.name || "Pemohon Unit"} ({user?.role || "PEMOHON"})
          </strong>
          . Halaman verifikasi pengajuan dan audit log hanya tersedia untuk{" "}
          <strong className="text-[#141416]">Petugas Biro Manajemen Aset (PETUGAS_BMA)</strong>.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <Link
            to="/dashboard"
            className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-semibold text-white hover:bg-[#27272A]"
          >
            Kembali ke Dashboard
          </Link>
          <button
            type="button"
            disabled={switching}
            onClick={() => switchDemoRole("PETUGAS_BMA")}
            className="rounded-lg border border-[#E6E6E2] bg-white px-4 py-2 text-xs font-semibold text-[#141416] hover:bg-[#EFEFED] disabled:opacity-50"
          >
            {switching ? "Mengalihkan..." : "Masuk sebagai Petugas BMA"}
          </button>
          <Link
            to="/masuk"
            className="px-2 py-2 text-xs font-medium text-[#52525B] underline underline-offset-2 hover:text-[#141416]"
          >
            Halaman Masuk →
          </Link>
        </div>
      </div>
    </div>
  );
}
