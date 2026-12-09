import { STATUS_LABEL } from "../utils/format.js";

const PEMINJAMAN_STYLES = {
  DIAJUKAN: "bg-amber-100 text-amber-900 ring-amber-600/30",
  DISETUJUI: "bg-emerald-100 text-emerald-900 ring-emerald-600/30",
  BERLANGSUNG: "bg-indigo-100 text-indigo-900 ring-indigo-600/30",
  SELESAI: "bg-teal-100 text-teal-900 ring-teal-600/30",
  DITOLAK: "bg-rose-100 text-rose-900 ring-rose-600/30",
  DIBATALKAN: "bg-slate-100 text-slate-700 ring-slate-500/30",
};

const RUANGAN_STYLES = {
  TERSEDIA: "bg-emerald-100 text-emerald-900 ring-emerald-600/30",
  PERAWATAN: "bg-rose-100 text-rose-900 ring-rose-600/30",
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
