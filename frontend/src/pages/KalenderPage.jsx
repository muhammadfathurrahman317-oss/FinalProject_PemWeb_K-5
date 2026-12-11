import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, buildQueryString } from "../api/client.js";
import { AlertStrip } from "../components/AlertStrip.jsx";
import { EmptyState } from "../components/EmptyState.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import {
  formatDateFull,
  formatMonthYear,
  formatTimeShort,
  TIPE_RUANGAN_LABEL,
  toLocalDateKey,
} from "../utils/format.js";

const DAY_HEADERS = ["SEN", "SEL", "RAB", "KAM", "JUM", "SAB", "MIN"];
const SHORT_DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function buildCalendarCells(year, month) {
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);
  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    cells.push({
      date: d,
      key: toLocalDateKey(d),
      isCurrentMonth: d.getMonth() === month,
    });
  }
  return cells;
}

export function KalenderPage() {
  const [cursor, setCursor] = useState(() => new Date(2026, 11, 10));
  const [selectedDateKey, setSelectedDateKey] = useState(() => toLocalDateKey(new Date(2026, 11, 10)));
  const [filters, setFilters] = useState({ ruanganId: "", tipeRuangan: "", search: "" });
  const [options, setOptions] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  useEffect(() => {
    apiFetch("/options")
      .then((res) => setOptions(res))
      .catch(() => {});
  }, []);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const start = toLocalDateKey(new Date(year, month, 1));
      const end = toLocalDateKey(new Date(year, month + 1, 0));
      const qs = buildQueryString({
        startDate: start,
        endDate: end,
        ruanganId: filters.ruanganId,
        tipeRuangan: filters.tipeRuangan,
        search: filters.search,
      });
      const res = await apiFetch(`/peminjaman/kalender${qs}`);
      setEvents(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [year, month, filters]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const cells = buildCalendarCells(year, month);
  const eventsByDate = {};
  for (const ev of events) {
    const startD = new Date(ev.waktuMulai);
    const endD = new Date(ev.waktuSelesai);
    const cursorDay = new Date(startD.getFullYear(), startD.getMonth(), startD.getDate());
    const lastDay = new Date(endD.getFullYear(), endD.getMonth(), endD.getDate());
    while (cursorDay <= lastDay) {
      const k = toLocalDateKey(cursorDay);
      if (!eventsByDate[k]) eventsByDate[k] = [];
      eventsByDate[k].push(ev);
      cursorDay.setDate(cursorDay.getDate() + 1);
    }
  }

  const selectedDateObj = new Date(`${selectedDateKey}T00:00:00`);
  const weekStripDays = Array.from({ length: 5 }).map((_, idx) => {
    const d = new Date(selectedDateObj);
    d.setDate(selectedDateObj.getDate() - 2 + idx);
    return {
      key: toLocalDateKey(d),
      dayLabel: SHORT_DAYS[d.getDay()],
      dateNum: String(d.getDate()).padStart(2, "0"),
    };
  });

  const selectedEvents = eventsByDate[selectedDateKey] || [];
  const todayKey = toLocalDateKey(new Date());

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">
            Kalender Ketersediaan Ruangan &amp; Sarpras
          </h1>
          <p className="mt-1 text-[13px] text-[#52525B]">
            Menampilkan jadwal terkunci (<strong>DISETUJUI</strong> &amp;{" "}
            <strong>BERLANGSUNG</strong>). Pengajuan Pending/Ditolak tidak mengunci slot.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <StatusBadge status="DISETUJUI" />
          <StatusBadge status="BERLANGSUNG" />
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-2.5 rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-3 sm:grid-cols-3">
        <input
          type="search"
          value={filters.search}
          onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
          placeholder="Cari kegiatan atau kode booking..."
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        />
        <select
          aria-label="Filter Ruangan"
          value={filters.ruanganId}
          onChange={(e) => setFilters((p) => ({ ...p, ruanganId: e.target.value }))}
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        >
          <option value="">Semua Ruangan ({options?.ruangans?.length ?? 8})</option>
          {(options?.ruangans || []).map((r) => (
            <option key={r.id} value={r.id}>
              {r.nama}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter Tipe Ruangan"
          value={filters.tipeRuangan}
          onChange={(e) => setFilters((p) => ({ ...p, tipeRuangan: e.target.value }))}
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
        >
          <option value="">Semua Tipe Ruangan</option>
          {(options?.tipeRuangans || []).map((t) => (
            <option key={t} value={t}>
              {TIPE_RUANGAN_LABEL[t] || t}
            </option>
          ))}
        </select>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError("")} />

      {loading ? (
        <LoadingState message="Memuat kalender ketersediaan..." />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Monthly Grid */}
          <div className="rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-1 lg:col-span-8">
            <div className="rounded-lg border border-[#E6E6E2] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                <h2 className="text-base font-semibold capitalize text-[#141416]">
                  {formatMonthYear(year, month)}
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCursor(new Date(year, month - 1, 1))}
                    className="rounded-md border border-[#E6E6E2] bg-white px-2.5 py-1 text-xs font-medium text-[#141416] hover:bg-[#F7F7F5]"
                  >
                    ← Bulan Lalu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date(2026, 11, 10);
                      setCursor(d);
                      setSelectedDateKey(toLocalDateKey(d));
                    }}
                    className="rounded-md border border-[#E6E6E2] bg-[#F7F7F5] px-2.5 py-1 text-xs font-semibold text-[#141416] hover:bg-[#EFEFED]"
                  >
                    10 Des 2026
                  </button>
                  <button
                    type="button"
                    onClick={() => setCursor(new Date(year, month + 1, 1))}
                    className="rounded-md border border-[#E6E6E2] bg-white px-2.5 py-1 text-xs font-medium text-[#141416] hover:bg-[#F7F7F5]"
                  >
                    Bulan Depan →
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 pb-2 text-center font-mono-num text-[10px] font-medium text-[#71717A]">
                {DAY_HEADERS.map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {cells.map((cell) => {
                  const dayEvents = eventsByDate[cell.key] || [];
                  const isSelected = cell.key === selectedDateKey;
                  const isToday = cell.key === todayKey;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => setSelectedDateKey(cell.key)}
                      className={`flex min-h-[84px] flex-col rounded-lg border p-1.5 text-left transition-colors ${
                        isSelected
                          ? "border-[#141416] bg-[#F7F7F5]"
                          : cell.isCurrentMonth
                            ? "border-[#E6E6E2] bg-white hover:bg-[#F7F7F5]"
                            : "border-[#F0F0EC] bg-[#F7F7F5]/60 text-[#A1A1AA]"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={`font-mono-num inline-flex h-5 min-w-5 items-center justify-center rounded px-1 text-[11px] font-semibold ${
                            isSelected
                              ? "bg-[#141416] text-white"
                              : isToday
                                ? "border border-[#141416] text-[#141416]"
                                : cell.isCurrentMonth
                                  ? "text-[#141416]"
                                  : "text-[#A1A1AA]"
                          }`}
                        >
                          {cell.date.getDate()}
                        </span>
                        {dayEvents.length > 0 && (
                          <span className="font-mono-num text-[9px] text-[#71717A]">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 w-full space-y-1">
                        {dayEvents.slice(0, 2).map((ev) => {
                          const isLive = ev.status === "BERLANGSUNG";
                          return (
                            <div
                              key={ev.id}
                              className={`flex items-center gap-1 truncate rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                isLive
                                  ? "bg-[#141416] text-white"
                                  : "border border-[#E6E6E2] bg-[#F7F7F5] text-[#141416]"
                              }`}
                            >
                              {!isLive && (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#15803D]" />
                              )}
                              <span className="truncate">{ev.namaKegiatan}</span>
                            </div>
                          );
                        })}
                        {dayEvents.length > 2 && (
                          <p className="font-mono-num px-1 text-[9px] font-medium text-[#52525B]">
                            +{dayEvents.length - 2} lagi
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Skillset Week Strip + Selected Day Agenda */}
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-[#E6E6E2] bg-white p-4">
              <p className="font-mono-num text-[10px] font-medium uppercase tracking-wider text-[#71717A]">
                NAVIGASI HARIAN
              </p>
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {weekStripDays.map((wd) => {
                  const active = wd.key === selectedDateKey;
                  return (
                    <button
                      key={wd.key}
                      type="button"
                      onClick={() => setSelectedDateKey(wd.key)}
                      className={`flex flex-col items-center rounded-full py-2 text-center transition-colors ${
                        active
                          ? "bg-[#141416] text-white"
                          : "bg-[#F7F7F5] text-[#52525B] hover:bg-[#EFEFED]"
                      }`}
                    >
                      <span className="text-[10px] font-medium opacity-75">{wd.dayLabel}</span>
                      <span className="font-mono-num mt-0.5 text-xs font-bold">{wd.dateNum}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#E6E6E2] bg-white p-4">
              <p className="text-sm font-semibold capitalize text-[#141416]">
                {formatDateFull(selectedDateObj)}
              </p>
              <p className="mt-0.5 text-xs text-[#71717A]">
                {selectedEvents.length} jadwal terkunci pada tanggal ini
              </p>

              <div className="mt-3 space-y-2.5">
                {selectedEvents.length === 0 ? (
                  <EmptyState
                    title="Slot Jadwal Kosong"
                    description="Tidak ada peminjaman DISETUJUI/BERLANGSUNG pada tanggal ini."
                  />
                ) : (
                  selectedEvents.map((ev) => (
                    <Link
                      key={ev.id}
                      to={`/peminjaman/${ev.id}`}
                      className="block rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-3 transition-colors hover:border-[#141416] hover:bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-[11px] font-medium text-[#71717A]">
                          {ev.kodeBooking}
                        </span>
                        <StatusBadge status={ev.status} />
                      </div>
                      <p className="mt-1.5 text-xs font-semibold text-[#141416]">
                        {ev.namaKegiatan}
                      </p>
                      <p className="mt-1 text-[11px] text-[#52525B]">
                        {ev.ruangan ? ev.ruangan.nama : "Peralatan Saja"} ·{" "}
                        {formatTimeShort(ev.waktuMulai)}–{formatTimeShort(ev.waktuSelesai)}
                      </p>
                    </Link>
                  ))
                )}
              </div>

              <div className="mt-4">
                <AlertStrip type="info" title="Kebijakan Kalender">
                  Pengajuan berstatus Pending tidak mengunci jadwal sampai disetujui Petugas BMA.
                </AlertStrip>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
