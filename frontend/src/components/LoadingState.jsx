export function LoadingState({ message = "Memuat data..." }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] px-6 py-14 text-center"
    >
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#D4D4CE] border-t-[#141416]" />
      <p className="mt-3 text-xs font-medium text-[#52525B]">{message}</p>
    </div>
  );
}
