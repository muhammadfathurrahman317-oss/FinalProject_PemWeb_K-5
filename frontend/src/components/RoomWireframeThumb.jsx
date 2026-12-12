export function RoomWireframeThumb({ tipe = "AULA", ok = true }) {
  const accentBar = ok ? "bg-[#141416]" : "bg-[#B91C1C]";
  const secondWidth =
    tipe === "AUDITORIUM"
      ? "w-4/5"
      : tipe === "RUANG_SIDANG"
        ? "w-1/2"
        : tipe === "SEMINAR"
          ? "w-2/3"
          : "w-3/4";

  return (
    <div
      className="flex h-14 w-28 shrink-0 flex-col justify-between rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-2.5"
      aria-hidden="true"
    >
      <span className={`h-1.5 w-12 rounded-xs ${accentBar}`} />
      <div className="space-y-1">
        <span className="block h-1 w-full rounded-xs bg-[#D4D4CE]" />
        <span className={`block h-1 ${secondWidth} rounded-xs bg-[#E6E6E2]`} />
        <span className="block h-1 w-2/5 rounded-xs bg-[#E6E6E2]" />
      </div>
    </div>
  );
}
