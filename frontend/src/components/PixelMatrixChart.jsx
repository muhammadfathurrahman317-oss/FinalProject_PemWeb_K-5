import { useState } from "react";

const ROWS = 8;

export function PixelMatrixChart({ trenBulanan = [], totalPeminjaman = 0 }) {
  const [selectedIdx, setSelectedIdx] = useState(() =>
    trenBulanan.length > 0 ? Math.min(1, trenBulanan.length - 1) : 0
  );
  const [mode, setMode] = useState("bulanan");

  const items = trenBulanan.length > 0
    ? trenBulanan
    : [{ bulanKey: "2026-12", label: "Des 2026", total: totalPeminjaman, aktifDisetujui: 0, pendingSelesai: 0, ditolakBatal: 0 }];

  const safeIdx = Math.min(selectedIdx, items.length - 1);
  const activeItem = items[safeIdx] || items[0];
  const maxVal = Math.max(4, ...items.map((m) => m.total));

  // Bagi setiap bulan menjadi 6 sub-kolom matriks agar tampil bergaya dot-matrix Spark Pixel
  const columns = [];
  items.forEach((m, mIdx) => {
    const subCount = mode === "mingguan" ? 8 : 6;
    const weights = mode === "mingguan"
      ? [0.45, 0.72, 0.95, 1, 0.85, 0.6, 0.78, 0.5]
      : [0.5, 0.8, 1, 0.92, 0.68, 0.52];

    for (let s = 0; s < subCount; s += 1) {
      const ratioTotal = Math.min(1, (m.total / maxVal) * weights[s]);
      const ratioAktif = m.total > 0 ? ratioTotal * (m.aktifDisetujui / m.total) : 0;
      columns.push({
        monthIdx: mIdx,
        monthLabel: m.label,
        totalRows: Math.max(m.total > 0 ? 1 : 0, Math.round(ratioTotal * ROWS)),
        aktifRows: Math.round(ratioAktif * ROWS),
      });
    }
  });

  return (
    <div className="rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-1">
      <div className="rounded-lg border border-[#E6E6E2] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#71717A]">
          <span className="font-mono-num uppercase tracking-wider">TREN PEMINJAMAN BULANAN</span>
          <span className="font-mono-num">
            Klik kolom bulan untuk memeriksa rincian status
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5">
            <p className="font-mono-num text-lg font-bold text-[#141416]">
              Total Transaksi : {totalPeminjaman}
            </p>
            <div className="flex items-center gap-4 text-xs text-[#52525B]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#D4D4CE]" aria-hidden="true" />
                Pending / Selesai
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#141416]" aria-hidden="true" />
                Disetujui / Berlangsung
              </span>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-0.5 text-xs">
            {[
              { id: "mingguan", label: "Detail" },
              { id: "bulanan", label: "Bulanan" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`rounded-md px-3 py-1 font-medium transition-colors ${
                  mode === tab.id
                    ? "border border-[#E6E6E2] bg-white font-semibold text-[#141416]"
                    : "text-[#71717A] hover:text-[#141416]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pixel-Matrix Grid + Floating Active Month Tooltip */}
        <div className="relative mt-5 overflow-x-auto pb-1">
          <div className="flex min-w-[520px] items-end gap-3">
            {/* Y-axis scale */}
            <div className="flex h-[132px] flex-col justify-between pb-6 text-right font-mono-num text-[10px] text-[#71717A]">
              <span>{maxVal}</span>
              <span>{Math.round(maxVal / 2)}</span>
              <span>0</span>
            </div>

            {/* Matrix columns */}
            <div className="flex flex-1 items-end gap-1.5">
              {columns.map((col, idx) => {
                const isActiveMonth = col.monthIdx === safeIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedIdx(col.monthIdx)}
                    aria-label={`${col.monthLabel}: total ${items[col.monthIdx]?.total ?? 0}`}
                    className={`flex flex-1 flex-col items-center gap-[3px] rounded-sm py-0.5 transition-opacity ${
                      isActiveMonth ? "opacity-100" : "opacity-85 hover:opacity-100"
                    }`}
                  >
                    {Array.from({ length: ROWS }).map((_, rIdx) => {
                      const rowFromBottom = ROWS - 1 - rIdx;
                      let tone = "bg-[#F4F4F1]";
                      if (rowFromBottom < col.aktifRows) {
                        tone = "bg-[#141416]";
                      } else if (rowFromBottom < col.totalRows) {
                        tone = isActiveMonth ? "bg-[#A1A1AA]" : "bg-[#D4D4CE]";
                      }
                      return <span key={rIdx} className={`h-2.5 w-full max-w-[13px] rounded-[2px] ${tone}`} />;
                    })}
                  </button>
                );
              })}
            </div>

            {/* Active Month Inspection Card (Spark Pixel tooltip motif) */}
            {activeItem && (
              <div className="w-48 shrink-0 rounded-lg border border-[#E6E6E2] bg-white p-3 shadow-xs">
                <p className="text-xs font-semibold text-[#141416]">{activeItem.label}</p>
                <div className="mt-2 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-[#52525B]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#141416]" />
                      Disetujui / Aktif
                    </span>
                    <span className="font-mono-num font-bold text-[#141416]">
                      {activeItem.aktifDisetujui}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#71717A]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#A1A1AA]" />
                      Pending / Selesai
                    </span>
                    <span className="font-mono-num font-semibold text-[#52525B]">
                      {activeItem.pendingSelesai}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#F0F0EC] pt-1.5 text-[#71717A]">
                    <span>Total Bulan Ini</span>
                    <span className="font-mono-num font-bold text-[#141416]">
                      {activeItem.total}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Month Selector Pills along bottom */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5 pl-6">
            {items.map((m, idx) => (
              <button
                key={m.bulanKey}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`font-mono-num rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  idx === safeIdx
                    ? "bg-[#141416] text-white"
                    : "border border-[#E6E6E2] bg-[#F7F7F5] text-[#52525B] hover:text-[#141416]"
                }`}
              >
                {m.label} ({m.total})
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
