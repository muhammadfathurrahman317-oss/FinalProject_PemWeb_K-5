export function Pagination({ pagination, onPageChange, onLimitChange }) {
  if (!pagination) return null;
  const { page, limit, total, totalPages } = pagination;
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  const pages = [];
  for (let p = 1; p <= totalPages; p += 1) {
    pages.push(p);
  }

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E6E6E2] bg-[#F7F7F5] px-4 py-3 sm:flex-row">
      <div className="flex items-center gap-3 text-xs text-[#52525B]">
        <span>
          Menampilkan <strong className="font-mono-num text-[#141416]">{start}–{end}</strong> dari{" "}
          <strong className="font-mono-num text-[#141416]">{total}</strong> data
        </span>
        {onLimitChange && (
          <select
            aria-label="Jumlah data per halaman"
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="font-mono-num rounded-md border border-[#E6E6E2] bg-white px-2 py-1 text-xs font-medium text-[#141416]"
          >
            <option value={5}>5 / hal</option>
            <option value={10}>10 / hal</option>
            <option value={20}>20 / hal</option>
          </select>
        )}
      </div>

      <nav aria-label="Navigasi halaman" className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-md border border-[#E6E6E2] bg-white px-2.5 py-1 text-xs font-medium text-[#141416] hover:bg-[#EFEFED] disabled:cursor-not-allowed disabled:opacity-45"
        >
          Sebelumnya
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            aria-current={p === page ? "page" : undefined}
            onClick={() => onPageChange(p)}
            className={`font-mono-num min-w-7 rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
              p === page
                ? "bg-[#141416] text-white"
                : "border border-[#E6E6E2] bg-white text-[#52525B] hover:bg-[#EFEFED] hover:text-[#141416]"
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-md border border-[#E6E6E2] bg-white px-2.5 py-1 text-xs font-medium text-[#141416] hover:bg-[#EFEFED] disabled:cursor-not-allowed disabled:opacity-45"
        >
          Berikutnya
        </button>
      </nav>
    </div>
  );
}
