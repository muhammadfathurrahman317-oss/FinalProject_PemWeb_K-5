import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, buildQueryString } from "../api/client.js";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { RefreshIcon } from "../components/Icons.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { PixelMatrixChart } from "../components/PixelMatrixChart.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { TactileKpiCard } from "../components/TactileKpiCard.jsx";
import { formatDateTime, formatTimeOnly, STATUS_LABEL } from "../utils/format.js";

const AUTO_REFRESH_MS = 15000;

export function DashboardPage() {
  const [options, setOptions] = useState(null);
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    ruanganId: "",
    tipePeminjaman: "",
    tanggalDari: "",
    tanggalSampai: "",
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/options")
      .then((res) => setOptions(res))
      .catch(() => {});
  }, []);

  const fetchDashboard = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const qs = buildQueryString(filters);
        const res = await apiFetch(`/dashboard${qs}`);
        setData(res);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filters]
  );

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(() => {
      fetchDashboard({ silent: true });
    }, AUTO_REFRESH_MS);
    return () => clearInterval(id);
  }, [autoRefresh, fetchDashboard]);

  function updateFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function resetFilters() {
    setFilters({
      search: "",
      status: "",
      ruanganId: "",
      tipePeminjaman: "",
      tanggalDari: "",
      tanggalSampai: "",
    });
  }

  const listQueryString = buildQueryString(filters);
  const kpi = data?.kpi;

  return (
    <div className="space-y-6">
      {/* Greeting & Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">
            Dashboard Monitoring Aset &amp; Peminjaman
          </h1>
          <p className="mt-1 text-[13px] text-[#52525B]">
            Agregasi real-time lintas seluruh halaman pagination dengan sinkronisasi filter ke Daftar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs font-medium text-[#141416]"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                autoRefresh ? "bg-[#15803D]" : "bg-[#A1A1AA]"
              }`}
            />
            <span>Auto-refresh {autoRefresh ? "15d" : "Nonaktif"}</span>
          </button>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => fetchDashboard({ silent: true })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs font-semibold text-[#141416] hover:bg-[#F7F7F5] disabled:opacity-50"
          >
            <RefreshIcon className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Menyegarkan..." : "Segarkan"}</span>
          </button>

          <Link
            to={`/peminjaman${listQueryString}`}
            className="inline-flex items-center rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs font-semibold text-[#141416] hover:bg-[#F7F7F5]"
          >
            Cocokkan di Daftar →
          </Link>
        </div>
      </div>

      {/* Synced Filter Strip */}
      <section className="rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="search"
            value={filters.search}
            onChange={(e) => updateFilter("search", e.target.value)}
            placeholder="Cari kegiatan / kode..."
            className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
          />

          <select
            aria-label="Filter Status"
            value={filters.status}
            onChange={(e) => updateFilter("status", e.target.value)}
            className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
          >
            <option value="">Semua Status</option>
            {(options?.statuses || []).map((st) => (
              <option key={st} value={st}>
                {STATUS_LABEL[st] || st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Ruangan"
            value={filters.ruanganId}
            onChange={(e) => updateFilter("ruanganId", e.target.value)}
            className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
          >
            <option value="">Semua Ruangan</option>
            {(options?.ruangans || []).map((r) => (
              <option key={r.id} value={r.id}>
                {r.nama}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Tipe Peminjaman"
            value={filters.tipePeminjaman}
            onChange={(e) => updateFilter("tipePeminjaman", e.target.value)}
            className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
          >
            <option value="">Semua Tipe</option>
            {(options?.tipePeminjamans || []).map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Dari Tanggal"
            value={filters.tanggalDari}
            onChange={(e) => updateFilter("tanggalDari", e.target.value)}
            className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
          />

          <div className="flex gap-1.5">
            <input
              type="date"
              aria-label="Sampai Tanggal"
              value={filters.tanggalSampai}
              onChange={(e) => updateFilter("tanggalSampai", e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
            />
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg border border-[#E6E6E2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#52525B] hover:text-[#141416]"
            >
              Reset
            </button>
          </div>
        </div>
        {data?.generatedAt && (
          <p className="font-mono-num mt-2 text-[10px] text-[#71717A]">
            Diperbarui {formatTimeOnly(data.generatedAt)} · Total cocok filter:{" "}
            <strong className="text-[#141416]">{kpi?.totalPeminjaman ?? 0}</strong> transaksi
          </p>
        )}
      </section>

      <ErrorAlert message={error} onDismiss={() => setError("")} />

      {loading ? (
        <LoadingState message="Menghitung rekap dashboard..." />
      ) : (
        data && (
          <>
            {/* 4 Tactile KPI Cards (1 Dark Carbon Hero + 3 LightTray) */}
            <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <TactileKpiCard
                variant="dark"
                label="TOTAL PEMINJAMAN"
                value={kpi.totalPeminjaman}
                sublabel="Lintas semua halaman pagination"
                spark={[35, 58, 100, 62, 82]}
              />
              <TactileKpiCard
                label="DISETUJUI"
                value={kpi.disetujuiMendatang}
                sublabel="Jadwal terkunci di kalender"
                delta={`+${kpi.disetujuiMendatang} aktif`}
                deltaTone="positive"
                spark={[30, 50, 88, 60, 74]}
              />
              <TactileKpiCard
                label="PENDING VERIFIKASI"
                value={kpi.menungguVerifikasi}
                sublabel="Menunggu keputusan BMA"
                delta={kpi.menungguVerifikasi > 0 ? "Perlu review" : "Antrean bersih"}
                deltaTone={kpi.menungguVerifikasi > 0 ? "warning" : "positive"}
                spark={[50, 70, 95, 45, 65]}
              />
              <TactileKpiCard
                label="BERLANGSUNG"
                value={kpi.sedangBerlangsung}
                sublabel={`${kpi.ruanganTersedia}/${kpi.totalRuangan} ruangan tersedia`}
                delta={`${kpi.totalTersediaAlat}/${kpi.totalStokAlat} alat siap`}
                deltaTone="neutral"
                spark={[25, 45, 76, 62, 84]}
              />
            </section>

            {/* Spark Pixel Monochrome Dot-Matrix Chart */}
            <PixelMatrixChart
              trenBulanan={data.trenBulanan || []}
              totalPeminjaman={kpi.totalPeminjaman}
            />

            {/* Status & Room Breakdown Row */}
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#141416]">
                    Ringkasan Status Peminjaman
                  </h2>
                  <span className="font-mono-num text-[11px] text-[#71717A]">
                    {kpi.totalPeminjaman} total
                  </span>
                </div>
                <div className="mt-4 space-y-3">
                  {data.ringkasanStatus.map((row) => {
                    const pct =
                      kpi.totalPeminjaman > 0
                        ? Math.round((row.jumlah / kpi.totalPeminjaman) * 100)
                        : 0;
                    return (
                      <div key={row.status} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <StatusBadge status={row.status} />
                          <span className="font-mono-num font-semibold text-[#141416]">
                            {row.jumlah} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F5F5F3]">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full ${
                              row.status === "DITOLAK"
                                ? "bg-[#B91C1C]"
                                : row.status === "DIAJUKAN"
                                  ? "bg-[#B45309]"
                                  : "bg-[#141416]"
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#141416]">
                    Utilisasi Ruangan Utama
                  </h2>
                  <Link
                    to="/ruangan"
                    className="text-xs font-medium text-[#52525B] underline underline-offset-2 hover:text-[#141416]"
                  >
                    Master Ruangan →
                  </Link>
                </div>
                <div className="mt-3 divide-y divide-[#F0F0EC]">
                  {data.ringkasanRuangan.slice(0, 6).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-[11px] text-[#71717A]">
                            {r.kodeRuangan}
                          </span>
                          <span className="truncate font-medium text-[#141416]">{r.nama}</span>
                        </div>
                        <p className="text-[11px] text-[#71717A]">
                          {r.gedung} · Kap. {r.kapasitas}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <StatusBadge status={r.statusOperasional} type="ruangan" />
                        <span className="font-mono-num font-bold text-[#141416]">
                          {r.totalPeminjaman}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Stock Health & Recent Audit Log */}
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#141416]">
                    Kesehatan Stok Sarpras ({kpi.totalStokAlat} Unit)
                  </h2>
                  <Link
                    to="/peralatan"
                    className="text-xs font-medium text-[#52525B] underline underline-offset-2 hover:text-[#141416]"
                  >
                    Kelola Alat →
                  </Link>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div className="rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-3">
                    <p className="text-[11px] text-[#71717A]">Tersedia</p>
                    <p className="font-mono-num mt-0.5 text-lg font-bold text-[#15803D]">
                      {kpi.totalTersediaAlat}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-3">
                    <p className="text-[11px] text-[#71717A]">Dipinjam</p>
                    <p className="font-mono-num mt-0.5 text-lg font-bold text-[#141416]">
                      {kpi.totalDipinjamAlat}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3">
                    <p className="text-[11px] text-[#B91C1C]">Rusak</p>
                    <p className="font-mono-num mt-0.5 text-lg font-bold text-[#B91C1C]">
                      {kpi.totalRusakAlat}
                    </p>
                  </div>
                </div>

                {data.peralatanStokMenipis?.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <p className="font-mono-num text-[10px] font-medium uppercase text-[#71717A]">
                      PERALATAN STOK MENIPIS (&lt;= 2)
                    </p>
                    {data.peralatanStokMenipis.slice(0, 4).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]"
                      >
                        <span className="font-medium">
                          {p.kodeAlat} · {p.nama}
                        </span>
                        <span className="font-mono-num font-bold">
                          {p.stokTersedia}/{p.stokTotal} {p.satuan}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#141416]">
                    Log Aktivitas Terbaru
                  </h2>
                  <Link
                    to="/audit-log"
                    className="text-xs font-medium text-[#52525B] underline underline-offset-2 hover:text-[#141416]"
                  >
                    Semua Log →
                  </Link>
                </div>
                <div className="mt-3 divide-y divide-[#F0F0EC]">
                  {data.aktivitasTerbaru.slice(0, 5).map((log) => (
                    <Link
                      key={log.id}
                      to={`/peminjaman/${log.peminjamanId}`}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs hover:bg-[#F7F7F5]"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#141416]">
                          <span className="font-mono-num text-[11px]">
                            {log.peminjaman?.kodeBooking}
                          </span>{" "}
                          · {log.aksi}
                        </p>
                        <p className="truncate text-[11px] text-[#71717A]">{log.keterangan}</p>
                      </div>
                      <span className="font-mono-num shrink-0 text-[11px] text-[#71717A]">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            </div>
          </>
        )
      )}
    </div>
  );
}
