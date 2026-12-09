export function ErrorAlert({ message, details, onDismiss }) {
  if (!message) return null;

  const listDetails = Array.isArray(details) ? details : null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold">{message}</p>
          {listDetails && listDetails.length > 1 && (
            <ul className="list-disc pl-5 text-xs text-rose-800">
              {listDetails.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup pesan error"
            className="rounded-md px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
          >
            Tutup
          </button>
        )}
      </div>
    </div>
  );
}
