import { useCallback, useEffect, useState } from "react";
import { apiFetch, buildQueryString } from "../api/client.js";
import { AlertStrip } from "../components/AlertStrip.jsx";
import { ConfirmDialog } from "../components/ConfirmDialog.jsx";
import { EmptyState } from "../components/EmptyState.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { RoomWireframeThumb } from "../components/RoomWireframeThumb.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { TIPE_RUANGAN_LABEL } from "../utils/format.js";

const INITIAL_ROOM_FORM = {
  kodeRuangan: "",
  nama: "",
  tipe: "SEMINAR",
  gedung: "",
  lantai: "Lantai 1",
  kapasitas: "40",
  statusOperasional: "TERSEDIA",
  deskripsi: "",
  fasilitasIds: [],
};

export function RuanganPage() {
  const { isAdmin, switching, switchDemoRole } = useAuth();

  const [filters, setFilters] = useState({ search: "", tipe: "", statusOperasional: "" });
  const [rooms, setRooms] = useState([]);
  const [fasilitas, setFasilitas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  // Room modal state
  const [roomModal, setRoomModal] = useState({ open: false, editingId: null });
  const [roomForm, setRoomForm] = useState(INITIAL_ROOM_FORM);
  const [savingRoom, setSavingRoom] = useState(false);

  // Facility modal state
  const [fasModalOpen, setFasModalOpen] = useState(false);
  const [fasForm, setFasForm] = useState({ kode: "", nama: "", deskripsi: "" });
  const [savingFas, setSavingFas] = useState(false);

  // Delete confirm state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildQueryString(filters);
      const [roomRes, fasRes] = await Promise.all([
        apiFetch(`/ruangan${qs}`),
        apiFetch("/fasilitas"),
      ]);
      setRooms(roomRes.data || []);
      setFasilitas(fasRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openCreateRoom() {
    setRoomForm(INITIAL_ROOM_FORM);
    setRoomModal({ open: true, editingId: null });
  }

  function openEditRoom(room) {
    setRoomForm({
      kodeRuangan: room.kodeRuangan || "",
      nama: room.nama || "",
      tipe: room.tipe || "SEMINAR",
      gedung: room.gedung || "",
      lantai: room.lantai || "",
      kapasitas: String(room.kapasitas || 30),
      statusOperasional: room.statusOperasional || "TERSEDIA",
      deskripsi: room.deskripsi || "",
      fasilitasIds: (room.ruanganFasilitas || []).map((rf) => rf.fasilitasId),
    });
    setRoomModal({ open: true, editingId: room.id });
  }

  function toggleFasilitas(fasId) {
    setRoomForm((prev) => {
      const exists = prev.fasilitasIds.includes(fasId);
      return {
        ...prev,
        fasilitasIds: exists
          ? prev.fasilitasIds.filter((id) => id !== fasId)
          : [...prev.fasilitasIds, fasId],
      };
    });
  }

  async function handleSaveRoom(e) {
    e.preventDefault();
    setSavingRoom(true);
    setError("");
    setBanner("");
    try {
      const payload = {
        kodeRuangan: roomForm.kodeRuangan.trim(),
        nama: roomForm.nama.trim(),
        tipe: roomForm.tipe,
        gedung: roomForm.gedung.trim(),
        lantai: roomForm.lantai.trim() || null,
        kapasitas: Number(roomForm.kapasitas),
        statusOperasional: roomForm.statusOperasional,
        deskripsi: roomForm.deskripsi.trim() || null,
        fasilitasIds: roomForm.fasilitasIds,
      };
      if (roomModal.editingId) {
        await apiFetch(`/ruangan/${roomModal.editingId}`, { method: "PUT", body: payload });
        setBanner(`Ruangan ${payload.nama} berhasil diperbarui.`);
      } else {
        await apiFetch("/ruangan", { method: "POST", body: payload });
        setBanner(`Ruangan ${payload.nama} berhasil ditambahkan.`);
      }
      setRoomModal({ open: false, editingId: null });
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRoom(false);
    }
  }

  async function handleAddFasilitas(e) {
    e.preventDefault();
    setSavingFas(true);
    setError("");
    try {
      await apiFetch("/fasilitas", { method: "POST", body: fasForm });
      setFasForm({ kode: "", nama: "", deskripsi: "" });
      setBanner("Master fasilitas ruangan ditambahkan.");
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingFas(false);
    }
  }

  async function handleDeleteFasilitas(fasId) {
    setError("");
    try {
      await apiFetch(`/fasilitas/${fasId}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function confirmDeleteRoom() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      await apiFetch(`/ruangan/${deleteTarget.id}`, { method: "DELETE" });
      setBanner(`Ruangan ${deleteTarget.nama} dihapus.`);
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
            Katalog Ruangan &amp; Fasilitas BMA
          </h1>
          <p className="mt-1 text-[13px] text-[#52525B]">
            Master data ruangan kampus beserta pemetaan fasilitas M:N dan status operasional.
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFasModalOpen(true)}
              className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-xs font-medium text-[#141416] hover:bg-[#F7F7F5]"
            >
              + Kelola Fasilitas ({fasilitas.length})
            </button>
            <button
              type="button"
              onClick={openCreateRoom}
              className="rounded-lg bg-[#141416] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
            >
              + Tambah Ruangan
            </button>
          </div>
        )}
      </div>

      {/* Filter bar */}
      <div className="grid gap-2.5 rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-3 sm:grid-cols-3">
        <input
          type="search"
          value={filters.search}
          onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
          placeholder="Cari kode ruangan, nama, atau gedung..."
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        />
        <select
          aria-label="Filter Tipe Ruangan"
          value={filters.tipe}
          onChange={(e) => setFilters((p) => ({ ...p, tipe: e.target.value }))}
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        >
          <option value="">Semua Tipe Ruangan</option>
          {Object.entries(TIPE_RUANGAN_LABEL).map(([val, label]) => (
            <option key={val} value={val}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter Status Operasional"
          value={filters.statusOperasional}
          onChange={(e) => setFilters((p) => ({ ...p, statusOperasional: e.target.value }))}
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        >
          <option value="">Semua Status</option>
          <option value="TERSEDIA">Tersedia</option>
          <option value="PERAWATAN">Perawatan</option>
        </select>
      </div>

      {banner && <AlertStrip type="safe">{banner}</AlertStrip>}
      {error && <ErrorAlert message={error} onDismiss={() => setError("")} />}

      {loading ? (
        <LoadingState message="Memuat katalog ruangan kampus..." />
      ) : rooms.length === 0 ? (
        <EmptyState
          title="Ruangan Tidak Ditemukan"
          description="Tidak ada ruangan yang cocok dengan kriteria pencarian."
          actionLabel="Reset Filter"
          onAction={() => setFilters({ search: "", tipe: "", statusOperasional: "" })}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {rooms.map((r) => (
            <article
              key={r.id}
              className="flex flex-col justify-between rounded-xl border border-[#E6E6E2] bg-white p-4 transition hover:border-[#D4D4CE]"
            >
              <div>
                <RoomWireframeThumb tipe={r.tipe} ok={r.statusOperasional === "TERSEDIA"} />

                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] font-semibold text-[#71717A]">
                    {r.kodeRuangan}
                  </span>
                  <StatusBadge status={r.statusOperasional} type="ruangan" />
                </div>

                <h2 className="mt-1.5 text-sm font-semibold text-[#141416]">{r.nama}</h2>
                <p className="mt-0.5 text-xs text-[#52525B]">
                  {TIPE_RUANGAN_LABEL[r.tipe] || r.tipe} • {r.gedung}
                  {r.lantai ? ` • ${r.lantai}` : ""}
                </p>

                <div className="mt-2.5 flex items-center justify-between rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-2.5 py-1.5 text-[11px]">
                  <span className="text-[#52525B]">
                    Kapasitas:{" "}
                    <strong className="font-mono-num text-[#141416]">{r.kapasitas}</strong> org
                  </span>
                  <span className="font-mono-num text-[#71717A]">
                    {r._count?.peminjamans ?? 0} riwayat
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1">
                  {(r.ruanganFasilitas || []).slice(0, 4).map((rf) => (
                    <span
                      key={rf.fasilitasId}
                      className="rounded border border-[#E6E6E2] bg-[#F7F7F5] px-1.5 py-0.5 text-[10px] text-[#52525B]"
                    >
                      {rf.fasilitas?.nama}
                    </span>
                  ))}
                  {(r.ruanganFasilitas || []).length > 4 && (
                    <span className="font-mono-num text-[10px] text-[#71717A]">
                      +{r.ruanganFasilitas.length - 4}
                    </span>
                  )}
                </div>
              </div>

              {isAdmin && (
                <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#E6E6E2] pt-3">
                  <button
                    type="button"
                    onClick={() => openEditRoom(r)}
                    className="rounded-md border border-[#E6E6E2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#141416] hover:bg-[#F7F7F5]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(r)}
                    className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
                  >
                    Hapus
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Room Create/Edit Modal */}
      {roomModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveRoom}
            className="w-full max-w-lg rounded-2xl border border-[#E6E6E2] bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E6E6E2] pb-3">
              <h3 className="text-base font-semibold text-[#141416]">
                {roomModal.editingId ? "Edit Ruangan" : "Tambah Ruangan Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setRoomModal({ open: false, editingId: null })}
                className="text-xs text-[#71717A] hover:text-[#141416]"
              >
                Tutup
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#141416]">Kode Ruangan *</label>
                <input
                  type="text"
                  required
                  value={roomForm.kodeRuangan}
                  onChange={(e) => setRoomForm((p) => ({ ...p, kodeRuangan: e.target.value }))}
                  placeholder="R-AULA-02"
                  className="font-mono-num mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141416]">Tipe *</label>
                <select
                  value={roomForm.tipe}
                  onChange={(e) => setRoomForm((p) => ({ ...p, tipe: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                >
                  {Object.entries(TIPE_RUANGAN_LABEL).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#141416]">Nama Ruangan *</label>
                <input
                  type="text"
                  required
                  value={roomForm.nama}
                  onChange={(e) => setRoomForm((p) => ({ ...p, nama: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141416]">Gedung *</label>
                <input
                  type="text"
                  required
                  value={roomForm.gedung}
                  onChange={(e) => setRoomForm((p) => ({ ...p, gedung: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-[#141416]">Lantai</label>
                  <input
                    type="text"
                    value={roomForm.lantai}
                    onChange={(e) => setRoomForm((p) => ({ ...p, lantai: e.target.value }))}
                    placeholder="Contoh: Lantai 1"
                    className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141416]">Kapasitas *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={roomForm.kapasitas}
                    onChange={(e) => setRoomForm((p) => ({ ...p, kapasitas: e.target.value }))}
                    className="font-mono-num mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141416]">
                  Status Operasional
                </label>
                <select
                  value={roomForm.statusOperasional}
                  onChange={(e) =>
                    setRoomForm((p) => ({ ...p, statusOperasional: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                >
                  <option value="TERSEDIA">TERSEDIA</option>
                  <option value="PERAWATAN">PERAWATAN</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141416]">Deskripsi</label>
                <input
                  type="text"
                  value={roomForm.deskripsi}
                  onChange={(e) => setRoomForm((p) => ({ ...p, deskripsi: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#141416]">
                  Fasilitas Bawaan (M:N)
                </label>
                <div className="mt-1.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-2">
                  {fasilitas.map((f) => {
                    const checked = roomForm.fasilitasIds.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => toggleFasilitas(f.id)}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                          checked
                            ? "border-[#141416] bg-[#141416] text-white"
                            : "border-[#E6E6E2] bg-white text-[#52525B]"
                        }`}
                      >
                        {f.nama}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-[#E6E6E2] pt-3">
              <button
                type="button"
                onClick={() => setRoomModal({ open: false, editingId: null })}
                className="rounded-lg border border-[#E6E6E2] px-3.5 py-2 text-xs font-medium text-[#141416]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingRoom}
                className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
              >
                {savingRoom ? "Menyimpan..." : "Simpan Ruangan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Facility Modal */}
      {fasModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E6E6E2] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E6E6E2] pb-3">
              <h3 className="text-base font-semibold text-[#141416]">
                Master Fasilitas Ruangan (M:N)
              </h3>
              <button
                type="button"
                onClick={() => setFasModalOpen(false)}
                className="text-xs text-[#71717A] hover:text-[#141416]"
              >
                Tutup
              </button>
            </div>

            <form onSubmit={handleAddFasilitas} className="mt-4 grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Kode (PROY)"
                value={fasForm.kode}
                onChange={(e) => setFasForm((p) => ({ ...p, kode: e.target.value }))}
                className="font-mono-num rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Nama Fasilitas"
                value={fasForm.nama}
                onChange={(e) => setFasForm((p) => ({ ...p, nama: e.target.value }))}
                className="rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={savingFas}
                className="rounded-lg bg-[#141416] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#27272A]"
              >
                {savingFas ? "Menyimpan..." : "+ Tambah"}
              </button>
            </form>

            <ul className="mt-4 max-h-60 divide-y divide-[#E6E6E2] overflow-y-auto rounded-lg border border-[#E6E6E2]">
              {fasilitas.map((f) => (
                <li key={f.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <span className="font-mono-num font-semibold text-[#141416]">{f.kode}</span>{" "}
                    <span className="text-[#52525B]">— {f.nama}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteFasilitas(f.id)}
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
        title={`Hapus Ruangan ${deleteTarget?.nama}?`}
        description="Ruangan yang masih memiliki transaksi peminjaman tidak dapat dihapus oleh constraint database."
        confirmLabel="Ya, Hapus Ruangan"
        confirmVariant="danger"
        showNote={false}
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteRoom}
      />
    </div>
  );
}
