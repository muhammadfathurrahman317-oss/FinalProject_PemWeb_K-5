import { STATUS_LABEL } from "../utils/format.js";

const PEMINJAMAN_STYLES = {
  DIAJUKAN: {
    pill: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
    dot: "bg-[#B45309]",
    label: "Pending",
  },
  DISETUJUI: {
    pill: "border-[#E6E6E2] bg-[#F7F7F5] text-[#141416]",
    dot: "bg-[#15803D]",
    label: "Disetujui",
  },
  BERLANGSUNG: {
    pill: "border-[#141416] bg-[#141416] text-white",
    dot: "bg-white",
    label: "Berlangsung",
  },
  SELESAI: {
    pill: "border-[#E6E6E2] bg-[#F7F7F5] text-[#52525B]",
    dot: "bg-[#71717A]",
    label: "Selesai",
  },
  DITOLAK: {
    pill: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
    dot: "bg-[#B91C1C]",
    label: "Ditolak",
  },
  DIBATALKAN: {
    pill: "border-[#E6E6E2] bg-[#F7F7F5] text-[#71717A]",
    dot: "bg-[#A1A1AA]",
    label: "Dibatalkan",
  },
};

const RUANGAN_STYLES = {
  TERSEDIA: {
    pill: "border-[#E6E6E2] bg-white text-[#141416]",
    dot: "bg-[#15803D]",
    label: "Tersedia",
  },
  PERAWATAN: {
    pill: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
    dot: "bg-[#B91C1C]",
    label: "Perawatan",
  },
};

export function StatusBadge({ status, type = "peminjaman" }) {
  const cfg =
    type === "ruangan"
      ? RUANGAN_STYLES[status] || {
          pill: "border-[#E6E6E2] bg-[#F7F7F5] text-[#52525B]",
          dot: "bg-[#71717A]",
          label: status,
        }
      : PEMINJAMAN_STYLES[status] || {
          pill: "border-[#E6E6E2] bg-[#F7F7F5] text-[#52525B]",
          dot: "bg-[#71717A]",
          label: STATUS_LABEL[status] || status,
        };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cfg.pill}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${cfg.dot}`} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
