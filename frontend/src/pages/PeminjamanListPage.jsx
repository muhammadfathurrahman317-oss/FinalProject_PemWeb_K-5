import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiFetch, buildQueryString } from "../api/client.js";
import { EmptyState } from "../components/EmptyState.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { Pagination } from "../components/Pagination.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { STATUS_LABEL, TIPE_RUANGAN_LABEL, formatDateTime } from "../utils/format.js";

export function PeminjamanListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [options, setOptions] = useState(null);
  const [searchInput, setSearchInput] = useState(searchParams.get("search") || "");
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const query = {
    search: searchParams.get("search") || "",
    status: searchParams.get("status") || "",
    ruanganId: searchParams.get("ruanganId") || "",
    tipePeminjaman: searchParams.get("tipePeminjaman") || "",
    tanggalDari: searchParams.get("tanggalDari") || "",
    tanggalSampai: searchParams.get("tanggalSampai") || "",
    sortBy: searchParams.get("sortBy") || "createdAt",
    sortOrder: searchParams.get("sortOrder") || "desc",
    page: Number(searchParams.get("page") || 1),
    limit: Number(searchParams.get("limit") || 10),
  };

  useEffect(() => {
    apiFetch("/options")
      .then((res) => setOptions(res))
      .catch(() => {});
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildQueryString(query);
      const res = await apiFetch(`/peminjaman${qs}`);
      setItems(res.data || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err.message || "Gagal memuat daftar peminjaman.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  function updateFilter(patch, resetPage = true) {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === "" || v === null || v === undefined) next.delete(k);
      else next.set(k, String(v));
    });
    if (resetPage) next.set("page", "1");
    setSearchParams(next);
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    updateFilter({ search: searchInput.trim() });
  }

  function handleReset() {
    setSearchInput("");
    setSearchParams({});
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Daftar Peminjaman Ruangan & Sarpras
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola permohonan peminjaman aula, auditorium, ruang sidang, dan peralatan pendukung.
          </p>
        </div>
        <Link
          to="/peminjaman/baru"
          className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-800"
        >
          + Ajukan Peminjaman Baru
        </Link>
      </div>

      {/* Filter, Pencarian, dan Pengurutan */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <form onSubmit={handleSearchSubmit} className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-600">
              Cari Kode, Kegiatan, Pemohon, atau Ruangan
            </label>
            <div className="mt-1 flex gap-1.5">
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Contoh: BMA-2026, Auditorium, BEM..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Cari
              </button>
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600">Status</label>
            <select
              value={query.status}
              onChange={(e) => updateFilter({ status: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
            >
              <option value="">Semua Status</option>
              {(options?.statuses || []).map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABEL[st] || st}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-600">Ruangan</label>
            <select
              value={query.ruanganId}
              onChange={(e) => updateFilter({ ruanganId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
            >
              <option value="">Semua Ruangan</option>
              {(options?.ruangans || []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nama} ({TIPE_RUANGAN_LABEL[r.tipe] || r.tipe})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-600">Tipe Peminjaman</label>
            <select
              value={query.tipePeminjaman}
              onChange={(e) => updateFilter({ tipePeminjaman: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
            >
              <option value="">Semua Tipe</option>
              {(options?.tipePeminjamans || []).map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-600">Jadwal Mulai Dari</label>
            <input
              type="date"
              value={query.tanggalDari}
              onChange={(e) => updateFilter({ tanggalDari: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-600">Sampai Tanggal</label>
            <input
              type="date"
              value={query.tanggalSampai}
              onChange={(e) => updateFilter({ tanggalSampai: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-600">Urutkan</label>
            <div className="mt-1 flex gap-1.5">
              <select
                value={query.sortBy}
                onChange={(e) => updateFilter({ sortBy: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
              >
                <option value="createdAt">Tanggal Pengajuan</option>
                <option value="waktuMulai">Jadwal Acara</option>
                <option value="kodeBooking">Kode Booking</option>
                <option value="jumlahPeserta">Jumlah Peserta</option>
                <option value="status">Status</option>
              </select>
              <select
                value={query.sortOrder}
                onChange={(e) => updateFilter({ sortOrder: e.target.value })}
                className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
              >
                <option value="desc">Terbaru / Z–A</option>
                <option value="asc">Terlama / A–Z</option>
              </select>
            </div>
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="button"
              onClick={handleReset}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Reset Filter
            </button>
          </div>
        </form>
      </section>

      <ErrorAlert message={error} onDismiss={() => setError("")} />

      {loading ? (
        <LoadingState message="Memuat daftar peminjaman..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="Tidak ada data peminjaman ditemukan"
          description="Coba ubah kata kunci pencarian atau reset filter, atau buat pengajuan peminjaman baru."
          actionLabel="Reset Filter"
          onAction={handleReset}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">Kode & Kegiatan</th>
                  <th scope="col" className="px-4 py-3">Ruangan / Peserta</th>
                  <th scope="col" className="px-4 py-3">Peralatan Sarpras</th>
                  <th scope="col" className="px-4 py-3">Jadwal Penggunaan</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3.5 align-top">
                      <Link
                        to={`/peminjaman/${item.id}`}
                        className="font-mono text-xs font-bold text-blue-700 hover:underline"
                      >
                        {item.kodeBooking}
                      </Link>
                      <p className="mt-0.5 font-semibold text-slate-900">{item.namaKegiatan}</p>
                      <p className="text-xs text-slate-500">
                        {item.organisasiPemohon} · PJ: {item.penanggungJawab}
                      </p>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      {item.ruangan ? (
                        <>
                          <p className="font-medium text-slate-900">{item.ruangan.nama}</p>
                          <p className="text-xs text-slate-500">
                            {TIPE_RUANGAN_LABEL[item.ruangan.tipe] || item.ruangan.tipe} ·{" "}
                            {item.jumlahPeserta}/{item.ruangan.kapasitas} org
                          </p>
                        </>
                      ) : (
                        <>
                          <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            Tanpa Ruangan (Outdoor/Alat)
                          </span>
                          <p className="mt-1 text-xs text-slate-500">{item.jumlahPeserta} peserta</p>
                        </>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      {item.detailPeminjamans.length === 0 ? (
                        <span className="text-xs text-slate-400">Ruangan saja</span>
                      ) : (
                        <ul className="space-y-0.5 text-xs text-slate-700">
                          {item.detailPeminjamans.slice(0, 3).map((d) => (
                            <li key={d.id}>
                              • {d.peralatan?.nama}{" "}
                              <strong className="text-slate-900">
                                ({d.jumlahPinjam} {d.peralatan?.satuan})
                              </strong>
                            </li>
                          ))}
                          {item.detailPeminjamans.length > 3 && (
                            <li className="text-slate-400">
                              +{item.detailPeminjamans.length - 3} peralatan lainnya
                            </li>
                          )}
                        </ul>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs text-slate-600">
                      <p className="font-medium text-slate-800">
                        {formatDateTime(item.waktuMulai)}
                      </p>
                      <p className="text-slate-400">s/d {formatDateTime(item.waktuSelesai)}</p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 align-top">
                      <StatusBadge status={item.status} />
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                      <button
                        type="button"
                        onClick={() => navigate(`/peminjaman/${item.id}`)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            pagination={pagination}
            onPageChange={(page) => updateFilter({ page }, false)}
            onLimitChange={(limit) => updateFilter({ limit, page: 1 }, false)}
          />
        </div>
      )}
    </div>
  );
}
