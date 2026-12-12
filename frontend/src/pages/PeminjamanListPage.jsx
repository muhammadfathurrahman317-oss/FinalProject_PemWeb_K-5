import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiFetch, buildQueryString } from "../api/client.js";
import { EmptyState } from "../components/EmptyState.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { Pagination } from "../components/Pagination.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { formatDateTime, formatTimeOnly } from "../utils/format.js";

const SORT_OPTIONS = [
  { value: "createdAt", label: "Tanggal Pengajuan" },
  { value: "waktuMulai", label: "Waktu Mulai Kegiatan" },
  { value: "namaKegiatan", label: "Nama Kegiatan" },
  { value: "status", label: "Status Peminjaman" },
];

export function PeminjamanListPage() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get("search") || "";
  const status = searchParams.get("status") || "";
  const ruanganId = searchParams.get("ruanganId") || "";
  const tipePeminjaman = searchParams.get("tipePeminjaman") || "";
  const tanggalDari = searchParams.get("tanggalDari") || "";
  const tanggalSampai = searchParams.get("tanggalSampai") || "";
  const sortBy = searchParams.get("sortBy") || "createdAt";
  const sortOrder = searchParams.get("sortOrder") || "desc";
  const page = Number(searchParams.get("page")) || 1;
  const limit = Number(searchParams.get("limit")) || 10;

  const [options, setOptions] = useState(null);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/options")
      .then((res) => setOptions(res))
      .catch(() => {});
  }, []);

  const updateParam = useCallback(
    (patch, resetPage = true) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(patch).forEach(([k, v]) => {
        if (v === undefined || v === null || String(v).trim() === "") {
          next.delete(k);
        } else {
          next.set(k, String(v));
        }
      });
      if (resetPage) {
        next.set("page", "1");
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildQueryString({
        search,
        status,
        ruanganId,
        tipePeminjaman,
        tanggalDari,
        tanggalSampai,
        sortBy,
        sortOrder,
        page,
        limit,
      });
      const res = await apiFetch(`/peminjaman${qs}`);
      setRows(res.data || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, status, ruanganId, tipePeminjaman, tanggalDari, tanggalSampai, sortBy, sortOrder, page, limit]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  function resetAll() {
    setSearchParams({}, { replace: true });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">
            Daftar Peminjaman Aset
          </h1>
          <p className="mt-1 text-[13px] text-[#52525B]">
            Riwayat dan pengajuan aktif peminjaman ruangan serta peralatan Biro Manajemen Aset.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Link
              to="/admin"
              className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-xs font-medium text-[#141416] hover:bg-[#F7F7F5]"
            >
              Panel Persetujuan
            </Link>
          )}
          <Link
            to="/peminjaman/baru"
            className="rounded-lg bg-[#141416] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
          >
            + Ajukan Peminjaman
          </Link>
        </div>
      </div>

      {/* Filter & sort bar */}
      <div className="rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="search"
            value={search}
            onChange={(e) => updateParam({ search: e.target.value })}
            placeholder="Cari kode, kegiatan, PJ..."
            className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416] lg:col-span-2"
          />

          <select
            aria-label="Filter Status"
            value={status}
            onChange={(e) => updateParam({ status: e.target.value })}
            className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
          >
            <option value="">Semua Status</option>
            {(options?.statuses || []).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Ruangan"
            value={ruanganId}
            onChange={(e) => updateParam({ ruanganId: e.target.value })}
            className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
          >
            <option value="">Semua Ruangan</option>
            {(options?.ruangans || []).map((r) => (
              <option key={r.id} value={r.id}>
                {r.kodeRuangan} — {r.nama}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Tipe"
            value={tipePeminjaman}
            onChange={(e) => updateParam({ tipePeminjaman: e.target.value })}
            className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
          >
            <option value="">Semua Tipe</option>
            {(options?.tipePeminjamans || []).map((tp) => (
              <option key={tp.value} value={tp.value}>
                {tp.label}
              </option>
            ))}
          </select>

          <div className="flex gap-1.5">
            <select
              aria-label="Urutkan"
              value={sortBy}
              onChange={(e) => updateParam({ sortBy: e.target.value })}
              className="w-full rounded-lg border border-[#E6E6E2] bg-white px-2.5 py-1.5 text-xs text-[#141416]"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => updateParam({ sortOrder: sortOrder === "asc" ? "desc" : "asc" })}
              className="shrink-0 rounded-lg border border-[#E6E6E2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141416] hover:bg-[#F0F0EC]"
              title={sortOrder === "asc" ? "Urut Naik" : "Urut Turun"}
            >
              {sortOrder === "asc" ? "↑" : "↓"}
            </button>
          </div>
        </div>

        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="flex items-center gap-2 lg:col-span-3">
            <label className="shrink-0 text-[11px] font-medium text-[#52525B]">Dari Tanggal</label>
            <input
              type="date"
              aria-label="Dari Tanggal"
              value={tanggalDari}
              onChange={(e) => updateParam({ tanggalDari: e.target.value })}
              className="font-mono-num w-full rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
            />
          </div>
          <div className="flex items-center gap-2 lg:col-span-3">
            <label className="shrink-0 text-[11px] font-medium text-[#52525B]">
              Sampai Tanggal
            </label>
            <input
              type="date"
              aria-label="Sampai Tanggal"
              value={tanggalSampai}
              onChange={(e) => updateParam({ tanggalSampai: e.target.value })}
              className="font-mono-num w-full rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
            />
          </div>
        </div>

        {(search || status || ruanganId || tipePeminjaman || tanggalDari || tanggalSampai) && (
          <div className="mt-2.5 flex items-center justify-between border-t border-[#E6E6E2] pt-2 text-xs text-[#52525B]">
            <span>
              Menampilkan hasil terfilter ({pagination?.total ?? rows.length} total).
            </span>
            <button
              type="button"
              onClick={resetAll}
              className="font-medium text-[#141416] underline-offset-2 hover:underline"
            >
              Reset semua filter
            </button>
          </div>
        )}
      </div>

      {error && <ErrorAlert message={error} onDismiss={() => setError("")} />}

      {loading ? (
        <LoadingState message="Memuat daftar transaksi peminjaman..." />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Tidak Ada Data Peminjaman"
          description="Belum ada transaksi yang sesuai dengan filter atau pencarian Anda."
          actionLabel={
            search || status || ruanganId || tipePeminjaman || tanggalDari || tanggalSampai
              ? "Reset Filter"
              : "Ajukan Peminjaman"
          }
          onAction={
            search || status || ruanganId || tipePeminjaman || tanggalDari || tanggalSampai
              ? resetAll
              : () => navigate("/peminjaman/baru")
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E6E6E2] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6E6E2] bg-[#F7F7F5] text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                <tr>
                  <th className="px-4 py-3">Kode &amp; Kegiatan</th>
                  <th className="px-4 py-3">Pemohon</th>
                  <th className="px-4 py-3">Ruangan &amp; Alat</th>
                  <th className="px-4 py-3">Jadwal</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E6E2]">
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => navigate(`/peminjaman/${row.id}`)}
                    className="cursor-pointer transition hover:bg-[#F7F7F5]"
                  >
                    <td className="px-4 py-3">
                      <div className="font-mono-num text-[11px] font-semibold text-[#141416]">
                        {row.kodeBooking}
                      </div>
                      <div className="mt-0.5 font-medium text-[#141416]">
                        {row.namaKegiatan}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#141416]">{row.organisasiPemohon}</div>
                      <div className="text-[11px] text-[#52525B]">{row.penanggungJawab}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#141416]">
                        {row.ruangan ? row.ruangan.nama : "Tanpa Ruangan"}
                      </div>
                      <div className="font-mono-num text-[11px] text-[#71717A]">
                        {(row.detailPeminjamans || []).length} item peralatan
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono-num text-[#141416]">
                        {formatDateTime(row.waktuMulai)}
                      </div>
                      <div className="font-mono-num text-[11px] text-[#71717A]">
                        s.d. {formatTimeOnly(row.waktuSelesai)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td
                      className="px-4 py-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        {row.status === "DIAJUKAN" && (
                          <Link
                            to={`/peminjaman/${row.id}/edit`}
                            className="rounded-md border border-[#E6E6E2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#141416] hover:bg-[#F0F0EC]"
                          >
                            Edit
                          </Link>
                        )}
                        <Link
                          to={`/peminjaman/${row.id}`}
                          className="rounded-md border border-[#E6E6E2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#141416] hover:bg-[#F0F0EC]"
                        >
                          Detail →
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination
        pagination={pagination}
        onPageChange={(nextPage) => updateParam({ page: nextPage }, false)}
        onLimitChange={(nextLimit) => updateParam({ limit: nextLimit, page: 1 }, false)}
      />
    </div>
  );
}
