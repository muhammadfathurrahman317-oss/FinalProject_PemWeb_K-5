import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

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
  const { user } = useAuth();
  const dialogRef = useRef(null);
  const titleId = useId();
  const noteId = useId();
  const actorId = useId();
  const [note, setNote] = useState("");
  const [aktor, setAktor] = useState(user?.name || "Petugas BMA");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setNote("");
      setAktor(user?.name || "Petugas BMA");
      setLocalError("");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, user]);

  function handleBackdropClick(e) {
    if (e.target === dialogRef.current && !loading) {
      onClose();
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (requireNote && note.trim().length < 3) {
      setLocalError("Alasan/catatan wajib diisi minimal 3 karakter.");
      return;
    }
    setLocalError("");
    onConfirm({ catatanAdmin: note.trim(), aktor: aktor.trim() || "Petugas BMA" });
  }

  const buttonClass =
    confirmVariant === "danger"
      ? "border border-[#FECACA] bg-[#B91C1C] text-white hover:bg-[#991B1B]"
      : "bg-[#141416] text-white hover:bg-[#27272A]";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (loading) e.preventDefault();
        else onClose();
      }}
      onClick={handleBackdropClick}
      className="m-auto w-full max-w-lg rounded-xl border border-[#E6E6E2] bg-white p-0 shadow-xl"
    >
      <form onSubmit={handleSubmit} className="p-6">
        <p className="font-mono-num text-[10px] font-medium uppercase tracking-wider text-[#71717A]">
          KONFIRMASI TRANSAKSI BMA
        </p>
        <h3 id={titleId} className="mt-1 text-base font-semibold text-[#141416]">
          {title}
        </h3>
        {description && <p className="mt-1.5 text-sm text-[#52525B]">{description}</p>}

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor={actorId} className="block text-xs font-semibold text-[#141416]">
              Nama Petugas / Aktor
            </label>
            <input
              id={actorId}
              type="text"
              value={aktor}
              onChange={(e) => setAktor(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-sm text-[#141416]"
            />
          </div>

          {showNote && (
            <div>
              <label htmlFor={noteId} className="block text-xs font-semibold text-[#141416]">
                {noteLabel} {requireNote && <span className="text-[#B91C1C]">*</span>}
              </label>
              <textarea
                id={noteId}
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={notePlaceholder}
                className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-sm text-[#141416]"
              />
            </div>
          )}

          {localError && <p className="text-xs font-medium text-[#B91C1C]">{localError}</p>}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-lg border border-[#E6E6E2] bg-white px-4 py-2 text-xs font-semibold text-[#52525B] hover:bg-[#F7F7F5] disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading}
            className={`rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 ${buttonClass}`}
          >
            {loading ? "Memproses..." : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
