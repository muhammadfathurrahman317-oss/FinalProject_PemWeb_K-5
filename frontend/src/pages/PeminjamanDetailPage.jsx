import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../api/client.js";
import { ConfirmDialog } from "../components/ConfirmDialog.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { ReturnModal } from "../components/ReturnModal.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { STATUS_LABEL, TIPE_RUANGAN_LABEL, formatDateTime } from "../utils/format.js";

const MAIN_FLOW = ["DIAJUKAN", "DISETUJUI", "BERLANGSUNG", "SELESAI"];

export function PeminjamanDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [dialogMode, setDialogMode] = useState(null); // "approve" | "reject" | "cancel" | "start" | "delete" | null
  const [returnOpen, setReturnOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(`/peminjaman/${id}`);
      setData(res.data);
      setMeta(res.meta);
    } catch (err) {
      setError(err.message || "Gagal memuat detail peminjaman.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleConfirmAction(payload) {
    if (!dialogMode) return;
    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      if (dialogMode === "delete") {
        await apiFetch(`/peminjaman/${id}`, { method: "DELETE" });
        navigate("/peminjaman");
        return;
      }

      const res = await apiFetch(`/peminjaman/${id}/${dialogMode}`, {
        method: "POST",
        body: payload,
      });
      setSuccess(res.message || "Status peminjaman berhasil diperbarui.");
      setDialogMode(null);
      await loadDetail();
    } catch (err) {
      setError(err.message || "Tindakan gagal diproses oleh server.");
      setDialogMode(null);
      await loadDetail();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCompleteReturn(payload) {
    setActionLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await apiFetch(`/peminjaman/${id}/complete`, {
        method: "POST",
        body: payload,
      });
      setSuccess(res.message || "Pengembalian berhasil dicatat.");
      setReturnOpen(false);
      await loadDetail();
    } catch (err) {
      setError(err.message || "Gagal mencatat pengembalian.");
      setReturnOpen(false);
    } finally {
      setActionLoading(false);
    }
  }

  if (loading && !data) {
    return <LoadingState message="Memuat detail peminjaman..." />;
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <ErrorAlert message={error || "Data peminjaman tidak ditemukan."} />
        <Link
          to="/peminjaman"
          className="inline-block rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
        >
          ← Kembali ke Daftar
        </Link>
      </div>
    );
  }

  const currentIndex = MAIN_FLOW.indexOf(data.status);
  const isBranchedTerminal = data.status === "DITOLAK" || data.status === "DIBATALKAN";
  const allowed = meta?.allowedTransitions || [];

  const dialogConfig = {
    approve: {
      title: "Setujui Pengajuan Peminjaman?",
      description:
        "Sistem akan memeriksa bentrok jadwal ruangan dan mengurangi stok tersedia seluruh peralatan secara atomik dalam satu transaksi database. Jika jadwal bentrok atau stok kurang, seluruh perubahan dibatalkan (rollback).",
      confirmLabel: "Ya, Setujui & Alokasikan",
      confirmVariant: "success",
      requireNote: false,
      showNote: true,
      noteLabel: "Catatan Persetujuan (Opsional)",
      notePlaceholder: "Contoh: Jadwal Auditorium aman dan perangkat AV disiapkan",
    },
    reject: {
      title: "Tolak Pengajuan Peminjaman",
      description:
        "Pengajuan yang ditolak berstatus final dan tidak dapat disetujui kembali. Stok peralatan tidak berubah.",
      confirmLabel: "Tolak Pengajuan",
      confirmVariant: "danger",
      requireNote: true,
      showNote: true,
      noteLabel: "Alasan Penolakan",
      notePlaceholder: "Contoh: Jadwal bentrok dengan kegiatan resmi universitas",
    },
    start: {
      title: "Mulai Peminjaman / Serah Terima (Check-in)",
      description:
        "Konfirmasi bahwa kunci ruangan dan/atau peralatan telah diserahkan kepada penanggung jawab acara.",
      confirmLabel: "Tandai Berlangsung",
      confirmVariant: "primary",
      requireNote: false,
      showNote: true,
      noteLabel: "Catatan Serah Terima (Opsional)",
      notePlaceholder: "Contoh: Kunci ruangan & peralatan diserahkan pukul 07:30",
    },
    cancel: {
      title: "Batalkan Peminjaman yang Sudah Disetujui",
      description:
        "Transaksi pembatalan akan membebaskan jadwal ruangan dan mengembalikan seluruh stok peralatan yang telah dialokasikan.",
      confirmLabel: "Ya, Batalkan & Kembalikan Stok",
      confirmVariant: "danger",
      requireNote: true,
      showNote: true,
      noteLabel: "Alasan Pembatalan",
      notePlaceholder: "Contoh: Panitia menunda acara ke bulan depan",
    },
    delete: {
      title: "Hapus Pengajuan Peminjaman?",
      description:
        "Pengajuan berstatus DIAJUKAN ini akan dihapus permanen beserta rincian peralatannya.",
      confirmLabel: "Hapus Permanen",
      confirmVariant: "danger",
      requireNote: false,
      showNote: false,
    },
  }[dialogMode];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold text-white">
              {data.kodeBooking}
            </span>
            <StatusBadge status={data.status} />
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {data.namaKegiatan}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {data.organisasiPemohon} · Penanggung Jawab: <strong>{data.penanggungJawab}</strong> (
            {data.kontak})
          </p>
        </div>

        <Link
          to="/peminjaman"
          className="inline-flex items-center self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Kembali ke Daftar
        </Link>
      </div>

      {/* Feedback Alerts */}
      {success && (
        <div
          role="status"
          className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
        >
          <span>{success}</span>
          <button
            type="button"
            onClick={() => setSuccess("")}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Tutup
          </button>
        </div>
      )}

      <ErrorAlert message={error} onDismiss={() => setError("")} />

      {/* Peringatan Konflik Ruangan (Pratinjau untuk Pengajuan DIAJUKAN) */}
      {meta?.roomConflict && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-bold">Peringatan Bentrok Jadwal Ruangan Terdeteksi!</p>
          <p className="mt-1 text-xs">
            Ruangan <strong>{data.ruangan?.nama}</strong> sudah dibooking oleh{" "}
            <Link
              to={`/peminjaman/${meta.roomConflict.id}`}
              className="font-semibold underline"
            >
              {meta.roomConflict.kodeBooking} ({meta.roomConflict.namaKegiatan})
            </Link>{" "}
            pada {formatDateTime(meta.roomConflict.waktuMulai)} s/d{" "}
            {formatDateTime(meta.roomConflict.waktuSelesai)}. Jika Anda mencoba menekan{" "}
            <strong>Setujui</strong>, transaksi backend akan menolaknya (409 Conflict) dan
            melakukan rollback otomatis.
          </p>
        </div>
      )}

      {/* Alur Status */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Progres Status Peminjaman
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MAIN_FLOW.map((step, idx) => {
            const reached = !isBranchedTerminal && currentIndex >= idx;
            const active = data.status === step;
            return (
              <div
                key={step}
                className={`rounded-xl border px-3 py-2.5 text-center text-xs font-semibold ${
                  active
                    ? "border-blue-600 bg-blue-50 text-blue-900"
                    : reached
                      ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                      : "border-slate-200 bg-slate-50 text-slate-400"
                }`}
              >
                {idx + 1}. {STATUS_LABEL[step]}
              </div>
            );
          })}
        </div>
        {isBranchedTerminal && (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
            Status percabangan akhir: <strong>{STATUS_LABEL[data.status]}</strong> —{" "}
            {data.catatanAdmin || "Tidak ada catatan tambahan."}
          </p>
        )}
      </section>

      {/* Panel Aksi Kontekstual Berdasarkan Status */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900">Tindakan yang Diizinkan</h2>
            <p className="text-xs text-slate-500">
              {allowed.length > 0
                ? `Status ${STATUS_LABEL[data.status]} dapat berpindah ke: ${allowed
                    .map((s) => STATUS_LABEL[s])
                    .join(" / ")}.`
                : `Status ${STATUS_LABEL[data.status]} bersifat final (tidak dapat diubah lagi).`}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {data.status === "DIAJUKAN" && (
              <>
                <button
                  type="button"
                  onClick={() => setDialogMode("approve")}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                >
                  ✓ Setujui Peminjaman
                </button>
                <button
                  type="button"
                  onClick={() => setDialogMode("reject")}
                  className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-700"
                >
                  ✕ Tolak Pengajuan
                </button>
                <Link
                  to={`/peminjaman/${data.id}/edit`}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => setDialogMode("delete")}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Hapus
                </button>
              </>
            )}

            {data.status === "DISETUJUI" && (
              <>
                <button
                  type="button"
                  onClick={() => setDialogMode("start")}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-800"
                >
                  Mulai / Serahkan Kunci & Alat
                </button>
                <button
                  type="button"
                  onClick={() => setDialogMode("cancel")}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Batalkan & Kembalikan Stok
                </button>
              </>
            )}

            {data.status === "BERLANGSUNG" && (
              <button
                type="button"
                onClick={() => setReturnOpen(true)}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
              >
                ✓ Catat Pengembalian & Selesaikan
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Grid Detail Ruangan + Jadwal & Peralatan */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">Jadwal & Ruangan</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs font-semibold text-slate-500">Waktu Mulai</dt>
              <dd className="font-medium text-slate-900">{formatDateTime(data.waktuMulai)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500">Waktu Selesai</dt>
              <dd className="font-medium text-slate-900">{formatDateTime(data.waktuSelesai)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500">Jumlah Peserta</dt>
              <dd className="font-medium text-slate-900">{data.jumlahPeserta} orang</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500">Ruangan Dipinjam</dt>
              {data.ruangan ? (
                <dd className="mt-1 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="font-semibold text-slate-900">{data.ruangan.nama}</p>
                  <p className="text-xs text-slate-600">
                    {TIPE_RUANGAN_LABEL[data.ruangan.tipe] || data.ruangan.tipe} ·{" "}
                    {data.ruangan.gedung} ({data.ruangan.lantai || "-"})
                  </p>
                  <p className="text-xs text-slate-500">
                    Kapasitas: {data.ruangan.kapasitas} orang
                  </p>
                  {data.ruangan.ruanganFasilitas?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {data.ruangan.ruanganFasilitas.map((rf) => (
                        <span
                          key={rf.fasilitasId}
                          className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200"
                        >
                          {rf.fasilitas.nama}
                        </span>
                      ))}
                    </div>
                  )}
                </dd>
              ) : (
                <dd className="text-slate-500">Tidak meminjam ruangan (Peralatan saja)</dd>
              )}
            </div>
            {data.catatanAdmin && (
              <div>
                <dt className="text-xs font-semibold text-slate-500">Catatan BMA</dt>
                <dd className="mt-0.5 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                  {data.catatanAdmin}
                </dd>
              </div>
            )}
          </dl>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">
            Rincian Peralatan Sarpras ({data.detailPeminjamans.length} item)
          </h2>

          {data.detailPeminjamans.length === 0 ? (
            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              Pengajuan ini hanya meminjam ruangan tanpa peralatan sarpras tambahan.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Kode & Nama Peralatan</th>
                    <th className="px-3 py-2.5 text-center">Diminta</th>
                    <th className="px-3 py-2.5 text-center">Stok Tersedia Kini</th>
                    {data.status === "SELESAI" && (
                      <>
                        <th className="px-3 py-2.5 text-center">Kembali Baik</th>
                        <th className="px-3 py-2.5 text-center">Rusak</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.detailPeminjamans.map((d) => {
                    const kurang =
                      data.status === "DIAJUKAN" && d.jumlahPinjam > (d.peralatan?.stokTersedia ?? 0);
                    return (
                      <tr key={d.id} className={kurang ? "bg-rose-50/50" : ""}>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-slate-900">{d.peralatan?.nama}</p>
                          <p className="text-xs text-slate-500">
                            {d.peralatan?.kodeAlat} · {d.peralatan?.kategori?.nama}
                          </p>
                          {d.catatanKondisi && (
                            <p className="mt-0.5 text-xs text-slate-500">
                              Catatan: {d.catatanKondisi}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-slate-900">
                          {d.jumlahPinjam} {d.peralatan?.satuan}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              kurang
                                ? "bg-rose-100 text-rose-800"
                                : "bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            {d.peralatan?.stokTersedia} / {d.peralatan?.stokTotal}
                          </span>
                          {kurang && (
                            <p className="mt-1 text-[11px] font-semibold text-rose-700">
                              Stok kurang!
                            </p>
                          )}
                        </td>
                        {data.status === "SELESAI" && (
                          <>
                            <td className="px-3 py-3 text-center font-semibold text-emerald-700">
                              {d.jumlahKembaliBaik}
                            </td>
                            <td className="px-3 py-3 text-center font-semibold text-rose-600">
                              {d.jumlahKembaliRusak}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Timeline Log Aktivitas */}
          <div className="mt-6 border-t border-slate-200 pt-5">
            <h3 className="text-sm font-bold text-slate-900">
              Riwayat Log Transaksi ({data.logAktivitas.length})
            </h3>
            <ol className="mt-3 space-y-3">
              {data.logAktivitas.map((log) => (
                <li
                  key={log.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                        {log.aksi}
                      </span>
                      <span className="font-medium text-slate-600">
                        {log.statusSebelum ? `${log.statusSebelum} → ` : ""}
                        <strong className="text-slate-900">{log.statusSesudah}</strong>
                      </span>
                    </div>
                    <span className="text-slate-400">{formatDateTime(log.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-slate-700">{log.keterangan}</p>
                  <p className="mt-1 text-[11px] text-slate-400">Aktor: {log.aktor}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>

      {/* Modal Konfirmasi & Pengembalian */}
      <ConfirmDialog
        open={Boolean(dialogMode)}
        {...(dialogConfig || {})}
        loading={actionLoading}
        onClose={() => setDialogMode(null)}
        onConfirm={handleConfirmAction}
      />

      <ReturnModal
        open={returnOpen}
        peminjaman={data}
        loading={actionLoading}
        onClose={() => setReturnOpen(false)}
        onConfirm={handleCompleteReturn}
      />
    </div>
  );
}
