import { STATUS_LABEL } from "../utils/format.js";

const PEMINJAMAN_STYLES = {
  DIAJUKAN: "bg-amber-50 text-amber-800 ring-amber-600/20",
  DISETUJUI: "bg-blue-50 text-blue-800 ring-blue-600/20",
  BERLANGSUNG: "bg-indigo-50 text-indigo-800 ring-indigo-600/20",
  SELESAI: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  DITOLAK: "bg-rose-50 text-rose-800 ring-rose-600/20",
  DIBATALKAN: "bg-slate-100 text-slate-700 ring-slate-500/20",
};

const RUANGAN_STYLES = {
  TERSEDIA: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  PERAWATAN: "bg-rose-50 text-rose-800 ring-rose-600/20",
};

export function StatusBadge({ status, type = "peminjaman" }) {
  const style =
    type === "ruangan"
      ? RUANGAN_STYLES[status] || "bg-slate-100 text-slate-700 ring-slate-500/20"
      : PEMINJAMAN_STYLES[status] || "bg-slate-100 text-slate-700 ring-slate-500/20";

  const label =
    type === "ruangan"
      ? status === "TERSEDIA"
        ? "Tersedia"
        : "Perawatan"
      : STATUS_LABEL[status] || status;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style}`}
    >
      {label}
    </span>
  );
}
