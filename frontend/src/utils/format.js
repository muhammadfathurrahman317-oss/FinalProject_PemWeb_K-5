export function formatDateTime(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatTimeShort(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatTimeOnly(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

export function formatDateFull(dateInput) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatMonthYear(year, monthIndex) {
  const date = new Date(year, monthIndex, 1);
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(date);
}

export function toLocalDateKey(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toDatetimeLocalValue(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function formatFileSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 102.4) / 10} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export const TIPE_RUANGAN_LABEL = {
  AULA: "Aula",
  AUDITORIUM: "Auditorium",
  RUANG_SIDANG: "Ruang Sidang",
  SEMINAR: "Ruang Seminar",
};

export const TIPE_PEMINJAMAN_LABEL = {
  RUANGAN_DAN_PERALATAN: "Ruangan + Peralatan",
  RUANGAN_SAJA: "Ruangan Saja",
  PERALATAN_SAJA: "Peralatan Saja",
};

export function getTipePeminjaman(item) {
  const hasRoom = Boolean(item?.ruanganId || item?.ruangan);
  const hasEquip =
    (item?.detailPeminjamans?.length || 0) > 0 ||
    (item?._count?.detailPeminjamans || 0) > 0;
  if (hasRoom && hasEquip) return "RUANGAN_DAN_PERALATAN";
  if (hasRoom) return "RUANGAN_SAJA";
  return "PERALATAN_SAJA";
}

export const STATUS_LABEL = {
  DIAJUKAN: "Pending (Diajukan)",
  DISETUJUI: "Disetujui",
  BERLANGSUNG: "Berlangsung",
  SELESAI: "Selesai",
  DITOLAK: "Ditolak",
  DIBATALKAN: "Dibatalkan",
};
