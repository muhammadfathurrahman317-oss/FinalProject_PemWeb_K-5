import { useCallback, useEffect, useState } from "react";
import { apiFetch, buildQueryString } from "../api/client.js";
import { EmptyState } from "../components/EmptyState.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";

const EMPTY_ALAT = {
  kodeAlat: "",
  nama: "",
  kategoriId: "",
  stokTotal: 1,
  stokRusak: 0,
  satuan: "unit",
  lokasiGudang: "",
};

export function PeralatanPage() {
  const [peralatans, setPeralatans] = useState([]);
  const [kategoris, setKategoris] = useState([]);
  const [filters, setFilters] = useState({ search: "", kategoriId: "", stokMenipis: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingAlatId, setEditingAlatId] = useState(null);
  const [alatForm, setAlatForm] = useState(EMPTY_ALAT);
  const [katForm, setKatForm] = useState({ kode: "", nama: "", deskripsi: "" });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildQueryString({
        search: filters.search,
        kategoriId: filters.kategoriId,
        stokMenipis: filters.stokMenipis ? "true" : "",
      });
      const [alatRes, katRes] = await Promise.all([
        apiFetch(`/peralatan${qs}`),
        apiFetch("/kategori"),
      ]);
      setPeralatans(alatRes.data || []);
      setKategoris(katRes.data || []);
    } catch (err) {
      setError(err.message || "Gagal memuat data peralatan.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveAlat(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      const payload = {
        ...alatForm,
        kategoriId: Number(alatForm.kategoriId),
        stokTotal: Number(alatForm.stokTotal),
        stokRusak: Number(alatForm.stokRusak),
      };
      if (editingAlatId) {
        await apiFetch(`/peralatan/${editingAlatId}`, { method: "PUT", body: payload });
        setSuccess("Data peralatan berhasil diperbarui.");
      } else {
        await apiFetch("/peralatan", { method: "POST", body: payload });
        setSuccess("Peralatan baru berhasil ditambahkan.");
      }
      setEditingAlatId(null);
      setAlatForm(EMPTY_ALAT);
      await loadData();
    } catch (err) {
      setError(err.message || "Gagal menyimpan peralatan.");
    }
  }

  async function handleDeleteAlat(alat) {
    if (!window.confirm(`Hapus peralatan "${alat.nama}"?`)) return;
    setError("");
    setSuccess("");
    try {
      await apiFetch(`/peralatan/${alat.id}`, { method: "DELETE" });
      setSuccess(`Peralatan "${alat.nama}" berhasil dihapus.`);
      await loadData();
    } catch (err) {
      setError(err.message || "Gagal menghapus peralatan.");
    }
  }

  async function handleSaveKategori(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await apiFetch("/kategori", { method: "POST", body: katForm });
      setKatForm({ kode: "", nama: "", deskripsi: "" });
      setSuccess("Kategori aset baru berhasil ditambahkan.");
      await loadData();
    } catch (err) {
      setError(err.message || "Gagal menambah kategori.");
    }
  }

  async function handleDeleteKategori(kat) {
    if (!window.confirm(`Hapus kategori "${kat.nama}"?`)) return;
    setError("");
    setSuccess("");
    try {
      await apiFetch(`/kategori/${kat.id}`, { method: "DELETE" });
      setSuccess(`Kategori "${kat.nama}" berhasil dihapus.`);
      await loadData();
    } catch (err) {
      setError(err.message || "Gagal menghapus kategori.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Master Peralatan Sarpras & Kategori Aset
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pantau stok tersedia, sedang dipinjam, dan stok rusak di Gudang Biro Manajemen Aset.
        </p>
      </div>

      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-900">
          {success}
        </div>
      )}
      <ErrorAlert message={error} onDismiss={() => setError("")} />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Form CRUD Peralatan */}
        <form
          onSubmit={handleSaveAlat}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {editingAlatId ? "Edit Peralatan" : "Tambah Peralatan Baru"}
            </h2>
            {editingAlatId && (
              <button
                type="button"
                onClick={() => {
                  setEditingAlatId(null);
                  setAlatForm(EMPTY_ALAT);
                }}
                className="text-xs font-semibold text-slate-500 hover:underline"
              >
                Batal Edit
              </button>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Kode Alat *</label>
              <input
                required
                value={alatForm.kodeAlat}
                onChange={(e) => setAlatForm((f) => ({ ...f, kodeAlat: e.target.value }))}
                placeholder="ALT-017"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600">Nama Peralatan *</label>
              <input
                required
                value={alatForm.nama}
                onChange={(e) => setAlatForm((f) => ({ ...f, nama: e.target.value }))}
                placeholder="Contoh: Mixer Audio 16 Channel"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Kategori *</label>
              <select
                required
                value={alatForm.kategoriId}
                onChange={(e) => setAlatForm((f) => ({ ...f, kategoriId: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
              >
                <option value="">-- Pilih Kategori --</option>
                {kategoris.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Stok Total *</label>
              <input
                type="number"
                min={0}
                required
                value={alatForm.stokTotal}
                onChange={(e) => setAlatForm((f) => ({ ...f, stokTotal: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Stok Rusak</label>
              <input
                type="number"
                min={0}
                value={alatForm.stokRusak}
                onChange={(e) => setAlatForm((f) => ({ ...f, stokRusak: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Satuan</label>
              <input
                value={alatForm.satuan}
                onChange={(e) => setAlatForm((f) => ({ ...f, satuan: e.target.value }))}
                placeholder="unit / set"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600">Lokasi Gudang</label>
              <input
                value={alatForm.lokasiGudang}
                onChange={(e) => setAlatForm((f) => ({ ...f, lokasiGudang: e.target.value }))}
                placeholder="Gudang BMA A1"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              {editingAlatId ? "Perbarui Peralatan" : "+ Tambah Peralatan"}
            </button>
          </div>
        </form>

        {/* Master Kategori */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">Kategori Aset</h2>
          <form onSubmit={handleSaveKategori} className="mt-3 space-y-2.5">
            <input
              required
              value={katForm.kode}
              onChange={(e) => setKatForm((f) => ({ ...f, kode: e.target.value }))}
              placeholder="Kode (mis. KAT-DOK)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              required
              value={katForm.nama}
              onChange={(e) => setKatForm((f) => ({ ...f, nama: e.target.value }))}
              placeholder="Nama kategori baru"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              + Tambah Kategori
            </button>
          </form>

          <ul className="mt-4 divide-y divide-slate-100 text-xs">
            {kategoris.map((k) => (
              <li key={k.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-semibold text-slate-900">{k.nama}</p>
                  <p className="text-[11px] text-slate-500">
                    {k.kode} · {k._count?.peralatans || 0} jenis alat
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteKategori(k)}
                  className="text-rose-600 hover:underline"
                >
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Filter Peralatan */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            placeholder="Cari kode, nama peralatan, atau lokasi gudang..."
            className="min-w-56 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={filters.kategoriId}
            onChange={(e) => setFilters((f) => ({ ...f, kategoriId: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Kategori</option>
            {kategoris.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
          </select>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={filters.stokMenipis}
              onChange={(e) => setFilters((f) => ({ ...f, stokMenipis: e.target.checked }))}
              className="rounded border-slate-300 text-rose-600"
            />
            Stok Menipis (≤ 2)
          </label>
        </div>
      </section>

      {loading ? (
        <LoadingState message="Memuat daftar peralatan..." />
      ) : peralatans.length === 0 ? (
        <EmptyState
          title="Tidak ada peralatan ditemukan"
          description="Coba ubah filter kategori atau kata kunci pencarian."
          actionLabel="Reset Filter"
          onAction={() => setFilters({ search: "", kategoriId: "", stokMenipis: false })}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Kode & Peralatan</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-center">Total</th>
                  <th className="px-4 py-3 text-center">Tersedia</th>
                  <th className="px-4 py-3 text-center">Dipinjam</th>
                  <th className="px-4 py-3 text-center">Rusak</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {peralatans.map((alat) => {
                  const dipinjam = Math.max(0, alat.stokTotal - alat.stokTersedia - alat.stokRusak);
                  return (
                    <tr key={alat.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{alat.nama}</p>
                        <p className="text-xs text-slate-500">
                          {alat.kodeAlat} · {alat.lokasiGudang || "-"}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">
                        {alat.kategori?.nama}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold">
                        {alat.stokTotal} {alat.satuan}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            alat.stokTersedia === 0
                              ? "bg-rose-600 text-white"
                              : alat.stokTersedia <= 2
                                ? "bg-amber-100 text-amber-900"
                                : "bg-emerald-50 text-emerald-800"
                          }`}
                        >
                          {alat.stokTersedia}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-blue-700">
                        {dipinjam}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-rose-600">
                        {alat.stokRusak}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAlatId(alat.id);
                              setAlatForm({
                                kodeAlat: alat.kodeAlat,
                                nama: alat.nama,
                                kategoriId: String(alat.kategoriId),
                                stokTotal: alat.stokTotal,
                                stokRusak: alat.stokRusak,
                                satuan: alat.satuan,
                                lokasiGudang: alat.lokasiGudang || "",
                              });
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAlat(alat)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
