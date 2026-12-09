import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch, buildQueryString } from "../api/client.js";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import {
  TIPE_RUANGAN_LABEL,
  formatDateFull,
  formatMonthYear,
  formatTimeShort,
  toLocalDateKey,
} from "../utils/format.js";

const DAY_HEADERS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function buildCalendarDays(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = firstDay.getDay(); // 0 = Minggu
  const gridStart = new Date(year, monthIndex, 1 - startOffset);

  const days = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    days.push({
      date: d,
      key: toLocalDateKey(d),
      dayNumber: d.getDate(),
      isCurrentMonth: d.getMonth() === monthIndex,
    });
  }
  return days;
}

function getEventDateKeys(event) {
  const start = new Date(event.waktuMulai);
  const end = new Date(event.waktuSelesai);
  const keys = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  let guard = 0;
  while (cursor <= last && guard < 14) {
    keys.push(toLocalDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return keys;
}

export function KalenderPage() {
  const navigate = useNavigate();
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toLocalDateKey(today), [today]);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedKey, setSelectedKey] = useState(todayKey);

  const [options, setOptions] = useState(null);
  const [filters, setFilters] = useState({ ruanganId: "", tipeRuangan: "", search: "" });
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const calendarDays = useMemo(() => buildCalendarDays(viewYear, viewMonth), [viewYear, viewMonth]);

  // Daftar 12 bulan ke depan untuk navigasi cepat
  const upcomingMonths = useMemo(() => {
    const list = [];
    for (let offset = -1; offset <= 11; offset += 1) {
      const d = new Date(today.getFullYear(), today.getMonth() + offset, 1);
      list.push({
        value: `${d.getFullYear()}-${d.getMonth()}`,
        year: d.getFullYear(),
        month: d.getMonth(),
        label: formatMonthYear(d.getFullYear(), d.getMonth()),
      });
    }
    return list;
  }, [today]);

  useEffect(() => {
    apiFetch("/options")
      .then((res) => setOptions(res))
      .catch(() => {});
  }, []);

  const loadCalendarEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const startDate = calendarDays[0].key;
      const endDate = calendarDays[calendarDays.length - 1].key;
      const qs = buildQueryString({
        startDate,
        endDate,
        ruanganId: filters.ruanganId,
        tipeRuangan: filters.tipeRuangan,
        search: filters.search,
      });
      const res = await apiFetch(`/peminjaman/kalender${qs}`);
      setEvents(res.data || []);
    } catch (err) {
      setError(err.message || "Gagal memuat jadwal kalender ketersediaan aset.");
    } finally {
      setLoading(false);
    }
  }, [calendarDays, filters]);

  useEffect(() => {
    loadCalendarEvents();
  }, [loadCalendarEvents]);

  // Kelompokkan event berdasarkan tanggal lokal (YYYY-MM-DD)
  const eventsByDate = useMemo(() => {
    const map = new Map();
    for (const ev of events) {
      for (const key of getEventDateKeys(ev)) {
        const list = map.get(key) || [];
        list.push(ev);
        map.set(key, list);
      }
    }
    return map;
  }, [events]);

  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedKey.split("-").map(Number);
    return new Date(y, m - 1, d);
  }, [selectedKey]);

  const selectedEvents = eventsByDate.get(selectedKey) || [];

  function shiftMonth(delta) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  function jumpToToday() {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedKey(todayKey);
  }

  function handleSelectDay(day) {
    setSelectedKey(day.key);
    if (!day.isCurrentMonth) {
      setViewYear(day.date.getFullYear());
      setViewMonth(day.date.getMonth());
    }
  }

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-gradient-to-r from-blue-950 via-blue-900 to-slate-900 p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-100 ring-1 ring-white/20">
            Biro Manajemen Aset Kampus · Jadwal Terverifikasi
          </span>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight sm:text-3xl">
            Kalender Ketersediaan Ruangan & Aset
          </h1>
          <p className="mt-1.5 text-sm text-blue-100/90">
            Klik tanggal mana pun untuk melihat detail ruangan (Aula, Auditorium, Ruang Sidang) dan
            peralatan yang sedang dipinjam. Hanya peminjaman berstatus{" "}
            <strong className="text-emerald-300">Disetujui / Berlangsung</strong> yang ditampilkan;
            pengajuan <em>Pending</em> atau <em>Ditolak</em> tidak mengunci jadwal.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            to={`/peminjaman/baru?tanggal=${selectedKey}`}
            className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-xs transition hover:bg-emerald-400"
          >
            + Ajukan Peminjaman
          </Link>
          <Link
            to="/admin"
            className="rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/20"
          >
            Panel Approval Admin
          </Link>
        </div>
      </div>

      {/* Navigasi Bulan & Filter Ruangan */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          {/* Navigasi Bulan */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              ← Bulan Lalu
            </button>
            <h2 className="min-w-44 text-center text-base font-bold text-slate-900">
              {formatMonthYear(viewYear, viewMonth)}
            </h2>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Bulan Depan →
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
            >
              Hari Ini
            </button>
            <select
              aria-label="Pilih bulan cepat"
              value={`${viewYear}-${viewMonth}`}
              onChange={(e) => {
                const [y, m] = e.target.value.split("-").map(Number);
                setViewYear(y);
                setViewMonth(m);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
            >
              {upcomingMonths.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Filter Ruangan & Tipe */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter tipe ruangan"
              value={filters.tipeRuangan}
              onChange={(e) => setFilters((f) => ({ ...f, tipeRuangan: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">Semua Tipe Ruangan</option>
              <option value="AUDITORIUM">Auditorium</option>
              <option value="AULA">Aula</option>
              <option value="RUANG_SIDANG">Ruang Sidang</option>
              <option value="SEMINAR">Ruang Seminar</option>
            </select>

            <select
              aria-label="Filter ruangan"
              value={filters.ruanganId}
              onChange={(e) => setFilters((f) => ({ ...f, ruanganId: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">Semua Ruangan & Peralatan</option>
              {(options?.ruangans || []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nama}
                </option>
              ))}
            </select>

            {(filters.ruanganId || filters.tipeRuangan || filters.search) && (
              <button
                type="button"
                onClick={() => setFilters({ ruanganId: "", tipeRuangan: "", search: "" })}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      <ErrorAlert message={error} onDismiss={() => setError("")} />

      {/* Kalender Grid + Panel Detail Tanggal */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Kalender Bulanan */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs lg:col-span-8">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-bold uppercase tracking-wide text-slate-600">
            {DAY_HEADERS.map((dayName, idx) => (
              <div
                key={dayName}
                className={`py-2.5 ${idx === 0 || idx === 6 ? "text-rose-600" : ""}`}
              >
                {dayName}
              </div>
            ))}
          </div>

          {loading ? (
            <div className="p-8">
              <LoadingState message="Memuat jadwal kalender terverifikasi..." />
            </div>
          ) : (
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 border-b border-slate-200">
              {calendarDays.map((day) => {
                const dayEvents = eventsByDate.get(day.key) || [];
                const isToday = day.key === todayKey;
                const isSelected = day.key === selectedKey;
                const isPast = day.key < todayKey;

                return (
                  <button
                    key={day.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectDay(day)}
                    className={`group flex min-h-24 flex-col p-1.5 text-left transition sm:min-h-28 sm:p-2 ${
                      !day.isCurrentMonth
                        ? "bg-slate-50/70 text-slate-400"
                        : isSelected
                          ? "bg-blue-50/80 ring-2 ring-inset ring-blue-600"
                          : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                          isToday
                            ? "bg-blue-700 text-white"
                            : isSelected
                              ? "bg-blue-100 text-blue-900"
                              : isPast
                                ? "text-slate-400"
                                : "text-slate-800"
                        }`}
                      >
                        {day.dayNumber}
                      </span>
                      {dayEvents.length > 0 ? (
                        <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          {dayEvents.length}
                        </span>
                      ) : (
                        !isPast &&
                        day.isCurrentMonth && (
                          <span className="hidden text-[10px] font-medium text-emerald-600 opacity-0 transition group-hover:opacity-100 sm:inline">
                            Kosong
                          </span>
                        )
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-1 flex-col gap-1 overflow-hidden">
                      {dayEvents.slice(0, 2).map((ev) => {
                        const isLive = ev.status === "BERLANGSUNG";
                        return (
                          <div
                            key={ev.id}
                            className={`truncate rounded-md px-1.5 py-0.5 text-[10px] font-semibold leading-tight sm:text-[11px] ${
                              isLive
                                ? "bg-indigo-100 text-indigo-900"
                                : "bg-emerald-100 text-emerald-900"
                            }`}
                            title={`${formatTimeShort(ev.waktuMulai)} - ${
                              ev.ruangan?.nama || "Peralatan Sarpras"
                            }: ${ev.namaKegiatan}`}
                          >
                            <span className="hidden sm:inline">
                              {formatTimeShort(ev.waktuMulai)}{" "}
                            </span>
                            {ev.ruangan ? ev.ruangan.nama : "Peralatan Outdoor"}
                          </div>
                        );
                      })}
                      {dayEvents.length > 2 && (
                        <span className="px-1 text-[10px] font-semibold text-blue-700">
                          +{dayEvents.length - 2} jadwal lagi
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Legenda */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 px-4 py-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Disetujui (Terjadwal)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Sedang Berlangsung
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-700" /> Hari Ini
              </span>
            </div>
            <span className="font-medium text-slate-500">
              Total jadwal tampil bulan ini: <strong className="text-slate-900">{events.length}</strong>
            </span>
          </div>
        </section>

        {/* Panel Detail Tanggal Terpilih */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                  Detail Jadwal Harian
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-slate-900">
                  {formatDateFull(selectedDateObj)}
                </h3>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                  selectedEvents.length > 0
                    ? "bg-emerald-100 text-emerald-900"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {selectedEvents.length} jadwal
              </span>
            </div>

            {selectedEvents.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/60 p-5 text-center">
                <p className="text-sm font-bold text-emerald-900">
                  Semua Ruangan & Aset Tersedia
                </p>
                <p className="mt-1 text-xs text-emerald-800/80">
                  Belum ada peminjaman berstatus Disetujui pada tanggal ini. Pengajuan yang ditolak
                  atau masih pending tidak menutup ketersediaan slot.
                </p>
              </div>
            ) : (
              <ul className="mt-4 max-h-[540px] space-y-3 overflow-y-auto pr-0.5">
                {selectedEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-blue-300 hover:bg-blue-50/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-blue-800">
                        {ev.kodeBooking}
                      </span>
                      <StatusBadge status={ev.status} />
                    </div>

                    <h4 className="mt-1.5 text-sm font-bold text-slate-900">{ev.namaKegiatan}</h4>

                    <div className="mt-2 space-y-1 text-xs text-slate-600">
                      <p>
                        <strong className="text-slate-800">Waktu:</strong>{" "}
                        {formatTimeShort(ev.waktuMulai)} – {formatTimeShort(ev.waktuSelesai)} WIB
                      </p>
                      <p>
                        <strong className="text-slate-800">Ruangan:</strong>{" "}
                        {ev.ruangan
                          ? `${ev.ruangan.nama} (${TIPE_RUANGAN_LABEL[ev.ruangan.tipe] || ev.ruangan.tipe} · ${ev.ruangan.gedung})`
                          : "Tanpa Ruangan (Peralatan Outdoor)"}
                      </p>
                      <p>
                        <strong className="text-slate-800">Peminjam:</strong> {ev.penanggungJawab} —{" "}
                        {ev.organisasiPemohon}
                      </p>
                      <p>
                        <strong className="text-slate-800">Peserta:</strong> {ev.jumlahPeserta} orang
                      </p>
                    </div>

                    {ev.detailPeminjamans?.length > 0 && (
                      <div className="mt-2.5 border-t border-slate-200/80 pt-2">
                        <p className="text-[11px] font-semibold text-slate-500">
                          Aset / Peralatan Dipinjam:
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {ev.detailPeminjamans.map((d) => (
                            <span
                              key={d.id}
                              className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200"
                            >
                              {d.peralatan?.nama} ({d.jumlahPinjam} {d.peralatan?.satuan})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-3 flex justify-end">
                      <Link
                        to={`/peminjaman/${ev.id}`}
                        className="text-xs font-semibold text-blue-700 hover:underline"
                      >
                        Lihat Detail Lengkap →
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              onClick={() => navigate(`/peminjaman/baru?tanggal=${selectedKey}`)}
              className="mt-5 w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-800"
            >
              + Ajukan Peminjaman di Tanggal Ini
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
