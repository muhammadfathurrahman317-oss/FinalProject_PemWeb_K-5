import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, buildQueryString } from "../api/client.js";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import {
  STATUS_LABEL,
  TIPE_RUANGAN_LABEL,
  formatDateTime,
  formatTimeOnly,
} from "../utils/format.js";

const STATUS_BAR_COLORS = {
  DIAJUKAN: "bg-amber-500",
  DISETUJUI: "bg-blue-600",
  BERLANGSUNG: "bg-indigo-600",
  SELESAI: "bg-emerald-600",
  DITOLAK: "bg-rose-500",
  DIBATALKAN: "bg-slate-400",
};

export function DashboardPage() {
  const [options, setOptions] = useState(null);
  const [filters, setFilters] = useState({
    status: "",
    ruanganId: "",
    tipePeminjaman: "",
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

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const qs = buildQueryString(filters);
        const res = await apiFetch(`/dashboard${qs}`);
        setData(res);
      } catch (err) {
        setError(err.message || "Gagal memuat data dashboard.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filters]
  );

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  // Auto-refresh setiap 15 detik agar dashboard selalu menampilkan kondisi terbaru
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = setInterval(() => {
      loadDashboard(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadDashboard]);

  const listQueryString = buildQueryString({
    status: filters.status,
    ruanganId: filters.ruanganId,
    tipePeminjaman: filters.tipePeminjaman,
  });

  const maxStatusCount = data
    ? Math.max(1, ...data.ringkasanStatus.map((s) => s.jumlah))
    : 1;
  const maxRuanganCount = data
    ? Math.max(1, ...data.ringkasanRuangan.map((r) => r.totalPeminjaman))
    : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Monitoring Aset & Ruangan
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan real-time seluruh peminjaman ruangan (Aula, Auditorium, Ruang Sidang) dan
            ketersediaan sarpras lintas seluruh halaman data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-slate-300 text-blue-700"
            />
            Auto-refresh (15 dtk)
          </label>
          <button
            type="button"
            onClick={() => loadDashboard(true)}
            disabled={refreshing}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {refreshing ? "Memperbarui..." : "Perbarui Sekarang"}
          </button>
          {data?.generatedAt && (
            <span className="text-xs text-slate-500">
              Update: {formatTimeOnly(data.generatedAt)}
            </span>
          )}
        </div>
      </div>

      {/* Filter Sinkronisasi Dashboard */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-44 flex-1">
            <label className="block text-xs font-semibold text-slate-600">Filter Ruangan</label>
            <select
              value={filters.ruanganId}
              onChange={(e) => setFilters((f) => ({ ...f, ruanganId: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Semua Ruangan & Non-Ruangan</option>
              {(options?.ruangans || []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nama} ({TIPE_RUANGAN_LABEL[r.tipe] || r.tipe})
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-40 flex-1">
            <label className="block text-xs font-semibold text-slate-600">Filter Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Semua Status</option>
              {(options?.statuses || []).map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABEL[st] || st}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-44 flex-1">
            <label className="block text-xs font-semibold text-slate-600">Tipe Peminjaman</label>
            <select
              value={filters.tipePeminjaman}
              onChange={(e) => setFilters((f) => ({ ...f, tipePeminjaman: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Semua Tipe</option>
              {(options?.tipePeminjamans || []).map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            {(filters.status || filters.ruanganId || filters.tipePeminjaman) && (
              <button
                type="button"
                onClick={() => setFilters({ status: "", ruanganId: "", tipePeminjaman: "" })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Reset
              </button>
            )}
            <Link
              to={`/peminjaman${listQueryString}`}
              className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Cocokkan di Daftar →
            </Link>
          </div>
        </div>
      </section>

      <ErrorAlert message={error} onDismiss={() => setError("")} />

      {loading && !data ? (
        <LoadingState message="Memuat ringkasan dashboard BMA..." />
      ) : data ? (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Peminjaman (Sesuai Filter)
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{data.kpi.totalPeminjaman}</p>
              <p className="mt-1 text-xs text-slate-500">
                Dihitung dari seluruh halaman data di database
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 shadow-2xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                Menunggu Verifikasi BMA
              </p>
              <p className="mt-2 text-3xl font-bold text-amber-900">
                {data.kpi.menungguVerifikasi}
              </p>
              <p className="mt-1 text-xs text-amber-700">
                Berstatus DIAJUKAN perlu disetujui/ditolak
              </p>
            </div>

            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5 shadow-2xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800">
                Aktif & Terjadwal
              </p>
              <p className="mt-2 text-3xl font-bold text-indigo-900">
                {data.kpi.sedangBerlangsung + data.kpi.disetujuiMendatang}
              </p>
              <p className="mt-1 text-xs text-indigo-700">
                {data.kpi.sedangBerlangsung} berlangsung · {data.kpi.disetujuiMendatang} disetujui
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-2xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                Kesiapan Ruangan & Sarpras
              </p>
              <p className="mt-2 text-3xl font-bold text-emerald-900">
                {data.kpi.ruanganTersedia}/{data.kpi.totalRuangan}
                <span className="ml-1.5 text-sm font-medium text-emerald-700">ruang</span>
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                Alat tersedia: {data.kpi.totalTersediaAlat} · dipinjam: {data.kpi.totalDipinjamAlat}{" "}
                · rusak: {data.kpi.totalRusakAlat}
              </p>
            </div>
          </div>

          {/* Ringkasan Status & Ringkasan Ruangan */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Rekap Peminjaman per Status
                </h2>
                <span className="text-xs font-medium text-slate-500">
                  Total: {data.kpi.totalPeminjaman}
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {data.ringkasanStatus.map((item) => {
                  const pct = Math.round((item.jumlah / maxStatusCount) * 100);
                  return (
                    <div key={item.status} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <StatusBadge status={item.status} />
                        <span className="font-semibold text-slate-900">{item.jumlah}</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${
                            STATUS_BAR_COLORS[item.status] || "bg-slate-500"
                          }`}
                          style={{ width: `${item.jumlah === 0 ? 0 : Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Komposisi Tipe Peminjaman
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {data.ringkasanTipePeminjaman.map((t) => (
                    <div key={t.tipe} className="rounded-xl bg-slate-50 p-3 text-center">
                      <p className="text-lg font-bold text-slate-900">{t.jumlah}</p>
                      <p className="text-xs text-slate-600">{t.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Frekuensi Pemakaian Ruangan (Aula & Auditorium)
                </h2>
                <Link to="/ruangan" className="text-xs font-semibold text-blue-700 hover:underline">
                  Kelola Ruangan
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {data.ringkasanRuangan.map((r) => {
                  const pct = Math.round((r.totalPeminjaman / maxRuanganCount) * 100);
                  return (
                    <div key={r.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="min-w-0 truncate">
                          <span className="font-medium text-slate-900">{r.nama}</span>
                          <span className="ml-1.5 text-xs text-slate-500">
                            ({TIPE_RUANGAN_LABEL[r.tipe] || r.tipe} · kap. {r.kapasitas})
                          </span>
                        </div>
                        <span className="shrink-0 font-semibold text-slate-900">
                          {r.totalPeminjaman}x
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all"
                          style={{
                            width: `${r.totalPeminjaman === 0 ? 0 : Math.max(4, pct)}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Rekap Kategori Peralatan & Stok Menipis */}
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Rekap Inventaris per Kategori Peralatan
                </h2>
                <Link to="/peralatan" className="text-xs font-semibold text-blue-700 hover:underline">
                  Kelola Peralatan
                </Link>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                    <tr>
                      <th scope="col" className="px-3 py-2.5">Kategori</th>
                      <th scope="col" className="px-3 py-2.5 text-center">Jenis</th>
                      <th scope="col" className="px-3 py-2.5 text-center">Total</th>
                      <th scope="col" className="px-3 py-2.5 text-center">Tersedia</th>
                      <th scope="col" className="px-3 py-2.5 text-center">Dipinjam</th>
                      <th scope="col" className="px-3 py-2.5 text-center">Rusak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.ringkasanKategoriPeralatan.map((k) => (
                      <tr key={k.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-medium text-slate-900">{k.nama}</td>
                        <td className="px-3 py-2.5 text-center text-slate-600">{k.jumlahJenisAlat}</td>
                        <td className="px-3 py-2.5 text-center font-semibold">{k.stokTotal}</td>
                        <td className="px-3 py-2.5 text-center font-semibold text-emerald-700">
                          {k.stokTersedia}
                        </td>
                        <td className="px-3 py-2.5 text-center font-semibold text-blue-700">
                          {k.sedangDipinjam}
                        </td>
                        <td className="px-3 py-2.5 text-center font-semibold text-rose-600">
                          {k.stokRusak}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-2xs">
              <h2 className="text-base font-bold text-slate-900">Peringatan Stok Menipis</h2>
              <p className="mt-0.5 text-xs text-slate-500">Peralatan dengan stok tersedia ≤ 2</p>
              {data.peralatanStokMenipis.length === 0 ? (
                <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                  Seluruh peralatan memiliki stok tersedia yang aman.
                </p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {data.peralatanStokMenipis.map((alat) => (
                    <li
                      key={alat.id}
                      className="flex items-center justify-between rounded-xl border border-rose-100 bg-rose-50/60 px-3 py-2.5"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate text-sm font-semibold text-slate-900">{alat.nama}</p>
                        <p className="text-xs text-slate-500">{alat.kategori?.nama}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          alat.stokTersedia === 0
                            ? "bg-rose-600 text-white"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        Sisa {alat.stokTersedia}/{alat.stokTotal}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Jadwal Aktif & Log Aktivitas Terbaru */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <h2 className="text-base font-bold text-slate-900">
                Jadwal Peminjaman Aktif & Mendatang
              </h2>
              {data.jadwalAktif.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  Tidak ada jadwal aktif/mendatang untuk filter saat ini.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {data.jadwalAktif.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <Link
                          to={`/peminjaman/${item.id}`}
                          className="text-sm font-semibold text-blue-700 hover:underline"
                        >
                          {item.kodeBooking} — {item.namaKegiatan}
                        </Link>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {item.ruangan ? item.ruangan.nama : "Peralatan Saja"} ·{" "}
                          {item._count.detailPeminjamans} jenis alat
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDateTime(item.waktuMulai)} s/d {formatDateTime(item.waktuSelesai)}
                        </p>
                      </div>
                      <StatusBadge status={item.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <h2 className="text-base font-bold text-slate-900">Riwayat Log Transaksi Terbaru</h2>
              <ul className="mt-4 divide-y divide-slate-100">
                {data.aktivitasTerbaru.map((log) => (
                  <li key={log.id} className="py-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/peminjaman/${log.peminjamanId}`}
                        className="font-semibold text-slate-900 hover:text-blue-700"
                      >
                        {log.peminjaman?.kodeBooking} ({log.aksi})
                      </Link>
                      <span className="text-xs text-slate-400">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{log.keterangan}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Oleh: {log.aktor}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
