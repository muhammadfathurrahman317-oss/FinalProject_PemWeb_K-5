import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch, buildQueryString } from "../api/client.js";
import { AlertStrip } from "../components/AlertStrip.jsx";
import { ConfirmDialog } from "../components/ConfirmDialog.jsx";
import { EmptyState } from "../components/EmptyState.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const INITIAL_EQUIP_FORM = {
  kodeAlat: "",
  nama: "",
  kategoriId: "",
  stokTotal: "5",
  stokRusak: "0",
  satuan: "unit",
  lokasiGudang: "Gudang BMA Lt. 1",
};

export function PeralatanPage() {
  const { isAdmin, switching, switchDemoRole } = useAuth();

  const [filters, setFilters] = useState({ search: "", kategoriId: "", lowStockOnly: false });
  const [items, setItems] = useState([]);
  const [kategoris, setKategoris] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  // Equipment modal
  const [equipModal, setEquipModal] = useState({ open: false, editingId: null });
  const [equipForm, setEquipForm] = useState(INITIAL_EQUIP_FORM);
  const [savingEquip, setSavingEquip] = useState(false);

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState({ kode: "", nama: "", deskripsi: "" });
  const [savingCat, setSavingCat] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildQueryString({
        search: filters.search,
        kategoriId: filters.kategoriId,
      });
      const [eqRes, catRes] = await Promise.all([
        apiFetch(`/peralatan${qs}`),
        apiFetch("/kategori"),
      ]);
      setItems(eqRes.data || []);
      setKategoris(catRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters.search, filters.kategoriId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const visibleItems = useMemo(() => {
    if (!filters.lowStockOnly) return items;
    return items.filter((it) => it.stokTersedia <= 2);
  }, [items, filters.lowStockOnly]);

  const summary = useMemo(() => {
    return items.reduce(
      (acc, it) => {
        acc.totalJenis += 1;
        acc.totalTersedia += it.stokTersedia || 0;
        acc.totalRusak += it.stokRusak || 0;
        acc.totalStok += it.stokTotal || 0;
        return acc;
      },
      { totalJenis: 0, totalTersedia: 0, totalRusak: 0, totalStok: 0 }
    );
  }, [items]);

  function openCreateEquip() {
    setEquipForm({
      ...INITIAL_EQUIP_FORM,
      kategoriId: kategoris[0]?.id ? String(kategoris[0].id) : "",
    });
    setEquipModal({ open: true, editingId: null });
  }

  function openEditEquip(eq) {
    setEquipForm({
      kodeAlat: eq.kodeAlat || "",
      nama: eq.nama || "",
      kategoriId: eq.kategoriId ? String(eq.kategoriId) : "",
      stokTotal: String(eq.stokTotal ?? 1),
      stokRusak: String(eq.stokRusak ?? 0),
      satuan: eq.satuan || "unit",
      lokasiGudang: eq.lokasiGudang || "",
    });
    setEquipModal({ open: true, editingId: eq.id });
  }

  async function handleSaveEquip(e) {
    e.preventDefault();
    setSavingEquip(true);
    setError("");
    setBanner("");
    try {
      const payload = {
        kodeAlat: equipForm.kodeAlat.trim(),
        nama: equipForm.nama.trim(),
        kategoriId: Number(equipForm.kategoriId),
        stokTotal: Number(equipForm.stokTotal),
        stokRusak: Number(equipForm.stokRusak),
        satuan: equipForm.satuan.trim(),
        lokasiGudang: equipForm.lokasiGudang.trim() || null,
      };
      if (equipModal.editingId) {
        await apiFetch(`/peralatan/${equipModal.editingId}`, { method: "PUT", body: payload });
        setBanner(`Peralatan ${payload.nama} berhasil diperbarui.`);
      } else {
        await apiFetch("/peralatan", { method: "POST", body: payload });
        setBanner(`Peralatan ${payload.nama} berhasil ditambahkan.`);
      }
      setEquipModal({ open: false, editingId: null });
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEquip(false);
    }
  }

  async function handleAddKategori(e) {
    e.preventDefault();
    setSavingCat(true);
    setError("");
    try {
      await apiFetch("/kategori", { method: "POST", body: catForm });
      setCatForm({ kode: "", nama: "", deskripsi: "" });
      setBanner("Kategori aset berhasil ditambahkan.");
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingCat(false);
    }
  }

  async function handleDeleteKategori(catId) {
    setError("");
    try {
      await apiFetch(`/kategori/${catId}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function confirmDeleteEquip() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      await apiFetch(`/peralatan/${deleteTarget.id}`, { method: "DELETE" });
      setBanner(`Peralatan ${deleteTarget.nama} dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">
            Inventaris Peralatan BMA
          </h1>
          <p className="mt-1 text-[13px] text-[#52525B]">
            Kontrol stok fisik gudang, unit rusak, dan penelusuran stok tersedia secara real-time.
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCatModalOpen(true)}
              className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-xs font-medium text-[#141416] hover:bg-[#F7F7F5]"
            >
              + Kategori Aset ({kategoris.length})
            </button>
            <button
              type="button"
              onClick={openCreateEquip}
              className="rounded-lg bg-[#141416] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
            >
              + Tambah Peralatan
            </button>
          </div>
        )}
      </div>

      {/* Summary strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E6E6E2] bg-white p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Jenis Peralatan
          </p>
          <p className="font-mono-num mt-1 text-2xl font-semibold text-[#141416]">
            {summary.totalJenis}
          </p>
        </div>
        <div className="rounded-xl border border-[#E6E6E2] bg-white p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Total Unit Gudang
          </p>
          <p className="font-mono-num mt-1 text-2xl font-semibold text-[#141416]">
            {summary.totalStok}
          </p>
        </div>
        <div className="rounded-xl border border-[#E6E6E2] bg-white p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Siap Dipinjam
          </p>
          <p className="font-mono-num mt-1 text-2xl font-semibold text-[#15803D]">
            {summary.totalTersedia}
          </p>
        </div>
        <div className="rounded-xl border border-[#E6E6E2] bg-white p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Tercatat Rusak
          </p>
          <p className="font-mono-num mt-1 text-2xl font-semibold text-[#B91C1C]">
            {summary.totalRusak}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-2.5 rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-3 sm:grid-cols-3">
        <input
          type="search"
          value={filters.search}
          onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
          placeholder="Cari kode alat, nama peralatan, lokasi..."
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        />
        <select
          aria-label="Filter Kategori"
          value={filters.kategoriId}
          onChange={(e) => setFilters((p) => ({ ...p, kategoriId: e.target.value }))}
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        >
          <option value="">Semua Kategori</option>
          {kategoris.map((k) => (
            <option key={k.id} value={k.id}>
              {k.kode} — {k.nama}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setFilters((p) => ({ ...p, lowStockOnly: !p.lowStockOnly }))}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            filters.lowStockOnly
              ? "border-[#141416] bg-[#141416] text-white"
              : "border-[#E6E6E2] bg-white text-[#141416]"
          }`}
        >
          {filters.lowStockOnly ? "Menampilkan Stok Menipis (<= 2)" : "Filter: Stok Menipis (<= 2)"}
        </button>
      </div>

      {banner && <AlertStrip type="safe">{banner}</AlertStrip>}
      {error && <ErrorAlert message={error} onDismiss={() => setError("")} />}

      {loading ? (
        <LoadingState message="Memuat inventaris peralatan BMA..." />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title="Inventaris Kosong"
          description="Tidak ada peralatan yang cocok dengan filter aktif."
          actionLabel="Reset Filter"
          onAction={() => setFilters({ search: "", kategoriId: "", lowStockOnly: false })}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E6E6E2] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6E6E2] bg-[#F7F7F5] text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                <tr>
                  <th className="px-4 py-3">Kode &amp; Nama Alat</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Lokasi Gudang</th>
                  <th className="px-4 py-3 text-right">Stok Total</th>
                  <th className="px-4 py-3 text-right">Tersedia</th>
                  <th className="px-4 py-3 text-right">Rusak</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E6E2]">
                {visibleItems.map((eq) => {
                  const low = eq.stokTersedia <= 2;
                  return (
                    <tr key={eq.id} className="hover:bg-[#F7F7F5]">
                      <td className="px-4 py-3">
                        <div className="font-mono-num text-[11px] font-semibold text-[#71717A]">
                          {eq.kodeAlat}
                        </div>
                        <div className="mt-0.5 font-medium text-[#141416]">{eq.nama}</div>
                      </td>
                      <td className="px-4 py-3 text-[#52525B]">{eq.kategori?.nama || "-"}</td>
                      <td className="px-4 py-3 text-[#52525B]">{eq.lokasiGudang || "-"}</td>
                      <td className="font-mono-num px-4 py-3 text-right text-[#141416]">
                        {eq.stokTotal} {eq.satuan}
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right font-semibold">
                        <span className={low ? "text-[#B45309]" : "text-[#15803D]"}>
                          {eq.stokTersedia} {eq.satuan}
                        </span>
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right">
                        <span className={eq.stokRusak > 0 ? "font-semibold text-[#B91C1C]" : "text-[#71717A]"}>
                          {eq.stokRusak}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditEquip(eq)}
                              className="rounded-md border border-[#E6E6E2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#141416] hover:bg-[#F0F0EC]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(eq)}
                              className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
                            >
                              Hapus
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Equipment Modal */}
      {equipModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEquip}
            className="w-full max-w-md rounded-2xl border border-[#E6E6E2] bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E6E6E2] pb-3">
              <h3 className="text-base font-semibold text-[#141416]">
                {equipModal.editingId ? "Edit Peralatan" : "Tambah Peralatan Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setEquipModal({ open: false, editingId: null })}
                className="text-xs text-[#71717A] hover:text-[#141416]"
              >
                Tutup
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#141416]">Kode Alat *</label>
                <input
                  type="text"
                  required
                  value={equipForm.kodeAlat}
                  onChange={(e) => setEquipForm((p) => ({ ...p, kodeAlat: e.target.value }))}
                  placeholder="ALAT-AUD-05"
                  className="font-mono-num mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141416]">Kategori *</label>
                <select
                  required
                  value={equipForm.kategoriId}
                  onChange={(e) => setEquipForm((p) => ({ ...p, kategoriId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                >
                  {kategoris.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#141416]">Nama Peralatan *</label>
                <input
                  type="text"
                  required
                  value={equipForm.nama}
                  onChange={(e) => setEquipForm((p) => ({ ...p, nama: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141416]">Stok Total *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={equipForm.stokTotal}
                  onChange={(e) => setEquipForm((p) => ({ ...p, stokTotal: e.target.value }))}
                  className="font-mono-num mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141416]">Stok Rusak</label>
                <input
                  type="number"
                  min={0}
                  value={equipForm.stokRusak}
                  onChange={(e) => setEquipForm((p) => ({ ...p, stokRusak: e.target.value }))}
                  className="font-mono-num mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141416]">Satuan *</label>
                <input
                  type="text"
                  required
                  value={equipForm.satuan}
                  onChange={(e) => setEquipForm((p) => ({ ...p, satuan: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141416]">Lokasi Gudang</label>
                <input
                  type="text"
                  value={equipForm.lokasiGudang}
                  onChange={(e) => setEquipForm((p) => ({ ...p, lokasiGudang: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-[#E6E6E2] pt-3">
              <button
                type="button"
                onClick={() => setEquipModal({ open: false, editingId: null })}
                className="rounded-lg border border-[#E6E6E2] px-3.5 py-2 text-xs font-medium text-[#141416]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEquip}
                className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
              >
                {savingEquip ? "Menyimpan..." : "Simpan Peralatan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E6E6E2] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E6E6E2] pb-3">
              <h3 className="text-base font-semibold text-[#141416]">Master Kategori Aset</h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="text-xs text-[#71717A] hover:text-[#141416]"
              >
                Tutup
              </button>
            </div>

            <form onSubmit={handleAddKategori} className="mt-4 grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Kode (AUDIO)"
                value={catForm.kode}
                onChange={(e) => setCatForm((p) => ({ ...p, kode: e.target.value }))}
                className="font-mono-num rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Nama Kategori"
                value={catForm.nama}
                onChange={(e) => setCatForm((p) => ({ ...p, nama: e.target.value }))}
                className="rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={savingCat}
                className="rounded-lg bg-[#141416] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#27272A]"
              >
                {savingCat ? "Menyimpan..." : "+ Tambah"}
              </button>
            </form>

            <ul className="mt-4 max-h-60 divide-y divide-[#E6E6E2] overflow-y-auto rounded-lg border border-[#E6E6E2]">
              {kategoris.map((k) => (
                <li key={k.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <span className="font-mono-num font-semibold text-[#141416]">{k.kode}</span>{" "}
                    <span className="text-[#52525B]">— {k.nama}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteKategori(k.id)}
                    className="text-[11px] font-medium text-[#B91C1C] hover:underline"
                  >
                    Hapus
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Peralatan ${deleteTarget?.nama}?`}
        description="Aset yang tercatat dalam detail peminjaman tidak dapat dihapus oleh constraint database."
        confirmLabel="Ya, Hapus Peralatan"
        confirmVariant="danger"
        showNote={false}
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteEquip}
      />
    </div>
  );
}
