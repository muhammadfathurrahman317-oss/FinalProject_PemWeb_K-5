import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, buildQueryString } from "../api/client.js";
import { EmptyState } from "../components/EmptyState.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { TIPE_RUANGAN_LABEL, formatDateTime } from "../utils/format.js";

const EMPTY_ROOM_FORM = {
  kodeRuangan: "",
  nama: "",
  tipe: "AULA",
  gedung: "",
  lantai: "",
  kapasitas: 100,
  statusOperasional: "TERSEDIA",
  deskripsi: "",
  fasilitasIds: [],
};

export function RuanganPage() {
  const [ruangans, setRuangans] = useState([]);
  const [fasilitass, setFasilitass] = useState([]);
  const [filters, setFilters] = useState({
    search: "",
    tipe: "",
    statusOperasional: "",
    fasilitasId: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_ROOM_FORM);
  const [saving, setSaving] = useState(false);

  const [fasForm, setFasForm] = useState({ kode: "", nama: "", deskripsi: "" });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildQueryString(filters);
      const [roomRes, fasRes] = await Promise.all([
        apiFetch(`/ruangan${qs}`),
        apiFetch("/fasilitas"),
      ]);
      setRuangans(roomRes.data || []);
      setFasilitass(fasRes.data || []);
    } catch (err) {
      setError(err.message || "Gagal memuat data ruangan.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function toggleFasilitas(id) {
    setForm((prev) => {
      const exists = prev.fasilitasIds.includes(id);
      return {
        ...prev,
        fasilitasIds: exists
          ? prev.fasilitasIds.filter((x) => x !== id)
          : [...prev.fasilitasIds, id],
      };
    });
  }

  function handleEditRoom(r) {
    setEditingId(r.id);
    setForm({
      kodeRuangan: r.kodeRuangan,
      nama: r.nama,
      tipe: r.tipe,
      gedung: r.gedung,
      lantai: r.lantai || "",
      kapasitas: r.kapasitas,
      statusOperasional: r.statusOperasional,
      deskripsi: r.deskripsi || "",
      fasilitasIds: (r.fasilitas || []).map((f) => f.id),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSaveRoom(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const payload = { ...form, kapasitas: Number(form.kapasitas) };
      if (editingId) {
        await apiFetch(`/ruangan/${editingId}`, { method: "PUT", body: payload });
        setSuccess("Data ruangan & fasilitas berhasil diperbarui.");
      } else {
        await apiFetch("/ruangan", { method: "POST", body: payload });
        setSuccess("Ruangan baru berhasil ditambahkan.");
      }
      setEditingId(null);
      setForm(EMPTY_ROOM_FORM);
      await loadData();
    } catch (err) {
      setError(err.message || "Gagal menyimpan ruangan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRoom(r) {
    if (!window.confirm(`Hapus ruangan "${r.nama}"?`)) return;
    setError("");
    setSuccess("");
    try {
      await apiFetch(`/ruangan/${r.id}`, { method: "DELETE" });
      setSuccess(`Ruangan "${r.nama}" berhasil dihapus.`);
      await loadData();
    } catch (err) {
      setError(err.message || "Gagal menghapus ruangan.");
    }
  }

  async function handleCreateFasilitas(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await apiFetch("/fasilitas", { method: "POST", body: fasForm });
      setFasForm({ kode: "", nama: "", deskripsi: "" });
      setSuccess("Fasilitas baru berhasil ditambahkan.");
      await loadData();
    } catch (err) {
      setError(err.message || "Gagal menambah fasilitas.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Master Ruangan Kampus & Fasilitas (Relasi Many-to-Many)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola Aula, Auditorium, Ruang Sidang, Ruang Seminar beserta fasilitas bawaan dan jadwal
          aktifnya.
        </p>
      </div>

      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-900">
          {success}
        </div>
      )}
      <ErrorAlert message={error} onDismiss={() => setError("")} />

      {/* Form Tambah/Edit Ruangan + Tambah Fasilitas */}
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSaveRoom}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {editingId ? "Edit Ruangan" : "Tambah Ruangan Baru"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_ROOM_FORM);
                }}
                className="text-xs font-semibold text-slate-500 hover:underline"
              >
                Batal Edit
              </button>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Kode Ruangan *</label>
              <input
                required
                value={form.kodeRuangan}
                onChange={(e) => setForm((f) => ({ ...f, kodeRuangan: e.target.value }))}
                placeholder="RGN-009"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600">Nama Ruangan *</label>
              <input
                required
                value={form.nama}
                onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                placeholder="Contoh: Auditorium Pascasarjana"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Tipe</label>
              <select
                value={form.tipe}
                onChange={(e) => setForm((f) => ({ ...f, tipe: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
              >
                <option value="AULA">Aula</option>
                <option value="AUDITORIUM">Auditorium</option>
                <option value="RUANG_SIDANG">Ruang Sidang</option>
                <option value="SEMINAR">Ruang Seminar</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Gedung *</label>
              <input
                required
                value={form.gedung}
                onChange={(e) => setForm((f) => ({ ...f, gedung: e.target.value }))}
                placeholder="Gedung Rektorat"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Lantai</label>
              <input
                value={form.lantai}
                onChange={(e) => setForm((f) => ({ ...f, lantai: e.target.value }))}
                placeholder="Lantai 2"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Kapasitas *</label>
              <input
                type="number"
                min={1}
                required
                value={form.kapasitas}
                onChange={(e) => setForm((f) => ({ ...f, kapasitas: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Status Operasional</label>
              <select
                value={form.statusOperasional}
                onChange={(e) => setForm((f) => ({ ...f, statusOperasional: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
              >
                <option value="TERSEDIA">Tersedia</option>
                <option value="PERAWATAN">Perawatan</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Deskripsi</label>
              <input
                value={form.deskripsi}
                onChange={(e) => setForm((f) => ({ ...f, deskripsi: e.target.value }))}
                placeholder="Keterangan singkat ruangan"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-3">
              <p className="text-xs font-semibold text-slate-600">
                Fasilitas Bawaan Ruangan (Tabel Penghubung RuanganFasilitas):
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {fasilitass.map((fas) => {
                  const checked = form.fasilitasIds.includes(fas.id);
                  return (
                    <label
                      key={fas.id}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                        checked
                          ? "border-blue-600 bg-blue-50 text-blue-900"
                          : "border-slate-200 bg-slate-50 text-slate-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFasilitas(fas.id)}
                        className="rounded border-slate-300 text-blue-700"
                      />
                      {fas.nama}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : editingId ? "Perbarui Ruangan" : "+ Tambah Ruangan"}
            </button>
          </div>
        </form>

        {/* Quick Create Master Fasilitas */}
        <form
          onSubmit={handleCreateFasilitas}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
        >
          <h2 className="text-base font-bold text-slate-900">Tambah Master Fasilitas</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Fasilitas dapat dipasangkan ke banyak ruangan (M:N).
          </p>
          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Kode *</label>
              <input
                required
                value={fasForm.kode}
                onChange={(e) => setFasForm((f) => ({ ...f, kode: e.target.value }))}
                placeholder="FAS-LIV"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Nama Fasilitas *</label>
              <input
                required
                value={fasForm.nama}
                onChange={(e) => setFasForm((f) => ({ ...f, nama: e.target.value }))}
                placeholder="Contoh: Kamera Live Streaming"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Deskripsi</label>
              <input
                value={fasForm.deskripsi}
                onChange={(e) => setFasForm((f) => ({ ...f, deskripsi: e.target.value }))}
                placeholder="Keterangan singkat"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              + Simpan Fasilitas
            </button>
          </div>
        </form>
      </div>

      {/* Filter Daftar Ruangan */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="grid gap-3 sm:grid-cols-4">
          <input
            type="search"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            placeholder="Cari nama ruangan atau gedung..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={filters.tipe}
            onChange={(e) => setFilters((f) => ({ ...f, tipe: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          >
            <option value="">Semua Tipe Ruangan</option>
            <option value="AUDITORIUM">Auditorium</option>
            <option value="AULA">Aula</option>
            <option value="RUANG_SIDANG">Ruang Sidang</option>
            <option value="SEMINAR">Ruang Seminar</option>
          </select>
          <select
            value={filters.fasilitasId}
            onChange={(e) => setFilters((f) => ({ ...f, fasilitasId: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          >
            <option value="">Filter Fasilitas (M:N)</option>
            {fasilitass.map((fas) => (
              <option key={fas.id} value={fas.id}>
                Memiliki: {fas.nama}
              </option>
            ))}
          </select>
          <select
            value={filters.statusOperasional}
            onChange={(e) => setFilters((f) => ({ ...f, statusOperasional: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          >
            <option value="">Semua Status</option>
            <option value="TERSEDIA">Tersedia</option>
            <option value="PERAWATAN">Perawatan</option>
          </select>
        </div>
      </section>

      {loading ? (
        <LoadingState message="Memuat daftar ruangan..." />
      ) : ruangans.length === 0 ? (
        <EmptyState
          title="Tidak ada ruangan sesuai filter"
          description="Ubah kriteria pencarian atau fasilitas yang dipilih."
          actionLabel="Reset Filter"
          onAction={() => setFilters({ search: "", tipe: "", statusOperasional: "", fasilitasId: "" })}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {ruangans.map((r) => (
            <article
              key={r.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-blue-700">
                      {r.kodeRuangan} · {TIPE_RUANGAN_LABEL[r.tipe] || r.tipe}
                    </span>
                    <h3 className="mt-0.5 text-lg font-bold text-slate-900">{r.nama}</h3>
                    <p className="text-xs text-slate-500">
                      {r.gedung} {r.lantai ? `· ${r.lantai}` : ""} · Kapasitas{" "}
                      <strong>{r.kapasitas} orang</strong>
                    </p>
                  </div>
                  <StatusBadge status={r.statusOperasional} type="ruangan" />
                </div>

                {r.deskripsi && <p className="mt-2 text-xs text-slate-600">{r.deskripsi}</p>}

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(r.fasilitas || []).map((f) => (
                    <span
                      key={f.id}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {f.nama}
                    </span>
                  ))}
                </div>

                {r.peminjamans?.length > 0 && (
                  <div className="mt-4 rounded-xl bg-blue-50/70 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-blue-900">
                      Jadwal Terbooking ({r.peminjamans.length})
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                      {r.peminjamans.map((p) => (
                        <li key={p.id}>
                          <Link
                            to={`/peminjaman/${p.id}`}
                            className="font-semibold text-blue-800 hover:underline"
                          >
                            {p.kodeBooking}
                          </Link>{" "}
                          — {p.namaKegiatan} ({formatDateTime(p.waktuMulai)})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-500">
                  Total riwayat: {r._count?.peminjamans || 0} peminjaman
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleEditRoom(r)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRoom(r)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
