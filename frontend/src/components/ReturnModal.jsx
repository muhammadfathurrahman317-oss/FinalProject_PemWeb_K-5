import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

export function ReturnModal({ open, peminjaman, loading = false, onClose, onConfirm }) {
  const { user } = useAuth();
  const dialogRef = useRef(null);
  const titleId = useId();
  const [rows, setRows] = useState([]);
  const [catatanAdmin, setCatatanAdmin] = useState("");
  const [aktor, setAktor] = useState(user?.name || "Petugas BMA");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && peminjaman) {
      setRows(
        (peminjaman.detailPeminjamans || []).map((d) => ({
          detailId: d.id,
          nama: d.peralatan?.nama || `Peralatan #${d.peralatanId}`,
          satuan: d.peralatan?.satuan || "unit",
          jumlahPinjam: d.jumlahPinjam,
          jumlahKembaliBaik: d.jumlahPinjam,
          jumlahKembaliRusak: 0,
          catatanKondisi: "Kondisi baik",
        }))
      );
      setCatatanAdmin("");
      setAktor(user?.name || "Petugas BMA");
      setLocalError("");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, peminjaman, user]);

  function updateRow(idx, field, value) {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        if (field === "jumlahKembaliRusak") {
          const rusak = Math.max(0, Math.min(r.jumlahPinjam, Number(value) || 0));
          return {
            ...r,
            jumlahKembaliRusak: rusak,
            jumlahKembaliBaik: r.jumlahPinjam - rusak,
          };
        }
        if (field === "jumlahKembaliBaik") {
          const baik = Math.max(0, Math.min(r.jumlahPinjam, Number(value) || 0));
          return {
            ...r,
            jumlahKembaliBaik: baik,
            jumlahKembaliRusak: r.jumlahPinjam - baik,
          };
        }
        return { ...r, [field]: value };
      })
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    for (const r of rows) {
      if (r.jumlahKembaliBaik + r.jumlahKembaliRusak !== r.jumlahPinjam) {
        setLocalError(
          `Total kembali baik + rusak untuk ${r.nama} harus sama dengan ${r.jumlahPinjam}.`
        );
        return;
      }
    }
    setLocalError("");
    onConfirm({
      aktor: aktor.trim() || "Petugas BMA",
      catatanAdmin: catatanAdmin.trim(),
      items: rows.map((r) => ({
        detailId: r.detailId,
        jumlahKembaliBaik: r.jumlahKembaliBaik,
        jumlahKembaliRusak: r.jumlahKembaliRusak,
        catatanKondisi: r.catatanKondisi,
      })),
    });
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (loading) e.preventDefault();
        else onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !loading) onClose();
      }}
      className="m-auto w-full max-w-2xl rounded-xl border border-[#141416] bg-white p-0 shadow-2xl"
    >
      <form onSubmit={handleSubmit} className="p-6">
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono-num text-[10px] font-medium uppercase tracking-wider text-[#71717A]">
            BERLANGSUNG → SELESAI
          </p>
          <span className="font-mono-num rounded border border-[#E6E6E2] bg-[#F7F7F5] px-2 py-0.5 text-[10px] font-medium text-[#52525B]">
            TRANSAKSI ATOMIK
          </span>
        </div>

        <h3 id={titleId} className="mt-1 text-base font-semibold text-[#141416]">
          Catat Pengembalian &amp; Selesaikan Peminjaman
        </h3>
        <p className="mt-1 text-xs text-[#52525B]">
          Stok kondisi <strong className="text-[#15803D]">baik</strong> dikembalikan ke stok
          tersedia, sedangkan unit <strong className="text-[#B91C1C]">rusak</strong> dicatat ke
          stok rusak.
        </p>

        {rows.length > 0 ? (
          <div className="mt-4 overflow-x-auto rounded-lg border border-[#E6E6E2]">
            <table className="min-w-full divide-y divide-[#E6E6E2] text-xs">
              <thead className="bg-[#F7F7F5] text-left font-mono-num text-[10px] uppercase text-[#71717A]">
                <tr>
                  <th className="px-3 py-2">Peralatan</th>
                  <th className="px-3 py-2 text-center">Pinjam</th>
                  <th className="px-3 py-2 text-center">Baik</th>
                  <th className="px-3 py-2 text-center">Rusak</th>
                  <th className="px-3 py-2">Catatan Kondisi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0EC]">
                {rows.map((r, idx) => (
                  <tr key={r.detailId}>
                    <td className="px-3 py-2 font-medium text-[#141416]">{r.nama}</td>
                    <td className="font-mono-num px-3 py-2 text-center font-semibold">
                      {r.jumlahPinjam} {r.satuan}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        max={r.jumlahPinjam}
                        value={r.jumlahKembaliBaik}
                        onChange={(e) => updateRow(idx, "jumlahKembaliBaik", e.target.value)}
                        className="font-mono-num w-16 rounded border border-[#E6E6E2] bg-white px-2 py-1 text-center text-xs font-semibold text-[#15803D]"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        max={r.jumlahPinjam}
                        value={r.jumlahKembaliRusak}
                        onChange={(e) => updateRow(idx, "jumlahKembaliRusak", e.target.value)}
                        className="font-mono-num w-16 rounded border border-[#E6E6E2] bg-white px-2 py-1 text-center text-xs font-semibold text-[#B91C1C]"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={r.catatanKondisi}
                        onChange={(e) => updateRow(idx, "catatanKondisi", e.target.value)}
                        className="w-full rounded border border-[#E6E6E2] bg-white px-2 py-1 text-xs"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-3 text-xs text-[#52525B]">
            Pengajuan ini hanya meminjam ruangan (tanpa peralatan sarpras). Konfirmasi untuk
            menyelesaikan peminjaman ruangan.
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#141416]">Petugas Penerima</label>
            <input
              type="text"
              value={aktor}
              onChange={(e) => setAktor(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E6E6E2] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141416]">Catatan Akhir</label>
            <input
              type="text"
              value={catatanAdmin}
              onChange={(e) => setCatatanAdmin(e.target.value)}
              placeholder="Contoh: Kunci aula & seluruh alat lengkap"
              className="mt-1 w-full rounded-lg border border-[#E6E6E2] px-3 py-2 text-xs"
            />
          </div>
        </div>

        {localError && <p className="mt-3 text-xs font-medium text-[#B91C1C]">{localError}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-lg border border-[#E6E6E2] bg-white px-4 py-2 text-xs font-semibold text-[#52525B] hover:bg-[#F7F7F5]"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-[#141416] px-4 py-2 text-xs font-semibold text-white hover:bg-[#27272A] disabled:opacity-50"
          >
            {loading ? "Menyimpan..." : "Konfirmasi Selesai & Kembalikan Stok"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
