import { useEffect, useId, useRef, useState } from "react";

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Konfirmasi",
  confirmVariant = "primary",
  requireNote = false,
  showNote = true,
  noteLabel = "Catatan Petugas BMA",
  notePlaceholder = "Tuliskan alasan atau catatan verifikasi...",
  loading = false,
  onClose,
  onConfirm,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const noteId = useId();
  const actorId = useId();
  const [note, setNote] = useState("");
  const [aktor, setAktor] = useState("Petugas BMA");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setNote("");
      setAktor("Petugas BMA");
      setLocalError("");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleBackdropClick(e) {
    if (e.target === dialogRef.current && !loading) {
      onClose();
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (requireNote && !note.trim()) {
      setLocalError("Alasan/catatan wajib diisi untuk melanjutkan tindakan ini.");
      return;
    }
    setLocalError("");
    onConfirm({ catatanAdmin: note.trim(), aktor: aktor.trim() || "Petugas BMA" });
  }

  const buttonClass =
    confirmVariant === "danger"
      ? "bg-rose-600 hover:bg-rose-700 text-white"
      : confirmVariant === "success"
        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
        : "bg-blue-700 hover:bg-blue-800 text-white";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (loading) {
          e.preventDefault();
        } else {
          onClose();
        }
      }}
      onClick={handleBackdropClick}
      className="m-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
    >
      <form onSubmit={handleSubmit} className="p-6">
        <h3 id={titleId} className="text-lg font-bold text-slate-900">
          {title}
        </h3>
        {description && <p className="mt-2 text-sm text-slate-600">{description}</p>}

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor={actorId} className="block text-xs font-semibold text-slate-700">
              Nama Petugas / Aktor
            </label>
            <input
              id={actorId}
              type="text"
              value={aktor}
              onChange={(e) => setAktor(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          {showNote && (
            <div>
              <label htmlFor={noteId} className="block text-xs font-semibold text-slate-700">
                {noteLabel} {requireNote && <span className="text-rose-600">*</span>}
              </label>
              <textarea
                id={noteId}
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={notePlaceholder}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          )}

          {localError && <p className="text-xs font-medium text-rose-600">{localError}</p>}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading}
            className={`rounded-lg px-4 py-2 text-sm font-semibold shadow-xs disabled:opacity-50 ${buttonClass}`}
          >
            {loading ? "Memproses..." : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
