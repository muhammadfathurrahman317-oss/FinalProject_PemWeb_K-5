import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../api/client.js";
import { AlertStrip } from "../components/AlertStrip.jsx";
import { ConfirmDialog } from "../components/ConfirmDialog.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LifecycleStepper } from "../components/LifecycleStepper.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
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

export function PeminjamanDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin, switching, switchDemoRole } = useAuth();

  const [data, setData] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [confirmState, setConfirmState] = useState({ open: false, type: null });
  const [returnOpen, setReturnOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(`/peminjaman/${id}`);
      setData(res.data);
      setMeta(res.meta || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function runTransition(endpoint, body = {}) {
    setActionLoading(true);
    setError("");
    setBanner(null);
    try {
      const res = await apiFetch(`/peminjaman/${id}/${endpoint}`, {
        method: "POST",
        body: {
          aktor: user?.name || "Petugas BMA",
          ...body,
        },
      });
      setBanner({
        type: "safe",
        title: `Transisi ke ${res.data?.status} berhasil`,
        text: res.message || "Perubahan status dan log aktivitas tersimpan secara atomik.",
      });
      setConfirmState({ open: false, type: null });
      await loadDetail();
    } catch (err) {
      setError(err.message);
      setConfirmState({ open: false, type: null });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleConfirm({ catatanAdmin, aktor } = {}) {
    if (confirmState.type === "delete") {
      setActionLoading(true);
      setError("");
      try {
        await apiFetch(`/peminjaman/${id}`, { method: "DELETE" });
        navigate("/peminjaman");
      } catch (err) {
        setError(err.message);
        setConfirmState({ open: false, type: null });
      } finally {
        setActionLoading(false);
      }
      return;
    }

    if (confirmState.type) {
      await runTransition(confirmState.type, { catatanAdmin, aktor });
    }
  }

  async function handleComplete(payload) {
    setActionLoading(true);
    setError("");
    setBanner(null);
    try {
      const res = await apiFetch(`/peminjaman/${id}/complete`, {
        method: "POST",
        body: {
          aktor: user?.name || "Petugas BMA",
          ...payload,
        },
      });
      setBanner({
        type: "safe",
        title: "Pengembalian tercatat & transaksi selesai",
        text: res.message || "Stok peralatan telah dikembalikan sesuai kondisi fisik.",
      });
      setReturnOpen(false);
      await loadDetail();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return <LoadingState message="Memuat detail transaksi dan rekam jejak log..." />;
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <ErrorAlert message={error || "Data peminjaman tidak ditemukan."} />
        <Link
          to="/peminjaman"
          className="inline-block rounded-lg border border-[#E6E6E2] bg-white px-3.5 py-2 text-xs font-medium text-[#141416]"
        >
          ← Kembali ke Daftar Peminjaman
        </Link>
      </div>
    );
  }

  const detailItems = data.detailPeminjamans || [];
  const logs = data.logAktivitas || [];
  const fasilitasList = data.ruangan?.ruanganFasilitas || [];
  const lowStockItems = meta?.lowStockItems || [];
  const roomConflict = meta?.roomConflict || null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/peminjaman"
              className="text-xs font-medium text-[#52525B] hover:text-[#141416]"
            >
              ← Daftar Peminjaman
            </Link>
            <span className="text-[#D4D4CE]">/</span>
            <span className="font-mono-num text-xs font-semibold text-[#141416]">
              {data.kodeBooking}
            </span>
            <StatusBadge status={data.status} />
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#141416]">
            {data.namaKegiatan}
          </h1>
          <p className="mt-1 text-[13px] text-[#52525B]">
            {data.organisasiPemohon} • PJ: {data.penanggungJawab} ({data.kontak})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {meta?.canEdit && (
            <Link
              to={`/peminjaman/${data.id}/edit`}
              className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-xs font-medium text-[#141416] hover:bg-[#F7F7F5]"
            >
              Edit Pengajuan
            </Link>
          )}
          {meta?.canDelete && (
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => setConfirmState({ open: true, type: "delete" })}
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
            >
              Hapus Draft
            </button>
          )}

          {isAdmin && data.status === "DIAJUKAN" && (
            <>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setConfirmState({ open: true, type: "reject" })}
                className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
              >
                Tolak
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setConfirmState({ open: true, type: "approve" })}
                className="rounded-lg bg-[#141416] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
              >
                Setujui &amp; Potong Stok
              </button>
            </>
          )}

          {isAdmin && data.status === "DISETUJUI" && (
            <>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setConfirmState({ open: true, type: "cancel" })}
                className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-xs font-medium text-[#52525B] hover:bg-[#F7F7F5]"
              >
                Batalkan &amp; Pulihkan Stok
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => runTransition("start")}
                className="rounded-lg bg-[#141416] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
              >
                Mulai Kegiatan
              </button>
            </>
          )}

          {isAdmin && data.status === "BERLANGSUNG" && (
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => setReturnOpen(true)}
              className="rounded-lg bg-[#141416] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
            >
              Catat Pengembalian &amp; Selesai
            </button>
          )}
        </div>
      </div>

      {banner && (
        <AlertStrip type={banner.type} title={banner.title}>
          {banner.text}
        </AlertStrip>
      )}
      {error && <ErrorAlert message={error} onDismiss={() => setError("")} />}

      {/* Lifecycle Stepper */}
      <LifecycleStepper peminjaman={data} />

      {/* Alerts: conflicts / low stock / admin note */}
      {roomConflict && (
        <AlertStrip type="conflict" title="Bentrok Jadwal Ruangan Terdeteksi (409 Conflict)">
          Bertabrakan dengan transaksi{" "}
          <Link
            to={`/peminjaman/${roomConflict.id}`}
            className="font-mono-num font-semibold underline"
          >
            {roomConflict.kodeBooking}
          </Link>{" "}
          ({roomConflict.namaKegiatan}) pada {formatDateTime(roomConflict.waktuMulai)} –{" "}
          {formatTimeOnly(roomConflict.waktuSelesai)}.
        </AlertStrip>
      )}

      {lowStockItems.length > 0 && (
        <AlertStrip type="warning" title="Stok Peralatan Tidak Mencukupi (400 Rollback)">
          {lowStockItems
            .map((item) => `${item.nama}: diminta ${item.diminta}, tersedia ${item.tersedia}`)
            .join("; ")}
        </AlertStrip>
      )}

      {data.catatanAdmin && (
        <div className="rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] px-4 py-3 text-xs text-[#52525B]">
          <span className="font-semibold text-[#141416]">Catatan Admin BMA:</span>{" "}
          {data.catatanAdmin}
        </div>
      )}

      {/* Two-column detail */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
              Informasi Jadwal &amp; Pemohon
            </h2>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2 border-b border-[#F0F0EC] pb-2">
                <dt className="text-[#71717A]">Tipe Peminjaman</dt>
                <dd className="font-medium text-[#141416]">
                  {TIPE_PEMINJAMAN_LABEL[getTipePeminjaman(data)]}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#F0F0EC] pb-2">
                <dt className="text-[#71717A]">Waktu Mulai</dt>
                <dd className="font-mono-num font-medium text-[#141416]">
                  {formatDateTime(data.waktuMulai)}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#F0F0EC] pb-2">
                <dt className="text-[#71717A]">Waktu Selesai</dt>
                <dd className="font-mono-num font-medium text-[#141416]">
                  {formatDateTime(data.waktuSelesai)}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#F0F0EC] pb-2">
                <dt className="text-[#71717A]">Estimasi Peserta</dt>
                <dd className="font-mono-num font-medium text-[#141416]">
                  {data.jumlahPeserta ? `${data.jumlahPeserta} orang` : "-"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#71717A]">Dibuat Pada</dt>
                <dd className="font-mono-num text-[#52525B]">{formatDateTime(data.createdAt)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
              Lapisan 1 — Detail Ruangan
            </h2>
            {data.ruangan ? (
              <div className="mt-3 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#141416]">{data.ruangan.nama}</p>
                    <p className="text-xs text-[#52525B]">
                      {TIPE_RUANGAN_LABEL[data.ruangan.tipe] || data.ruangan.tipe} •{" "}
                      {data.ruangan.gedung} {data.ruangan.lantai ? `Lt. ${data.ruangan.lantai}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={data.ruangan.statusOperasional} type="ruangan" />
                </div>

                <div className="rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-2 text-xs text-[#52525B]">
                  Kode:{" "}
                  <span className="font-mono-num font-semibold text-[#141416]">
                    {data.ruangan.kodeRuangan}
                  </span>{" "}
                  • Kapasitas:{" "}
                  <span className="font-mono-num font-semibold text-[#141416]">
                    {data.ruangan.kapasitas}
                  </span>{" "}
                  orang
                </div>

                {fasilitasList.length > 0 && (
                  <div>
                    <p className="text-[11px] font-medium text-[#71717A]">
                      Fasilitas Bawaan Ruangan (M:N):
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {fasilitasList.map((rf) => (
                        <span
                          key={rf.fasilitasId}
                          className="rounded-md border border-[#E6E6E2] bg-[#F7F7F5] px-2 py-0.5 text-[11px] text-[#141416]"
                        >
                          {rf.fasilitas?.nama}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#71717A]">
                Peminjaman ini tidak menyertakan ruangan.
              </p>
            )}
          </section>

          <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
              Dokumen Permohonan (PDF)
            </h2>
            {data.dokumenPath ? (
              <div className="mt-3 rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num rounded bg-[#141416] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        PDF
                      </span>
                      <p className="truncate text-xs font-semibold text-[#141416]">
                        {data.dokumenNama || "surat-permohonan.pdf"}
                      </p>
                    </div>
                    {data.dokumenUkuran && (
                      <p className="font-mono-num mt-1 text-[11px] text-[#71717A]">
                        Ukuran: {formatFileSize(data.dokumenUkuran)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <a
                    href={`/api/peminjaman/${data.id}/dokumen`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md bg-[#141416] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#27272A]"
                  >
                    Buka PDF ↗
                  </a>
                  <a
                    href={`/api/peminjaman/${data.id}/dokumen?download=1`}
                    className="rounded-md border border-[#E6E6E2] bg-white px-3 py-1.5 text-[11px] font-medium text-[#141416] hover:bg-[#EFEFED]"
                  >
                    Unduh PDF
                  </a>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#71717A]">
                Tidak ada dokumen PDF yang dilampirkan pada pengajuan ini.
              </p>
            )}
          </section>
        </div>

        {/* Right: equipment & audit log */}
        <div className="space-y-4 lg:col-span-7">
          <section className="overflow-hidden rounded-xl border border-[#E6E6E2] bg-white">
            <div className="border-b border-[#E6E6E2] bg-[#F7F7F5] px-5 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                Lapisan 2 — Rincian Peralatan ({detailItems.length} item)
              </h2>
            </div>

            {detailItems.length === 0 ? (
              <p className="px-5 py-6 text-xs text-[#71717A]">
                Tidak ada peralatan tambahan yang dipinjam.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6E6E2] text-[11px] uppercase tracking-wider text-[#71717A]">
                    <tr>
                      <th className="px-4 py-2.5">Kode &amp; Alat</th>
                      <th className="px-4 py-2.5 text-right">Pinjam</th>
                      <th className="px-4 py-2.5 text-right">Kembali Baik</th>
                      <th className="px-4 py-2.5 text-right">Rusak</th>
                      <th className="px-4 py-2.5">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E6E2]">
                    {detailItems.map((d) => (
                      <tr key={d.id}>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#141416]">{d.peralatan?.nama}</div>
                          <div className="font-mono-num text-[11px] text-[#71717A]">
                            {d.peralatan?.kodeAlat} • {d.peralatan?.kategori?.nama || "-"}
                          </div>
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right font-semibold text-[#141416]">
                          {d.jumlahPinjam} {d.peralatan?.satuan}
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right text-[#15803D]">
                          {d.jumlahKembaliBaik}
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right text-[#B91C1C]">
                          {d.jumlahKembaliRusak}
                        </td>
                        <td className="px-4 py-3 text-[#52525B]">
                          {d.catatanKondisi || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
              Rekam Jejak Log Aktivitas ({logs.length})
            </h2>
            {logs.length === 0 ? (
              <p className="mt-3 text-xs text-[#71717A]">Belum ada catatan aktivitas.</p>
            ) : (
              <ol className="mt-4 space-y-3 border-l border-[#E6E6E2] pl-4">
                {logs.map((log) => (
                  <li key={log.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#141416]" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num rounded bg-[#F7F7F5] px-2 py-0.5 text-[11px] font-semibold text-[#141416]">
                          {log.aksi}
                        </span>
                        {log.statusSebelum && (
                          <span className="font-mono-num text-[11px] text-[#71717A]">
                            {log.statusSebelum} → {log.statusSesudah}
                          </span>
                        )}
                      </div>
                      <span className="font-mono-num text-[11px] text-[#71717A]">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#141416]">{log.keterangan}</p>
                    <p className="mt-0.5 text-[11px] text-[#71717A]">Aktor: {log.aktor}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmState.open}
        title={
          confirmState.type === "delete"
            ? `Hapus Draft ${data.kodeBooking}?`
            : confirmState.type === "approve"
            ? `Setujui ${data.kodeBooking}?`
            : confirmState.type === "reject"
            ? `Tolak ${data.kodeBooking}?`
            : `Batalkan ${data.kodeBooking}?`
        }
        description={
          confirmState.type === "delete"
            ? "Pengajuan berstatus DIAJUKAN akan dihapus permanen beserta detail peralatan dan lognya."
            : confirmState.type === "approve"
            ? "Ruangan dikunci untuk memeriksa bentrok jadwal, lalu stok peralatan dipotong dalam transaksi atomik."
            : confirmState.type === "reject"
            ? "Masukkan alasan penolakan yang jelas untuk pemohon."
            : "Jika sudah DISETUJUI, stok peralatan akan otomatis dikembalikan."
        }
        confirmLabel={
          confirmState.type === "delete"
            ? "Ya, Hapus Draft"
            : confirmState.type === "approve"
            ? "Setujui Peminjaman"
            : confirmState.type === "reject"
            ? "Tolak Pengajuan"
            : "Batalkan Peminjaman"
        }
        confirmVariant={
          confirmState.type === "delete" || confirmState.type === "reject"
            ? "danger"
            : "primary"
        }
        showNote={confirmState.type !== "delete"}
        requireNote={confirmState.type === "reject" || confirmState.type === "cancel"}
        noteLabel="Catatan Petugas BMA"
        notePlaceholder="Tuliskan catatan keputusan..."
        loading={actionLoading}
        onClose={() => setConfirmState({ open: false, type: null })}
        onConfirm={handleConfirm}
      />

      <ReturnModal
        open={returnOpen}
        peminjaman={data}
        loading={actionLoading}
        onClose={() => setReturnOpen(false)}
        onConfirm={handleComplete}
      />
    </div>
  );
}
