import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, buildQueryString } from "../api/client.js";
import { AlertStrip } from "../components/AlertStrip.jsx";
import { ConfirmDialog } from "../components/ConfirmDialog.jsx";
import { EmptyState } from "../components/EmptyState.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { Pagination } from "../components/Pagination.jsx";
import { ReturnModal } from "../components/ReturnModal.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import {
  formatDateTime,
  formatFileSize,
  formatTimeOnly,
  getTipePeminjaman,
  TIPE_PEMINJAMAN_LABEL,
  TIPE_RUANGAN_LABEL,
} from "../utils/format.js";

const QUEUE_TABS = [
  { key: "DIAJUKAN", label: "Menunggu Persetujuan" },
  { key: "DISETUJUI", label: "Siap Berlangsung" },
  { key: "BERLANGSUNG", label: "Sedang Berlangsung" },
  { key: "DITOLAK", label: "Ditolak" },
  { key: "DIBATALKAN", label: "Dibatalkan" },
  { key: "", label: "Semua Pengajuan" },
];

const DEMO_SCENARIOS = [
  {
    code: "BMA-2026-0023",
    title: "Aman Disetujui",
    desc: "Ruang tersedia & stok cukup -> 200 OK",
    status: "DIAJUKAN",
  },
  {
    code: "BMA-2026-0021",
    title: "Bentrok Jadwal",
    desc: "Uji guard irisan waktu -> 409 Conflict",
    status: "DIAJUKAN",
  },
  {
    code: "BMA-2026-0022",
    title: "Stok Tidak Cukup",
    desc: "Uji atomik rollback -> 400 Bad Request",
    status: "DIAJUKAN",
  },
];

export function AdminApprovalPage() {
  const { user, isAdmin, switching, switchDemoRole } = useAuth();

  const [statusTab, setStatusTab] = useState("DIAJUKAN");
  const [search, setSearch] = useState("");
  const [ruanganId, setRuanganId] = useState("");
  const [tipePeminjaman, setTipePeminjaman] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [options, setOptions] = useState(null);
  const [items, setItems] = useState([]);
  const [statusSummary, setStatusSummary] = useState({});
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState(null);

  const [actionLoading, setActionLoading] = useState(false);
  const [confirmState, setConfirmState] = useState({ open: false, type: null, item: null });
  const [returnTarget, setReturnTarget] = useState(null);

  useEffect(() => {
    apiFetch("/options")
      .then((res) => setOptions(res))
      .catch(() => {});
  }, []);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildQueryString({
        status: statusTab,
        search,
        ruanganId,
        tipePeminjaman,
        includeConflicts: "true",
        sortBy: "waktuMulai",
        sortOrder: "asc",
        page,
        limit,
      });
      const res = await apiFetch(`/peminjaman${qs}`);
      setItems(res.data || []);
      setStatusSummary(res.statusSummary || {});
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusTab, search, ruanganId, tipePeminjaman, page, limit]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  function applyDemoScenario(sc) {
    setStatusTab(sc.status);
    setSearch(sc.code);
    setRuanganId("");
    setTipePeminjaman("");
    setPage(1);
  }

  function resetFilters() {
    setSearch("");
    setRuanganId("");
    setTipePeminjaman("");
    setPage(1);
  }

  async function executeSimpleTransition(endpoint, item, body = {}) {
    setActionLoading(true);
    setError("");
    setBanner(null);
    try {
      const res = await apiFetch(`/peminjaman/${item.id}/${endpoint}`, {
        method: "POST",
        body: {
          aktor: user?.name || "Petugas BMA",
          ...body,
        },
      });
      setBanner({
        type: "safe",
        title: `${item.kodeBooking} berhasil diperbarui`,
        text: res.message || `Status berubah menjadi ${res.data?.status}.`,
      });
      setConfirmState({ open: false, type: null, item: null });
      await loadQueue();
    } catch (err) {
      setError(err.message);
      setConfirmState({ open: false, type: null, item: null });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleConfirmSubmit({ catatanAdmin, aktor } = {}) {
    const { type, item } = confirmState;
    if (!item || !type) return;
    await executeSimpleTransition(type, item, { catatanAdmin, aktor });
  }

  async function handleCompleteSubmit(payload) {
    if (!returnTarget) return;
    setActionLoading(true);
    setError("");
    setBanner(null);
    try {
      const res = await apiFetch(`/peminjaman/${returnTarget.id}/complete`, {
        method: "POST",
        body: {
          aktor: user?.name || "Petugas BMA",
          ...payload,
        },
      });
      setBanner({
        type: "safe",
        title: `${returnTarget.kodeBooking} selesai & aset direkonsiliasi`,
        text: res.message || "Stok peralatan telah dikembalikan sesuai kondisi fisik.",
      });
      setReturnTarget(null);
      await loadQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  const totalAll = Object.values(statusSummary).reduce((acc, val) => acc + (Number(val) || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">
            Persetujuan &amp; Verifikasi BMA
          </h1>
          <p className="mt-1 text-[13px] text-[#52525B]">
            Panel kerja petugas Biro Manajemen Aset untuk memeriksa irisan jadwal ruangan, stok
            fisik peralatan, dan transisi status transaksi atomik.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/audit-log"
            className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-xs font-medium text-[#141416] hover:bg-[#F7F7F5]"
          >
            Lihat Audit Log →
          </Link>
          <Link
            to="/peminjaman/baru"
            className="rounded-lg bg-[#141416] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
          >
            + Pengajuan Baru
          </Link>
        </div>
      </div>

      {!isAdmin && (
        <AlertStrip type="warning" title="Mode Pemohon (Akses Persetujuan Dikunci)">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              Anda sedang masuk sebagai <strong>{user?.name}</strong> ({user?.role}). Endpoint{" "}
              <code className="font-mono-num">approve / reject / start / complete</code> hanya dapat
              dieksekusi oleh <strong>PETUGAS_BMA</strong> (mengembalikan{" "}
              <code className="font-mono-num">403 Forbidden</code> jika dicoba dari role Pemohon).
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={switching}
                onClick={() => switchDemoRole("PETUGAS_BMA")}
                className="rounded-md bg-[#141416] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#27272A] disabled:opacity-50"
              >
                {switching ? "Mengalihkan..." : "Masuk sebagai Petugas BMA"}
              </button>
              <Link
                to="/masuk"
                className="rounded-md border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs font-medium text-[#141416] hover:bg-[#F7F7F5]"
              >
                Halaman Masuk
              </Link>
            </div>
          </div>
        </AlertStrip>
      )}

      {/* Demo scenario strip */}
      <div className="rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
              Skenario Uji Business Flow (Seed Database)
            </p>
            <p className="text-xs text-[#52525B]">
              Klik skenario untuk memfilter booking uji coba: persetujuan normal, guard bentrok{" "}
              <code className="font-mono-num">409</code>, dan rollback stok{" "}
              <code className="font-mono-num">400</code>.
            </p>
          </div>
          {search && (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-md border border-[#E6E6E2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#141416] hover:bg-[#F0F0EC]"
            >
              Reset Filter
            </button>
          )}
        </div>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
          {DEMO_SCENARIOS.map((sc) => {
            const active = search === sc.code;
            return (
              <button
                key={sc.code}
                type="button"
                onClick={() => applyDemoScenario(sc)}
                className={`rounded-lg border px-3 py-2 text-left transition ${
                  active
                    ? "border-[#141416] bg-[#141416] text-white"
                    : "border-[#E6E6E2] bg-white text-[#141416] hover:border-[#D4D4CE]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] font-semibold">{sc.code}</span>
                  <span
                    className={`text-[10px] font-medium ${
                      active ? "text-[#A1A1AA]" : "text-[#52525B]"
                    }`}
                  >
                    {sc.title}
                  </span>
                </div>
                <p
                  className={`mt-1 text-[11px] ${
                    active ? "text-[#D4D4D8]" : "text-[#71717A]"
                  }`}
                >
                  {sc.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Queue tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E6E6E2] pb-2">
        {QUEUE_TABS.map((tab) => {
          const active = statusTab === tab.key;
          const count = tab.key === "" ? totalAll : statusSummary[tab.key] || 0;
          return (
            <button
              key={tab.key || "ALL"}
              type="button"
              onClick={() => {
                setStatusTab(tab.key);
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-[#141416] text-white"
                  : "border border-[#E6E6E2] bg-white text-[#52525B] hover:bg-[#F7F7F5] hover:text-[#141416]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] ${
                  active ? "bg-white/15 text-white" : "bg-[#F7F7F5] text-[#141416]"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & dropdown filters */}
      <div className="grid gap-2.5 rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-3 sm:grid-cols-3">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Cari kode booking, kegiatan, organisasi..."
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        />
        <select
          aria-label="Filter Ruangan"
          value={ruanganId}
          onChange={(e) => {
            setRuanganId(e.target.value);
            setPage(1);
          }}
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
          aria-label="Filter Tipe Peminjaman"
          value={tipePeminjaman}
          onChange={(e) => {
            setTipePeminjaman(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        >
          <option value="">Semua Tipe Peminjaman</option>
          {(options?.tipePeminjamans || []).map((tp) => (
            <option key={tp.value} value={tp.value}>
              {tp.label}
            </option>
          ))}
        </select>
      </div>

      {banner && (
        <AlertStrip type={banner.type} title={banner.title}>
          {banner.text}
        </AlertStrip>
      )}
      {error && <ErrorAlert message={error} onDismiss={() => setError("")} />}

      {loading ? (
        <LoadingState message="Memuat antrean verifikasi dan analisis bentrok..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="Antrean Kosong"
          description="Tidak ada pengajuan peminjaman pada tab status atau filter pencarian saat ini."
          actionLabel={search || ruanganId || tipePeminjaman ? "Reset Filter" : "Buat Pengajuan"}
          onAction={search || ruanganId || tipePeminjaman ? resetFilters : undefined}
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const hasConflict = Boolean(item.roomConflict);
            const lowStock = item.lowStockItems || [];
            const hasStockIssue = lowStock.length > 0;
            const detailList = item.detailPeminjamans || [];

            return (
              <div
                key={item.id}
                className="rounded-xl border border-[#E6E6E2] bg-white p-5 transition hover:border-[#D4D4CE]"
              >
                {/* Header row */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E6E2] pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-xs font-semibold text-[#141416]">
                        {item.kodeBooking}
                      </span>
                      <StatusBadge status={item.status} />
                      <span className="rounded-md border border-[#E6E6E2] bg-[#F7F7F5] px-2 py-0.5 text-[11px] font-medium text-[#52525B]">
                        {TIPE_PEMINJAMAN_LABEL[getTipePeminjaman(item)]}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-base font-semibold text-[#141416]">
                      {item.namaKegiatan}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#52525B]">
                      {item.organisasiPemohon} • PJ: {item.penanggungJawab} ({item.kontak})
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono-num text-xs font-semibold text-[#141416]">
                      {formatDateTime(item.waktuMulai)}
                    </p>
                    <p className="font-mono-num text-[11px] text-[#52525B]">
                      s.d. {formatTimeOnly(item.waktuSelesai)}
                    </p>
                    <Link
                      to={`/peminjaman/${item.id}`}
                      className="mt-1.5 inline-block text-xs font-medium text-[#141416] underline-offset-2 hover:underline"
                    >
                      Detail Transaksi →
                    </Link>
                  </div>
                </div>

                {/* Two-layer resources */}
                <div className="mt-3.5 grid gap-3 lg:grid-cols-2">
                  <div className="rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                      Lapisan 1 — Ruangan
                    </p>
                    {item.ruangan ? (
                      <div className="mt-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[#141416]">
                            {item.ruangan.nama}
                          </p>
                          <span className="font-mono-num text-[11px] text-[#52525B]">
                            {item.ruangan.kodeRuangan}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#52525B]">
                          {TIPE_RUANGAN_LABEL[item.ruangan.tipe] || item.ruangan.tipe} •{" "}
                          {item.ruangan.gedung} • Peserta:{" "}
                          <span className="font-mono-num font-semibold text-[#141416]">
                            {item.jumlahPeserta || "-"}
                          </span>{" "}
                          / {item.ruangan.kapasitas} org
                        </p>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-xs text-[#71717A]">
                        Tanpa ruangan (Peminjaman Peralatan Saja)
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                      Lapisan 2 — Peralatan ({detailList.length} item)
                    </p>
                    {detailList.length > 0 ? (
                      <ul className="mt-1.5 space-y-1">
                        {detailList.map((d) => {
                          const kurang =
                            item.status === "DIAJUKAN" &&
                            d.peralatan &&
                            d.jumlahPinjam > d.peralatan.stokTersedia;
                          return (
                            <li
                              key={d.id}
                              className="flex items-center justify-between text-xs text-[#141416]"
                            >
                              <span className="truncate pr-2">{d.peralatan?.nama}</span>
                              <span
                                className={`font-mono-num shrink-0 font-semibold ${
                                  kurang ? "text-[#B91C1C]" : "text-[#141416]"
                                }`}
                              >
                                {d.jumlahPinjam} {d.peralatan?.satuan} (stok:{" "}
                                {d.peralatan?.stokTersedia})
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-1.5 text-xs text-[#71717A]">
                        Tanpa peralatan (Peminjaman Ruangan Saja)
                      </p>
                    )}
                  </div>
                </div>

                {item.dokumenPath && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono-num shrink-0 rounded bg-[#141416] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        PDF
                      </span>
                      <span className="truncate text-xs font-medium text-[#141416]">
                        {item.dokumenNama || "surat-permohonan.pdf"}
                      </span>
                      {item.dokumenUkuran && (
                        <span className="font-mono-num shrink-0 text-[11px] text-[#71717A]">
                          ({formatFileSize(item.dokumenUkuran)})
                        </span>
                      )}
                    </div>
                    <a
                      href={`/api/peminjaman/${item.id}/dokumen`}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 rounded-md border border-[#E6E6E2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#141416] hover:bg-[#EFEFED]"
                    >
                      Buka PDF ↗
                    </a>
                  </div>
                )}

                {/* Pre-validation / guard strips */}
                <div className="mt-3 space-y-2">
                  {hasConflict && (
                    <AlertStrip type="conflict" title="Deteksi Bentrok Ruangan (409 Conflict)">
                      Ruangan ini sudah terpakai oleh{" "}
                      <span className="font-mono-num font-semibold">
                        {item.roomConflict.kodeBooking}
                      </span>{" "}
                      ({item.roomConflict.namaKegiatan}) pada{" "}
                      {formatDateTime(item.roomConflict.waktuMulai)} –{" "}
                      {formatTimeOnly(item.roomConflict.waktuSelesai)}. Persetujuan akan ditolak
                      otomatis oleh database lock.
                    </AlertStrip>
                  )}

                  {hasStockIssue && (
                    <AlertStrip type="warning" title="Stok Peralatan Tidak Mencukupi (400 Rollback)">
                      {lowStock
                        .map(
                          (ls) =>
                            `${ls.nama}: diminta ${ls.diminta}, tersedia ${ls.tersedia}`
                        )
                        .join("; ")}
                      . Menekan Setujui akan menguji atomic rollback tanpa memotong stok.
                    </AlertStrip>
                  )}

                  {item.status === "DIAJUKAN" && !hasConflict && !hasStockIssue && (
                    <AlertStrip type="safe" title="Pra-Verifikasi Lolos">
                      Tidak ditemukan irisan jadwal ruangan dan seluruh stok peralatan mencukupi
                      untuk alokasi atomik.
                    </AlertStrip>
                  )}

                  {item.catatanAdmin && (
                    <div className="rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-2 text-xs text-[#52525B]">
                      <span className="font-semibold text-[#141416]">Catatan Admin:</span>{" "}
                      {item.catatanAdmin}
                    </div>
                  )}
                </div>

                {/* Action footer */}
                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[#E6E6E2] pt-3">
                  {item.status === "DIAJUKAN" && (
                    <>
                      <button
                        type="button"
                        disabled={!isAdmin || actionLoading}
                        onClick={() => setConfirmState({ open: true, type: "reject", item })}
                        className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Tolak
                      </button>
                      <button
                        type="button"
                        disabled={!isAdmin || actionLoading}
                        onClick={() => setConfirmState({ open: true, type: "approve", item })}
                        className="rounded-lg bg-[#141416] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Setujui &amp; Potong Stok
                      </button>
                    </>
                  )}

                  {item.status === "DISETUJUI" && (
                    <>
                      <button
                        type="button"
                        disabled={!isAdmin || actionLoading}
                        onClick={() => setConfirmState({ open: true, type: "cancel", item })}
                        className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs font-medium text-[#52525B] hover:bg-[#F7F7F5] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Batalkan &amp; Pulihkan Stok
                      </button>
                      <button
                        type="button"
                        disabled={!isAdmin || actionLoading}
                        onClick={() => executeSimpleTransition("start", item)}
                        className="rounded-lg bg-[#141416] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Mulai Kegiatan
                      </button>
                    </>
                  )}

                  {item.status === "BERLANGSUNG" && (
                    <button
                      type="button"
                      disabled={!isAdmin || actionLoading}
                      onClick={() => setReturnTarget(item)}
                      className="rounded-lg bg-[#141416] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Catat Pengembalian &amp; Selesai
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Pagination
        pagination={pagination}
        onPageChange={(nextPage) => setPage(nextPage)}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
      />

      <ConfirmDialog
        open={confirmState.open}
        title={
          confirmState.type === "approve"
            ? `Setujui ${confirmState.item?.kodeBooking}?`
            : confirmState.type === "reject"
            ? `Tolak ${confirmState.item?.kodeBooking}?`
            : `Batalkan ${confirmState.item?.kodeBooking}?`
        }
        description={
          confirmState.type === "approve"
            ? "Sistem akan mengunci baris ruangan (FOR UPDATE), memverifikasi bentrok, dan memotong stok peralatan dalam transaksi atomik."
            : confirmState.type === "reject"
            ? "Berikan alasan penolakan yang jelas untuk pemohon."
            : "Jika status sudah DISETUJUI, pembatalan otomatis mengembalikan stok peralatan ke gudang."
        }
        confirmLabel={
          confirmState.type === "approve"
            ? "Setujui Peminjaman"
            : confirmState.type === "reject"
            ? "Tolak Pengajuan"
            : "Batalkan Peminjaman"
        }
        confirmVariant={confirmState.type === "reject" ? "danger" : "primary"}
        showNote
        requireNote={confirmState.type === "reject" || confirmState.type === "cancel"}
        noteLabel="Catatan Petugas BMA"
        notePlaceholder="Contoh: Jadwal diverifikasi / bentrok agenda rektorat..."
        loading={actionLoading}
        onClose={() => setConfirmState({ open: false, type: null, item: null })}
        onConfirm={handleConfirmSubmit}
      />

      <ReturnModal
        open={Boolean(returnTarget)}
        peminjaman={returnTarget}
        loading={actionLoading}
        onClose={() => setReturnTarget(null)}
        onConfirm={handleCompleteSubmit}
      />
    </div>
  );
}
