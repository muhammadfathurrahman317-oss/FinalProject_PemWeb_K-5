import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../api/client.js";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { TIPE_RUANGAN_LABEL, toDatetimeLocalValue } from "../utils/format.js";

const DEFAULT_FORM = {
  namaKegiatan: "",
  organisasiPemohon: "",
  penanggungJawab: "",
  kontak: "",
  ruanganId: "",
  jumlahPeserta: 50,
  waktuMulai: "2026-12-22T08:00",
  waktuSelesai: "2026-12-22T14:00",
  catatanAdmin: "",
};

export function PeminjamanFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [options, setOptions] = useState(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [errorDetails, setErrorDetails] = useState(null);

  useEffect(() => {
    async function init() {
      setLoading(true);
      setError("");
      try {
        const optRes = await apiFetch("/options");
        setOptions(optRes);

        if (isEdit) {
          const detailRes = await apiFetch(`/peminjaman/${id}`);
          const d = detailRes.data;
          setForm({
            namaKegiatan: d.namaKegiatan || "",
            organisasiPemohon: d.organisasiPemohon || "",
            penanggungJawab: d.penanggungJawab || "",
            kontak: d.kontak || "",
            ruanganId: d.ruanganId ? String(d.ruanganId) : "",
            jumlahPeserta: d.jumlahPeserta || 1,
            waktuMulai: toDatetimeLocalValue(d.waktuMulai),
            waktuSelesai: toDatetimeLocalValue(d.waktuSelesai),
            catatanAdmin: d.catatanAdmin || "",
          });
          setItems(
            (d.detailPeminjamans || []).map((row) => ({
              peralatanId: String(row.peralatanId),
              jumlahPinjam: row.jumlahPinjam,
            }))
          );
        }
      } catch (err) {
        setError(err.message || "Gagal memuat data formulir.");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [id, isEdit]);

  const selectedRoom = (options?.ruangans || []).find(
    (r) => String(r.id) === String(form.ruanganId)
  );
  const overCapacity =
    selectedRoom && Number(form.jumlahPeserta) > Number(selectedRoom.kapasitas);

  function addItemRow() {
    const firstAlat = options?.peralatans?.[0];
    setItems((prev) => [
      ...prev,
      { peralatanId: firstAlat ? String(firstAlat.id) : "", jumlahPinjam: 1 },
    ]);
  }

  function updateItemRow(index, field, value) {
    setItems((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  }

  function removeItemRow(index) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setErrorDetails(null);

    try {
      const payload = {
        namaKegiatan: form.namaKegiatan,
        organisasiPemohon: form.organisasiPemohon,
        penanggungJawab: form.penanggungJawab,
        kontak: form.kontak,
        ruanganId: form.ruanganId ? Number(form.ruanganId) : null,
        jumlahPeserta: Number(form.jumlahPeserta),
        waktuMulai: form.waktuMulai ? new Date(form.waktuMulai).toISOString() : "",
        waktuSelesai: form.waktuSelesai ? new Date(form.waktuSelesai).toISOString() : "",
        catatanAdmin: form.catatanAdmin || null,
        items: items
          .filter((row) => row.peralatanId)
          .map((row) => ({
            peralatanId: Number(row.peralatanId),
            jumlahPinjam: Number(row.jumlahPinjam),
          })),
      };

      const res = isEdit
        ? await apiFetch(`/peminjaman/${id}`, { method: "PUT", body: payload })
        : await apiFetch("/peminjaman", { method: "POST", body: payload });

      navigate(`/peminjaman/${res.data.id}`);
    } catch (err) {
      setError(err.message || "Gagal menyimpan pengajuan peminjaman.");
      setErrorDetails(err.details || null);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <LoadingState message="Memuat pilihan ruangan dan peralatan dari server..." />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isEdit ? "Edit Pengajuan Peminjaman" : "Ajukan Peminjaman Ruangan & Sarpras"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pilih ruangan (Aula/Auditorium/Ruang Sidang), peralatan pendukung, atau keduanya dalam
            satu permohonan.
          </p>
        </div>
        <Link
          to={isEdit ? `/peminjaman/${id}` : "/peminjaman"}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Kembali
        </Link>
      </div>

      <ErrorAlert
        message={error}
        details={errorDetails}
        onDismiss={() => {
          setError("");
          setErrorDetails(null);
        }}
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Identitas Kegiatan */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">1. Informasi Kegiatan & Pemohon</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Nama Kegiatan <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={form.namaKegiatan}
                onChange={(e) => setForm((f) => ({ ...f, namaKegiatan: e.target.value }))}
                placeholder="Contoh: Seminar Nasional Teknologi Informasi 2026"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Unit Kerja / Ormawa Pemohon <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={form.organisasiPemohon}
                onChange={(e) => setForm((f) => ({ ...f, organisasiPemohon: e.target.value }))}
                placeholder="Contoh: Himpunan Mahasiswa TI / Departemen..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Penanggung Jawab <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={form.penanggungJawab}
                onChange={(e) => setForm((f) => ({ ...f, penanggungJawab: e.target.value }))}
                placeholder="Nama lengkap penanggung jawab"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Nomor HP / WhatsApp <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={form.kontak}
                onChange={(e) => setForm((f) => ({ ...f, kontak: e.target.value }))}
                placeholder="08xxxxxxxxxx"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Perkiraan Jumlah Peserta <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.jumlahPeserta}
                onChange={(e) => setForm((f) => ({ ...f, jumlahPeserta: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Waktu Mulai <span className="text-rose-600">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={form.waktuMulai}
                onChange={(e) => setForm((f) => ({ ...f, waktuMulai: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Waktu Selesai <span className="text-rose-600">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={form.waktuSelesai}
                onChange={(e) => setForm((f) => ({ ...f, waktuSelesai: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </section>

        {/* Pilihan Ruangan (Opsional) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">
            2. Ruangan Kampus (Aula / Auditorium / Ruang Sidang)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Pilihan ruangan diambil dari API backend. Biarkan kosong jika hanya meminjam peralatan
            untuk kegiatan outdoor.
          </p>

          <div className="mt-4">
            <label className="block text-xs font-semibold text-slate-700">Pilih Ruangan</label>
            <select
              value={form.ruanganId}
              onChange={(e) => setForm((f) => ({ ...f, ruanganId: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">-- Tidak Meminjam Ruangan (Peralatan Saja) --</option>
              {(options?.ruangans || []).map((r) => (
                <option key={r.id} value={r.id}>
                  [{TIPE_RUANGAN_LABEL[r.tipe] || r.tipe}] {r.nama} — {r.gedung} (Kap. {r.kapasitas}
                  {r.statusOperasional === "PERAWATAN" ? " · PERAWATAN" : ""})
                </option>
              ))}
            </select>
          </div>

          {selectedRoom && (
            <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{selectedRoom.nama}</p>
                  <p className="text-xs text-slate-600">
                    {selectedRoom.gedung} {selectedRoom.lantai ? `· ${selectedRoom.lantai}` : ""} ·
                    Kapasitas maksimal <strong>{selectedRoom.kapasitas} orang</strong>
                  </p>
                </div>
                <StatusBadge status={selectedRoom.statusOperasional} type="ruangan" />
              </div>

              {selectedRoom.fasilitas?.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-slate-600">Fasilitas Bawaan Ruangan:</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {selectedRoom.fasilitas.map((fas) => (
                      <span
                        key={fas.id}
                        className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-blue-900 ring-1 ring-blue-200"
                      >
                        {fas.nama}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {overCapacity && (
                <p className="mt-3 rounded-lg bg-rose-100 px-3 py-2 text-xs font-semibold text-rose-800">
                  Perhatian: Jumlah peserta ({form.jumlahPeserta}) melebihi kapasitas ruangan (
                  {selectedRoom.kapasitas}). Backend akan menolak pengajuan ini.
                </p>
              )}
            </div>
          )}
        </section>

        {/* Daftar Peralatan Pendukung (Induk - Detail) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                3. Peralatan Pendukung / Sarpras (Opsional jika memilih ruangan)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Satu pengajuan dapat memuat beberapa jenis peralatan dengan jumlah berbeda.
              </p>
            </div>
            <button
              type="button"
              onClick={addItemRow}
              className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
            >
              + Tambah Peralatan
            </button>
          </div>

          {items.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
              Belum ada peralatan tambahan. Klik <strong>+ Tambah Peralatan</strong> jika kegiatan
              membutuhkan proyektor, sound system, mikrofon, kursi, atau tenda.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {items.map((row, idx) => {
                const alatInfo = (options?.peralatans || []).find(
                  (a) => String(a.id) === String(row.peralatanId)
                );
                return (
                  <div
                    key={idx}
                    className="grid items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-7">
                      <label className="block text-xs font-semibold text-slate-600">
                        Jenis Peralatan
                      </label>
                      <select
                        value={row.peralatanId}
                        onChange={(e) => updateItemRow(idx, "peralatanId", e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                      >
                        <option value="">-- Pilih Peralatan --</option>
                        {(options?.peralatans || []).map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.nama} ({a.kategori?.nama}) — Tersedia {a.stokTersedia}/{a.stokTotal}{" "}
                            {a.satuan}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold text-slate-600">
                        Jumlah ({alatInfo?.satuan || "unit"})
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={row.jumlahPinjam}
                        onChange={(e) => updateItemRow(idx, "jumlahPinjam", e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => removeItemRow(idx)}
                        className="w-full rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Hapus
                      </button>
                    </div>

                    {alatInfo && Number(row.jumlahPinjam) > alatInfo.stokTersedia && (
                      <p className="text-xs text-amber-800 sm:col-span-12">
                        Catatan stok: Diminta {row.jumlahPinjam}, stok tersedia saat ini{" "}
                        {alatInfo.stokTersedia} {alatInfo.satuan}. Pengajuan tetap bisa diajukan,
                        namun persetujuan akan gagal & rollback jika stok belum mencukupi saat
                        diverifikasi.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="flex justify-end gap-3">
          <Link
            to={isEdit ? `/peminjaman/${id}` : "/peminjaman"}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-800 disabled:opacity-50"
          >
            {submitting
              ? "Menyimpan..."
              : isEdit
                ? "Simpan Perubahan"
                : "Kirim Pengajuan Peminjaman"}
          </button>
        </div>
      </form>
    </div>
  );
}
