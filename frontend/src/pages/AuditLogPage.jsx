import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, buildQueryString } from "../api/client.js";
import { EmptyState } from "../components/EmptyState.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { Pagination } from "../components/Pagination.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { formatDateTime } from "../utils/format.js";

const AKSI_OPTIONS = ["AJUKAN", "UBAH_PENGAJUAN", "SETUJUI", "TOLAK", "MULAI", "BATALKAN", "SELESAI"];

export function AuditLogPage() {
  const [filters, setFilters] = useState({ search: "", aksi: "", statusSesudah: "" });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildQueryString({ ...filters, page, limit });
      const res = await apiFetch(`/audit-log${qs}`);
      setLogs(res.data || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, page, limit]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">
          Audit Log Transaksi Sistem
        </h1>
        <p className="mt-1 text-[13px] text-[#52525B]">
          Rekaman permanen setiap perpindahan status dan alokasi stok yang ditulis di dalam transaksi
          atomik <code className="font-mono-num">prisma.$transaction()</code>.
        </p>
      </div>

      <div className="grid gap-2.5 rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-3 sm:grid-cols-3">
        <input
          type="search"
          value={filters.search}
          onChange={(e) => {
            setFilters((p) => ({ ...p, search: e.target.value }));
            setPage(1);
          }}
          placeholder="Cari kode booking, aktor, atau keterangan..."
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        />
        <select
          aria-label="Filter Aksi"
          value={filters.aksi}
          onChange={(e) => {
            setFilters((p) => ({ ...p, aksi: e.target.value }));
            setPage(1);
          }}
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        >
          <option value="">Semua Aksi</option>
          {AKSI_OPTIONS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter Status Sesudah"
          value={filters.statusSesudah}
          onChange={(e) => {
            setFilters((p) => ({ ...p, statusSesudah: e.target.value }));
            setPage(1);
          }}
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        >
          <option value="">Semua Status Sesudah</option>
          {["DIAJUKAN", "DISETUJUI", "BERLANGSUNG", "SELESAI", "DITOLAK", "DIBATALKAN"].map(
            (st) => (
              <option key={st} value={st}>
                {st}
              </option>
            )
          )}
        </select>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError("")} />

      {loading ? (
        <LoadingState message="Memuat riwayat audit log..." />
      ) : logs.length === 0 ? (
        <EmptyState
          title="Tidak Ada Catatan Log"
          description="Tidak ada log aktivitas yang sesuai dengan filter pencarian."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E6E6E2] bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E6E6E2] text-left text-xs">
              <thead className="bg-[#F7F7F5] font-mono-num text-[10px] uppercase text-[#71717A]">
                <tr>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Booking</th>
                  <th className="px-4 py-3">Aksi &amp; Transisi</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3">Aktor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0EC]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F7F7F5]/70">
                    <td className="font-mono-num whitespace-nowrap px-4 py-3 text-[11px] text-[#71717A]">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/peminjaman/${log.peminjamanId}`}
                        className="font-mono-num font-semibold text-[#141416] underline-offset-2 hover:underline"
                      >
                        {log.peminjaman?.kodeBooking}
                      </Link>
                      <p className="max-w-[200px] truncate text-[11px] text-[#71717A]">
                        {log.peminjaman?.namaKegiatan}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono-num mr-2 rounded border border-[#E6E6E2] bg-[#F7F7F5] px-1.5 py-0.5 text-[10px] font-semibold text-[#141416]">
                        {log.aksi}
                      </span>
                      <StatusBadge status={log.statusSesudah} />
                    </td>
                    <td className="max-w-md px-4 py-3 text-[#52525B]">{log.keterangan}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#141416]">
                      {log.aktor}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            pagination={pagination}
            onPageChange={setPage}
            onLimitChange={(next) => {
              setLimit(next);
              setPage(1);
            }}
          />
        </div>
      )}
    </div>
  );
}
