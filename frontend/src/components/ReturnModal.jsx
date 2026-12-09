import { useEffect, useId, useRef, useState } from "react";

export function ReturnModal({ open, peminjaman, loading = false, onClose, onConfirm }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [rows, setRows] = useState([]);
  const [catatanAdmin, setCatatanAdmin] = useState("");
  const [aktor, setAktor] = useState("Petugas BMA");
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
      setAktor("Petugas BMA");
      setLocalError("");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, peminjaman]);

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
        setLocalError(`Total kembali baik + rusak untuk ${r.nama} harus sama dengan ${r.jumlahPinjam}.`);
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
      className="m-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
    >
      <form onSubmit={handleSubmit} className="p-6">
        <h3 id={titleId} className="text-lg font-bold text-slate-900">
          Catat Pengembalian & Selesaikan Peminjaman
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Stok peralatan berkondisi <strong>baik</strong> akan otomatis dikembalikan ke stok tersedia,
          sedangkan unit <strong>rusak</strong> dicatat ke stok rusak secara atomik.
        </p>

        {rows.length > 0 ? (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2">Peralatan</th>
                  <th className="px-3 py-2 text-center">Dipinjam</th>
                  <th className="px-3 py-2 text-center">Kembali Baik</th>
                  <th className="px-3 py-2 text-center">Rusak</th>
                  <th className="px-3 py-2">Catatan Kondisi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, idx) => (
                  <tr key={r.detailId}>
                    <td className="px-3 py-2 font-medium text-slate-800">{r.nama}</td>
                    <td className="px-3 py-2 text-center font-semibold">
                      {r.jumlahPinjam} {r.satuan}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        max={r.jumlahPinjam}
                        value={r.jumlahKembaliBaik}
                        onChange={(e) => updateRow(idx, "jumlahKembaliBaik", e.target.value)}
                        className="w-16 rounded-md border border-slate-300 px-2 py-1 text-center text-sm"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        max={r.jumlahPinjam}
                        value={r.jumlahKembaliRusak}
                        onChange={(e) => updateRow(idx, "jumlahKembaliRusak", e.target.value)}
                        className="w-16 rounded-md border border-slate-300 px-2 py-1 text-center text-sm"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={r.catatanKondisi}
                        onChange={(e) => updateRow(idx, "catatanKondisi", e.target.value)}
                        className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            Pengajuan ini hanya meminjam ruangan (tanpa peralatan tambahan). Konfirmasi untuk menyelesaikan
            peminjaman ruangan.
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Petugas Penerima</label>
            <input
              type="text"
              value={aktor}
              onChange={(e) => setAktor(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Catatan Akhir</label>
            <input
              type="text"
              value={catatanAdmin}
              onChange={(e) => setCatatanAdmin(e.target.value)}
              placeholder="Contoh: Kunci aula & seluruh peralatan lengkap"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {localError && <p className="mt-3 text-xs font-medium text-rose-600">{localError}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? "Menyimpan..." : "Simpan & Selesaikan"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
