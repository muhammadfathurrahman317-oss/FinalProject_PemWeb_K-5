import { AlertCircleIcon } from "./Icons.jsx";

export function ErrorAlert({ message, details, onDismiss }) {
  if (!message) return null;

  const listDetails = Array.isArray(details)
    ? details
    : Array.isArray(details?.issues)
      ? details.issues
      : null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[#991B1B]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
          <div className="space-y-1">
            <p className="text-xs font-semibold">{message}</p>
            {listDetails && listDetails.length > 1 && (
              <ul className="list-disc pl-4 text-xs text-[#991B1B]/90">
                {listDetails.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup pesan error"
            className="rounded-md px-2 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
          >
            Tutup
          </button>
        )}
      </div>
    </div>
  );
}
