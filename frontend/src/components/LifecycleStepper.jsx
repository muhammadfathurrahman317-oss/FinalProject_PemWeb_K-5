import { formatDateTime } from "../utils/format.js";

const MAIN_STEPS = [
  { key: "DIAJUKAN", label: "Diajukan", hint: "Menunggu verifikasi BMA" },
  { key: "DISETUJUI", label: "Disetujui", hint: "Jadwal & stok terkunci" },
  { key: "BERLANGSUNG", label: "Berlangsung", hint: "Kunci & sarpras aktif" },
  { key: "SELESAI", label: "Selesai", hint: "Pengembalian tercatat" },
];

export function LifecycleStepper({ peminjaman }) {
  if (!peminjaman) return null;
  const { status, createdAt, disetujuiPada, diambilPada, dikembalikanPada } = peminjaman;
  const isRejected = status === "DITOLAK";
  const isCancelled = status === "DIBATALKAN";

  const stepIndex =
    status === "DIAJUKAN"
      ? 0
      : status === "DISETUJUI"
        ? 1
        : status === "BERLANGSUNG"
          ? 2
          : status === "SELESAI"
            ? 3
            : isRejected
              ? 0
              : 1;

  const timestamps = [createdAt, disetujuiPada, diambilPada, dikembalikanPada];

  return (
    <div className="rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-1">
      <div className="rounded-lg border border-[#E6E6E2] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono-num text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            ALUR STATUS TRANSAKSIONAL (6 STATUS · 2 PERCABANGAN)
          </p>
          {(isRejected || isCancelled) && (
            <span
              className={`font-mono-num rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                isRejected
                  ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                  : "border-[#E6E6E2] bg-[#F7F7F5] text-[#52525B]"
              }`}
            >
              Cabang Final: {status}
            </span>
          )}
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-4">
          {MAIN_STEPS.map((st, idx) => {
            const isCurrent = status === st.key;
            const isPassed =
              !isRejected && !isCancelled ? idx < stepIndex : idx < stepIndex;
            const isBranchBlocked = (isRejected && idx > 0) || (isCancelled && idx > 1);

            return (
              <div
                key={st.key}
                className={`rounded-lg border px-3 py-2.5 transition-colors ${
                  isCurrent
                    ? "border-[#141416] bg-[#141416] text-white"
                    : isPassed
                      ? "border-[#E6E6E2] bg-[#F7F7F5] text-[#141416]"
                      : isBranchBlocked
                        ? "border-dashed border-[#E6E6E2] bg-white text-[#A1A1AA] opacity-65"
                        : "border-[#E6E6E2] bg-white text-[#71717A]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[10px] font-semibold opacity-75">
                    0{idx + 1}
                  </span>
                  {isPassed && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" title="Terlewati" />
                  )}
                  {isCurrent && (
                    <span className="font-mono-num text-[10px] font-semibold uppercase">
                      Aktif
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs font-semibold">{st.label}</p>
                <p
                  className={`mt-0.5 text-[11px] ${
                    isCurrent ? "text-[#D4D4CE]" : "text-[#71717A]"
                  }`}
                >
                  {timestamps[idx] ? formatDateTime(timestamps[idx]) : st.hint}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
