const DEFAULT_SPARK = [42, 65, 92, 54, 78];

export function TactileKpiCard({
  label,
  value,
  sublabel,
  delta,
  deltaTone = "neutral",
  variant = "light",
  spark = DEFAULT_SPARK,
}) {
  if (variant === "dark") {
    return (
      <div className="flex flex-col justify-between rounded-xl bg-[#141416] p-4.5 text-white">
        <p className="font-mono-num text-[11px] font-medium tracking-wider text-[#A1A1AA] uppercase">
          {label}
        </p>
        <div className="mt-2.5 flex items-end justify-between gap-3">
          <p className="font-mono-num text-[28px] leading-none font-bold tracking-tight text-white">
            {value}
          </p>
          <div className="flex h-6 items-end gap-[3px]" aria-hidden="true">
            {spark.map((pct, i) => (
              <span
                key={i}
                style={{ height: `${Math.max(25, Math.min(100, pct))}%` }}
                className={`w-[3px] rounded-xs ${
                  i === 2 ? "bg-white" : i === 4 ? "bg-[#A1A1AA]" : "bg-[#3F3F46]"
                }`}
              />
            ))}
          </div>
        </div>
        <p className="mt-3 text-[11px] text-[#A1A1AA]">{sublabel}</p>
      </div>
    );
  }

  const deltaClass =
    deltaTone === "positive"
      ? "text-[#15803D]"
      : deltaTone === "warning"
        ? "text-[#B45309]"
        : deltaTone === "danger"
          ? "text-[#B91C1C]"
          : "text-[#52525B]";

  return (
    <div className="rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-1">
      <div className="rounded-lg border border-[#E6E6E2] bg-white px-4 py-3.5">
        <p className="font-mono-num text-[11px] font-medium tracking-wider text-[#71717A] uppercase">
          {label}
        </p>
        <div className="mt-2 flex items-end justify-between gap-3">
          <p className="font-mono-num text-[26px] leading-none font-bold tracking-tight text-[#141416]">
            {value}
          </p>
          <div className="flex h-6 items-end gap-[3px]" aria-hidden="true">
            {spark.map((pct, i) => (
              <span
                key={i}
                style={{ height: `${Math.max(25, Math.min(100, pct))}%` }}
                className={`w-[3px] rounded-xs ${i === 2 ? "bg-[#141416]" : "bg-[#D4D4CE]"}`}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px]">
        <span className="truncate text-[#71717A]">{sublabel}</span>
        {delta && <span className={`font-mono-num shrink-0 font-semibold ${deltaClass}`}>{delta}</span>}
      </div>
    </div>
  );
}
