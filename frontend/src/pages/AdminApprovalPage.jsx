import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, buildQueryString } from "../api/client.js";
import { ConfirmDialog } from "../components/ConfirmDialog.jsx";
import { EmptyState } from "../components/EmptyState.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { Pagination } from "../components/Pagination.jsx";
import { ReturnModal } from "../components/ReturnModal.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { TIPE_RUANGAN_LABEL, formatDateTime, formatTimeShort } from "../utils/format.js";

const STATUS_TABS = [
  { key: "", label: "Semua Pengajuan", pill: "bg-slate-900 text-white" },
  { key: "DIAJUKAN", label: "Pending (Menunggu)", pill: "bg-amber-500 text-white" },
  { key: "DISETUJUI", label: "Disetujui", pill: "bg-emerald-600 text-white" },
  { key: "BERLANGSUNG", label: "Berlangsung", pill: "bg-indigo-600 text-white" },
  { key: "DITOLAK", label: "Ditolak (Arsip)", pill: "bg-rose-600 text-white" },
  { key: "DIBATALKAN", label: "Dibatalkan", pill: "bg-slate-500 text-white" },
  { key: "SELESAI", label: "Selesai", pill: "bg-teal-600 text-white" },
];

export function AdminApprovalPage() {
  const [options, setOptions] = useState(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [ruanganId, setRuanganId] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [items, setItems] = useState([]);
  const [statusSummary, setStatusSummary] = useState({});
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [activeAction, setActiveAction] = useState(null); // { mode, item }
  const [returnItem, setReturnItem] = useState(null);

  useEffect(() => {
    apiFetch("/options")
      .then((res) => setOptions(res))
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildQueryString({
        includeConflicts: "true",
        status: statusFilter,
        ruanganId,
        search,
        sortBy: statusFilter === "DIAJUKAN" ? "waktuMulai" : "createdAt",
        sortOrder: statusFilter === "DIAJUKAN" ? "asc" : "desc",
        page,
        limit,
      });
      const res = await apiFetch(`/peminjaman${qs}`);
      setItems(res.data || []);
      setStatusSummary(res.statusSummary || {});
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err.message || "Gagal memuat data panel admin.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, ruanganId, search, page, limit]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalAll = Object.values(statusSummary).reduce((acc, v) => acc + Number(v || 0), 0);

  async function handleConfirmDialog(payload) {
    if (!activeAction) return;
    const { mode, item } = activeAction;
    setActionLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await apiFetch(`/peminjaman/${item.id}/${mode}`, {
        method: "POST",
        body: payload,
      });
      if (mode === "approve") {
        setSuccess(
          `${item.kodeBooking} (${item.namaKegiatan}) berhasil DISETUJUI dan otomatis muncul di Kalender Ketersediaan!`
        );
      } else if (mode === "reject") {
        setSuccess(
          `${item.kodeBooking} telah DITOLAK dan disimpan sebagai arsip admin (tidak tampil di kalender).`
        );
      } else {
        setSuccess(res.message || "Status peminjaman berhasil diperbarui.");
      }
      setActiveAction(null);
      await loadData();
    } catch (err) {
      setError(err.message || "Aksi gagal diproses.");
      setActiveAction(null);
      await loadData();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCompleteReturn(payload) {
    if (!returnItem) return;
    setActionLoading(true);
    setError("");
    setSuccess("");
    try {
      await apiFetch(`/peminjaman/${returnItem.id}/complete`, {
        method: "POST",
        body: payload,
      });
      setSuccess(
        `${returnItem.kodeBooking} telah diselesaikan dan stok peralatan diperbarui.`
      );
      setReturnItem(null);
      await loadData();
    } catch (err) {
      setError(err.message || "Gagal menyelesaikan pengembalian.");
      setReturnItem(null);
    } finally {
      setActionLoading(false);
    }
  }

  function getDialogProps() {
    if (!activeAction) return {};
    const { mode, item } = activeAction;
    if (mode === "approve") {
      const warning = item.roomConflict
        ? `PERINGATAN BENTROK: Ruangan "${item.ruangan?.nama}" sudah dipinjam oleh ${item.roomConflict.kodeBooking} (${item.roomConflict.namaKegiatan}) pada jam yang beririsan! Backend akan menolak (409) dan melakukan rollback.`
        : "Setelah disetujui, status berubah menjadi Disetujui, jadwal otomatis tampil di Kalender Utama, dan stok peralatan dialokasikan secara atomik.";
      return {
        title: `Setujui Pengajuan ${item.kodeBooking}?`,
        description: warning,
        confirmLabel: "Setujui (Approve)",
        confirmVariant: "success",
        requireNote: false,
        showNote: true,
        noteLabel: "Catatan Persetujuan (Opsional)",
        notePlaceholder: "Contoh: Disetujui, kunci aula diambil H-1",
      };
    }
    if (mode === "reject") {
      return {
        title: `Tolak Pengajuan ${item.kodeBooking}`,
        description:
          "Data tetap tersimpan di riwayat admin sebagai arsip, tetapi tidak akan muncul di kalender utama sehingga slot tetap kosong.",
        confirmLabel: "Tolak (Reject)",
        confirmVariant: "danger",
        requireNote: true,
        showNote: true,
        noteLabel: "Alasan Penolakan",
        notePlaceholder: "Contoh: Jadwal bentrok dengan kegiatan resmi universitas",
      };
    }
    if (mode === "start") {
      return {
        title: `Mulai Peminjaman ${item.kodeBooking}`,
        description:
          "Tandai kunci ruangan dan/atau peralatan sudah diserahkan kepada pemohon.",
        confirmLabel: "Tandai Berlangsung",
        confirmVariant: "primary",
        requireNote: false,
        showNote: true,
      };
    }
    return {
      title: `Batalkan Peminjaman ${item.kodeBooking}`,
      description:
        "Slot ruangan pada kalender akan langsung kosong kembali dan stok peralatan dikembalikan.",
      confirmLabel: "Batalkan Peminjaman",
      confirmVariant: "danger",
      requireNote: true,
      showNote: true,
      noteLabel: "Alasan Pembatalan",
    };
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
            Panel Admin BMA
          </span>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Manajemen Persetujuan (Approval) Peminjaman
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Tinjau semua pengajuan <strong className="text-amber-700">Pending</strong>,{" "}
            <strong className="text-emerald-700">Disetujui</strong> (otomatis tampil di kalender),
            dan <strong className="text-rose-700">Ditolak</strong> (arsip admin, tidak tampil di
            kalender).
          </p>
        </div>

        <Link
          to="/kalender"
          className="inline-flex items-center justify-center rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
        >
          Lihat Kalender Ketersediaan →
        </Link>
      </div>

      {/* Ringkasan Cepat + Tab Filter Status */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {STATUS_TABS.map((tab) => {
          const count = tab.key === "" ? totalAll : Number(statusSummary[tab.key] || 0);
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key || "ALL"}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`rounded-xl border p-3 text-left transition ${
                active
                  ? "border-blue-700 bg-blue-50/70 ring-2 ring-blue-600/20"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${tab.pill}`}>
                  {count}
                </span>
              </div>
              <p className="mt-2 truncate text-xs font-semibold text-slate-800">{tab.label}</p>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Ruangan */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(searchInput.trim());
            setPage(1);
          }}
          className="flex flex-wrap items-center gap-3"
        >
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari kode booking, nama kegiatan, peminjam, atau ruangan..."
            className="min-w-60 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={ruanganId}
            onChange={(e) => {
              setRuanganId(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Ruangan</option>
            {(options?.ruangans || []).map((r) => (
              <option key={r.id} value={r.id}>
                {r.nama}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Cari
          </button>
          {(search || ruanganId || statusFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setSearch("");
                setRuanganId("");
                setStatusFilter("");
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Reset
            </button>
          )}
        </form>
      </section>

      {/* Feedback Banner */}
      {success && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
        >
          <span>{success}</span>
          <div className="flex items-center gap-3">
            <Link to="/kalender" className="text-xs font-bold text-emerald-800 underline">
              Cek di Kalender →
            </Link>
            <button
              type="button"
              onClick={() => setSuccess("")}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      <ErrorAlert message={error} onDismiss={() => setError("")} />

      {/* Tabel Pengajuan & Persetujuan */}
      {loading ? (
        <LoadingState message="Memuat antrean persetujuan admin..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="Tidak ada pengajuan pada kategori ini"
          description="Coba pilih tab status lain atau reset filter pencarian."
          actionLabel="Tampilkan Semua"
          onAction={() => {
            setStatusFilter("");
            setRuanganId("");
            setSearchInput("");
            setSearch("");
            setPage(1);
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Pengajuan & Peminjam</th>
                  <th className="px-4 py-3">Ruangan / Aset & Jadwal</th>
                  <th className="px-4 py-3">Status & Validasi</th>
                  <th className="px-4 py-3 text-right">Aksi Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const hasConflict = Boolean(item.roomConflict);
                  const hasLowStock = (item.lowStockItems || []).length > 0;
                  const onCalendar = ["DISETUJUI", "BERLANGSUNG"].includes(item.status);

                  return (
                    <tr
                      key={item.id}
                      className={
                        hasConflict
                          ? "bg-rose-50/40 hover:bg-rose-50/70"
                          : item.status === "DIAJUKAN"
                            ? "bg-amber-50/25 hover:bg-amber-50/50"
                            : "hover:bg-slate-50"
                      }
                    >
                      <td className="px-4 py-3.5 align-top">
                        <Link
                          to={`/peminjaman/${item.id}`}
                          className="font-mono text-xs font-bold text-blue-700 hover:underline"
                        >
                          {item.kodeBooking}
                        </Link>
                        <p className="mt-0.5 font-semibold text-slate-900">{item.namaKegiatan}</p>
                        <p className="text-xs text-slate-600">
                          {item.penanggungJawab} · {item.organisasiPemohon}
                        </p>
                        <p className="text-[11px] text-slate-400">Kontak: {item.kontak}</p>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="font-medium text-slate-900">
                          {item.ruangan
                            ? `${item.ruangan.nama} (${TIPE_RUANGAN_LABEL[item.ruangan.tipe] || item.ruangan.tipe})`
                            : "Peralatan Saja (Outdoor)"}
                        </p>
                        <p className="text-xs font-medium text-slate-700">
                          {formatDateTime(item.waktuMulai)} – {formatTimeShort(item.waktuSelesai)}
                        </p>
                        <p className="text-xs text-slate-500">
                          Peserta: {item.jumlahPeserta} org
                          {item.detailPeminjamans?.length > 0
                            ? ` · ${item.detailPeminjamans.length} jenis peralatan`
                            : ""}
                        </p>
                        {item.detailPeminjamans?.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {item.detailPeminjamans.map((d) => (
                              <span
                                key={d.id}
                                className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700"
                              >
                                {d.peralatan?.nama} ({d.jumlahPinjam})
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col items-start gap-1.5">
                          <StatusBadge status={item.status} />

                          {onCalendar && (
                            <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                              ✓ Tampil di Kalender Utama
                            </span>
                          )}

                          {item.status === "DITOLAK" && (
                            <span className="inline-flex items-center rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800">
                              Arsip Admin · Tidak Tampil di Kalender
                            </span>
                          )}

                          {item.status === "DIAJUKAN" && (
                            <span className="text-[11px] text-amber-800">
                              Belum tampil di kalender
                            </span>
                          )}

                          {hasConflict && (
                            <div className="mt-1 max-w-xs rounded-lg border border-rose-300 bg-rose-100/80 px-2.5 py-1.5 text-[11px] font-semibold text-rose-900">
                              ⚠ Bentrok jadwal dengan {item.roomConflict.kodeBooking} (
                              {item.roomConflict.namaKegiatan})
                            </div>
                          )}

                          {hasLowStock && (
                            <div className="mt-1 max-w-xs rounded-lg border border-amber-300 bg-amber-100/80 px-2.5 py-1.5 text-[11px] font-semibold text-amber-950">
                              ⚠ Stok kurang:{" "}
                              {item.lowStockItems
                                .map((s) => `${s.nama} (${s.diminta}/${s.tersedia})`)
                                .join(", ")}
                            </div>
                          )}

                          {item.catatanAdmin && item.status !== "DIAJUKAN" && (
                            <p className="max-w-xs text-[11px] italic text-slate-500">
                              “{item.catatanAdmin}”
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {item.status === "DIAJUKAN" && (
                            <>
                              <button
                                type="button"
                                onClick={() => setActiveAction({ mode: "approve", item })}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                              >
                                ✓ Setujui
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveAction({ mode: "reject", item })}
                                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-rose-700"
                              >
                                ✕ Tolak
                              </button>
                            </>
                          )}

                          {item.status === "DISETUJUI" && (
                            <>
                              <button
                                type="button"
                                onClick={() => setActiveAction({ mode: "start", item })}
                                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                              >
                                Mulai
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveAction({ mode: "cancel", item })}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                Batalkan
                              </button>
                            </>
                          )}

                          {item.status === "BERLANGSUNG" && (
                            <button
                              type="button"
                              onClick={() => setReturnItem(item)}
                              className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                            >
                              ✓ Selesai / Kembali
                            </button>
                          )}

                          <Link
                            to={`/peminjaman/${item.id}`}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Detail
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            pagination={pagination}
            onPageChange={(p) => setPage(p)}
            onLimitChange={(l) => {
              setLimit(l);
              setPage(1);
            }}
          />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(activeAction)}
        {...getDialogProps()}
        loading={actionLoading}
        onClose={() => setActiveAction(null)}
        onConfirm={handleConfirmDialog}
      />

      <ReturnModal
        open={Boolean(returnItem)}
        peminjaman={returnItem}
        loading={actionLoading}
        onClose={() => setReturnItem(null)}
        onConfirm={handleCompleteReturn}
      />
    </div>
  );
}
