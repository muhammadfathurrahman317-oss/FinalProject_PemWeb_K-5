import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch, apiUpload } from "../api/client.js";
import { AlertStrip } from "../components/AlertStrip.jsx";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { LoadingState } from "../components/LoadingState.jsx";
import {
  formatFileSize,
  getTipePeminjaman,
  TIPE_RUANGAN_LABEL,
  toDatetimeLocalValue,
} from "../utils/format.js";

const TIPE_OPTIONS = [
  {
    value: "RUANGAN_DAN_PERALATAN",
    label: "Ruangan & Peralatan",
    desc: "Pinjam ruangan sekaligus sarpras pendukung",
  },
  {
    value: "RUANGAN_SAJA",
    label: "Ruangan Saja",
    desc: "Reservasi ruangan tanpa peralatan tambahan",
  },
  {
    value: "PERALATAN_SAJA",
    label: "Peralatan Saja",
    desc: "Pinjam peralatan gudang untuk lokasi eksternal",
  },
];

function defaultTimes() {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start.getTime() + 3 * 60 * 60 * 1000);
  return {
    waktuMulai: toDatetimeLocalValue(start),
    waktuSelesai: toDatetimeLocalValue(end),
  };
}

export function PeminjamanFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const initialTimes = useMemo(() => defaultTimes(), []);

  const [options, setOptions] = useState(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [lockedStatus, setLockedStatus] = useState("");
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    tipePeminjaman: "RUANGAN_DAN_PERALATAN",
    namaKegiatan: "",
    organisasiPemohon: "",
    penanggungJawab: "",
    kontak: "",
    ruanganId: "",
    jumlahPeserta: "",
    waktuMulai: initialTimes.waktuMulai,
    waktuSelesai: initialTimes.waktuSelesai,
    dokumenNama: "",
    dokumenPath: "",
    dokumenUkuran: null,
    items: [],
  });

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      setLoadingInit(true);
      setError("");
      try {
        const opts = await apiFetch("/options");
        if (cancelled) return;
        setOptions(opts);

        if (isEdit) {
          const detailRes = await apiFetch(`/peminjaman/${id}`);
          if (cancelled) return;
          const p = detailRes.data;
          if (p.status !== "DIAJUKAN") {
            setLockedStatus(p.status);
          }
          setForm({
            tipePeminjaman: getTipePeminjaman(p),
            namaKegiatan: p.namaKegiatan || "",
            organisasiPemohon: p.organisasiPemohon || "",
            penanggungJawab: p.penanggungJawab || "",
            kontak: p.kontak || "",
            ruanganId: p.ruanganId ? String(p.ruanganId) : "",
            jumlahPeserta: p.jumlahPeserta ? String(p.jumlahPeserta) : "",
            waktuMulai: toDatetimeLocalValue(p.waktuMulai),
            waktuSelesai: toDatetimeLocalValue(p.waktuSelesai),
            dokumenNama: p.dokumenNama || "",
            dokumenPath: p.dokumenPath || "",
            dokumenUkuran: p.dokumenUkuran || null,
            items: (p.detailPeminjamans || []).map((d) => ({
              peralatanId: String(d.peralatanId),
              jumlahPinjam: String(d.jumlahPinjam),
            })),
          });
        } else {
          const firstAvailable = (opts?.ruangans || []).find(
            (r) => r.statusOperasional === "TERSEDIA"
          );
          const firstEquip = (opts?.peralatans || [])[0];
          setForm((prev) => ({
            ...prev,
            ruanganId: firstAvailable ? String(firstAvailable.id) : "",
            items: firstEquip ? [{ peralatanId: String(firstEquip.id), jumlahPinjam: "1" }] : [],
          }));
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoadingInit(false);
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  const needRoom = form.tipePeminjaman !== "PERALATAN_SAJA";
  const needEquip = form.tipePeminjaman !== "RUANGAN_SAJA";

  const selectedRoom = useMemo(
    () => (options?.ruangans || []).find((r) => String(r.id) === String(form.ruanganId)) || null,
    [options, form.ruanganId]
  );

  const peralatanMap = useMemo(() => {
    const map = new Map();
    for (const eq of options?.peralatans || []) {
      map.set(String(eq.id), eq);
    }
    return map;
  }, [options]);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  function handleTipeChange(nextTipe) {
    setForm((prev) => {
      const next = { ...prev, tipePeminjaman: nextTipe };
      if (nextTipe === "PERALATAN_SAJA") {
        next.ruanganId = "";
        next.jumlahPeserta = "";
      } else if (!next.ruanganId) {
        const firstAvailable = (options?.ruangans || []).find(
          (r) => r.statusOperasional === "TERSEDIA"
        );
        if (firstAvailable) next.ruanganId = String(firstAvailable.id);
      }
      if (nextTipe === "RUANGAN_SAJA") {
        next.items = [];
      } else if (next.items.length === 0 && (options?.peralatans || []).length > 0) {
        const firstEq = options.peralatans[0];
        next.items = [{ peralatanId: String(firstEq.id), jumlahPinjam: "1" }];
      }
      return next;
    });
    setFieldErrors({});
  }

  function addItemRow() {
    const used = new Set(form.items.map((it) => String(it.peralatanId)));
    const candidate = (options?.peralatans || []).find((eq) => !used.has(String(eq.id)));
    if (!candidate) return;
    setField("items", [...form.items, { peralatanId: String(candidate.id), jumlahPinjam: "1" }]);
  }

  function updateItemRow(idx, patch) {
    const next = form.items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    setField("items", next);
  }

  function removeItemRow(idx) {
    setField(
      "items",
      form.items.filter((_, i) => i !== idx)
    );
  }

  // Live pre-validation checklist
  const checks = useMemo(() => {
    const startMs = form.waktuMulai ? new Date(form.waktuMulai).getTime() : NaN;
    const endMs = form.waktuSelesai ? new Date(form.waktuSelesai).getTime() : NaN;
    const identityOk =
      form.namaKegiatan.trim().length >= 3 &&
      form.organisasiPemohon.trim().length >= 2 &&
      form.penanggungJawab.trim().length >= 2 &&
      form.kontak.trim().length >= 6;
    const scheduleOk = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs;

    let roomOk = true;
    let roomDetail = "Tidak memerlukan ruangan";
    if (needRoom) {
      if (!selectedRoom) {
        roomOk = false;
        roomDetail = "Pilih ruangan terlebih dahulu";
      } else if (selectedRoom.statusOperasional !== "TERSEDIA") {
        roomOk = false;
        roomDetail = `${selectedRoom.nama} sedang ${selectedRoom.statusOperasional}`;
      } else if (form.jumlahPeserta && Number(form.jumlahPeserta) > selectedRoom.kapasitas) {
        roomOk = false;
        roomDetail = `Peserta (${form.jumlahPeserta}) melebihi kapasitas (${selectedRoom.kapasitas})`;
      } else {
        roomDetail = `${selectedRoom.kodeRuangan} siap (kapasitas ${selectedRoom.kapasitas})`;
      }
    }

    let equipOk = true;
    let equipDetail = "Tanpa peralatan tambahan";
    if (needEquip) {
      if (form.items.length === 0) {
        equipOk = false;
        equipDetail = "Tambahkan minimal 1 item peralatan";
      } else {
        const short = form.items.find((it) => {
          const eq = peralatanMap.get(String(it.peralatanId));
          return eq && Number(it.jumlahPinjam) > eq.stokTersedia;
        });
        if (short) {
          const eq = peralatanMap.get(String(short.peralatanId));
          equipOk = false;
          equipDetail = `${eq.nama} diminta ${short.jumlahPinjam} > stok ${eq.stokTersedia}`;
        } else {
          equipDetail = `${form.items.length} jenis peralatan stok mencukupi`;
        }
      }
    }

    return [
      { label: "Identitas & Kontak Pemohon", ok: identityOk, detail: identityOk ? "Lengkap" : "Lengkapi field wajib" },
      { label: "Rentang Waktu Kegiatan", ok: scheduleOk, detail: scheduleOk ? "Waktu selesai > mulai" : "Periksa jam mulai/selesai" },
      { label: "Kapasitas & Status Ruangan", ok: roomOk, detail: roomDetail },
      { label: "Kecukupan Stok Peralatan", ok: equipOk, detail: equipDetail },
      {
        label: "Dokumen Pendukung (PDF)",
        ok: Boolean(form.dokumenPath),
        optional: true,
        detail: form.dokumenPath
          ? `${form.dokumenNama} (${formatFileSize(form.dokumenUkuran)})`
          : "Opsional — surat permohonan / proposal PDF",
      },
    ];
  }, [form, needRoom, needEquip, selectedRoom, peralatanMap]);

  async function handlePdfSelected(file) {
    if (!file) return;
    setPdfError("");

    const isPdfName = String(file.name || "").toLowerCase().endsWith(".pdf");
    const isPdfMime = file.type === "application/pdf";
    if (!isPdfName && !isPdfMime) {
      setPdfError("Format file tidak valid. Harap pilih dokumen PDF (.pdf).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPdfError("Ukuran file PDF maksimal 5 MB.");
      return;
    }

    setUploadingPdf(true);
    try {
      const fd = new FormData();
      fd.append("dokumen", file);
      const res = await apiUpload("/peminjaman/upload-dokumen", fd);
      setForm((prev) => ({
        ...prev,
        dokumenNama: res.data.dokumenNama,
        dokumenPath: res.data.dokumenPath,
        dokumenUkuran: res.data.dokumenUkuran,
      }));
    } catch (err) {
      setPdfError(err.message);
    } finally {
      setUploadingPdf(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function clearPdf() {
    setPdfError("");
    setForm((prev) => ({
      ...prev,
      dokumenNama: "",
      dokumenPath: "",
      dokumenUkuran: null,
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setFieldErrors({});

    try {
      const payload = {
        namaKegiatan: form.namaKegiatan.trim(),
        organisasiPemohon: form.organisasiPemohon.trim(),
        penanggungJawab: form.penanggungJawab.trim(),
        kontak: form.kontak.trim(),
        ruanganId: needRoom && form.ruanganId ? Number(form.ruanganId) : null,
        jumlahPeserta: needRoom && form.jumlahPeserta ? Number(form.jumlahPeserta) : null,
        waktuMulai: new Date(form.waktuMulai).toISOString(),
        waktuSelesai: new Date(form.waktuSelesai).toISOString(),
        dokumenNama: form.dokumenNama || null,
        dokumenPath: form.dokumenPath || null,
        dokumenUkuran: form.dokumenUkuran || null,
        items: needEquip
          ? form.items.map((it) => ({
              peralatanId: Number(it.peralatanId),
              jumlahPinjam: Number(it.jumlahPinjam),
            }))
          : [],
      };

      const res = await apiFetch(isEdit ? `/peminjaman/${id}` : "/peminjaman", {
        method: isEdit ? "PUT" : "POST",
        body: payload,
      });

      navigate(`/peminjaman/${res.data.id}`);
    } catch (err) {
      setError(err.message);
      if (err.fieldErrors && typeof err.fieldErrors === "object") {
        setFieldErrors(err.fieldErrors);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingInit) {
    return <LoadingState message="Memuat formulir dan opsi aset BMA..." />;
  }

  const allAvailableEquipCount = (options?.peralatans || []).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">
            {isEdit ? "Ubah Pengajuan Peminjaman" : "Ajukan Peminjaman Ruangan & Sarpras"}
          </h1>
          <p className="mt-1 text-[13px] text-[#52525B]">
            Pengajuan baru masuk sebagai <span className="font-mono-num font-semibold">DIAJUKAN</span>.
            Stok gudang baru dipotong saat Petugas BMA menyetujui transaksi.
          </p>
        </div>
        <Link
          to={isEdit ? `/peminjaman/${id}` : "/peminjaman"}
          className="rounded-lg border border-[#E6E6E2] bg-white px-3 py-2 text-xs font-medium text-[#141416] hover:bg-[#F7F7F5]"
        >
          ← Kembali
        </Link>
      </div>

      {lockedStatus && (
        <AlertStrip type="warning" title={`Pengajuan Berstatus ${lockedStatus}`}>
          Hanya pengajuan berstatus <span className="font-mono-num">DIAJUKAN</span> yang dapat
          diedit. Anda masih dapat melihat detail pengajuan ini.
        </AlertStrip>
      )}

      {error && <ErrorAlert message={error} onDismiss={() => setError("")} />}

      <form onSubmit={handleSubmit} className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          {/* Segmented tipe */}
          <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
              1. Jenis Kebutuhan Aset
            </h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
              {TIPE_OPTIONS.map((opt) => {
                const active = form.tipePeminjaman === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={Boolean(lockedStatus)}
                    onClick={() => handleTipeChange(opt.value)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-[#141416] bg-[#141416] text-white"
                        : "border-[#E6E6E2] bg-[#F7F7F5] text-[#141416] hover:border-[#D4D4CE]"
                    }`}
                  >
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p
                      className={`mt-1 text-[11px] ${
                        active ? "text-[#D4D4D8]" : "text-[#71717A]"
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Identity & schedule */}
          <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
              2. Identitas Kegiatan &amp; Jadwal
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#141416]">
                  Nama Kegiatan *
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(lockedStatus)}
                  value={form.namaKegiatan}
                  onChange={(e) => setField("namaKegiatan", e.target.value)}
                  placeholder="Contoh: Seminar Nasional Teknologi Web 2026"
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-2 text-xs text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
                />
                {fieldErrors.namaKegiatan && (
                  <p className="mt-1 text-[11px] text-[#B91C1C]">{fieldErrors.namaKegiatan}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141416]">
                  Organisasi / Unit Pemohon *
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(lockedStatus)}
                  value={form.organisasiPemohon}
                  onChange={(e) => setField("organisasiPemohon", e.target.value)}
                  placeholder="Contoh: HIMATEKKOM ITS"
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-2 text-xs text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
                />
                {fieldErrors.organisasiPemohon && (
                  <p className="mt-1 text-[11px] text-[#B91C1C]">{fieldErrors.organisasiPemohon}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141416]">
                  Penanggung Jawab *
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(lockedStatus)}
                  value={form.penanggungJawab}
                  onChange={(e) => setField("penanggungJawab", e.target.value)}
                  placeholder="Nama lengkap penanggung jawab"
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-2 text-xs text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
                />
                {fieldErrors.penanggungJawab && (
                  <p className="mt-1 text-[11px] text-[#B91C1C]">{fieldErrors.penanggungJawab}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141416]">
                  Kontak (WhatsApp / Telepon) *
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(lockedStatus)}
                  value={form.kontak}
                  onChange={(e) => setField("kontak", e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-2 text-xs text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
                />
                {fieldErrors.kontak && (
                  <p className="mt-1 text-[11px] text-[#B91C1C]">{fieldErrors.kontak}</p>
                )}
              </div>

              <div className="hidden sm:block" />

              <div>
                <label className="block text-xs font-medium text-[#141416]">
                  Waktu Mulai *
                </label>
                <input
                  type="datetime-local"
                  required
                  disabled={Boolean(lockedStatus)}
                  value={form.waktuMulai}
                  onChange={(e) => setField("waktuMulai", e.target.value)}
                  className="font-mono-num mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-2 text-xs text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
                />
                {fieldErrors.waktuMulai && (
                  <p className="mt-1 text-[11px] text-[#B91C1C]">{fieldErrors.waktuMulai}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141416]">
                  Waktu Selesai *
                </label>
                <input
                  type="datetime-local"
                  required
                  disabled={Boolean(lockedStatus)}
                  value={form.waktuSelesai}
                  onChange={(e) => setField("waktuSelesai", e.target.value)}
                  className="font-mono-num mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-2 text-xs text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
                />
                {fieldErrors.waktuSelesai && (
                  <p className="mt-1 text-[11px] text-[#B91C1C]">{fieldErrors.waktuSelesai}</p>
                )}
              </div>
            </div>
          </section>

          {/* Lapisan 1: Room */}
          {needRoom && (
            <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                3. Lapisan Ruangan
              </h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#141416]">
                    Pilih Ruangan *
                  </label>
                  <select
                    required={needRoom}
                    disabled={Boolean(lockedStatus)}
                    value={form.ruanganId}
                    onChange={(e) => setField("ruanganId", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-2 text-xs text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
                  >
                    <option value="">-- Pilih Ruangan --</option>
                    {(options?.ruangans || []).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.kodeRuangan} — {r.nama} ({TIPE_RUANGAN_LABEL[r.tipe] || r.tipe}, kap.{" "}
                        {r.kapasitas})
                        {r.statusOperasional !== "TERSEDIA" ? ` [${r.statusOperasional}]` : ""}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.ruanganId && (
                    <p className="mt-1 text-[11px] text-[#B91C1C]">{fieldErrors.ruanganId}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#141416]">
                    Estimasi Peserta
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={Boolean(lockedStatus)}
                    value={form.jumlahPeserta}
                    onChange={(e) => setField("jumlahPeserta", e.target.value)}
                    placeholder={selectedRoom ? `Maks ${selectedRoom.kapasitas}` : "Jumlah orang"}
                    className="font-mono-num mt-1 w-full rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-2 text-xs text-[#141416] focus:border-[#141416] focus:bg-white focus:outline-none"
                  />
                  {fieldErrors.jumlahPeserta && (
                    <p className="mt-1 text-[11px] text-[#B91C1C]">{fieldErrors.jumlahPeserta}</p>
                  )}
                </div>
              </div>

              {selectedRoom && (
                <div className="mt-3 rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-3 text-xs text-[#52525B]">
                  <span className="font-semibold text-[#141416]">{selectedRoom.nama}</span> •{" "}
                  {selectedRoom.gedung} • Kapasitas{" "}
                  <span className="font-mono-num font-semibold text-[#141416]">
                    {selectedRoom.kapasitas}
                  </span>{" "}
                  orang • Status:{" "}
                  <span className="font-mono-num font-semibold text-[#141416]">
                    {selectedRoom.statusOperasional}
                  </span>
                </div>
              )}
            </section>
          )}

          {/* Lapisan 2: Equipment */}
          {needEquip && (
            <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                    {needRoom ? "4." : "3."} Lapisan Peralatan (Line Items)
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#71717A]">
                    Setiap barang hanya dapat dipilih satu kali per pengajuan.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(lockedStatus) || form.items.length >= allAvailableEquipCount}
                  onClick={addItemRow}
                  className="rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-3 py-1.5 text-xs font-medium text-[#141416] hover:bg-[#EFEFEA] disabled:opacity-40"
                >
                  + Tambah Alat
                </button>
              </div>

              {fieldErrors.items && (
                <p className="mt-2 text-[11px] text-[#B91C1C]">{fieldErrors.items}</p>
              )}

              <div className="mt-3 space-y-2.5">
                {form.items.map((item, idx) => {
                  const usedByOthers = new Set(
                    form.items
                      .filter((_, i) => i !== idx)
                      .map((it) => String(it.peralatanId))
                  );
                  const selectedEq = peralatanMap.get(String(item.peralatanId));
                  const exceeds =
                    selectedEq && Number(item.jumlahPinjam) > selectedEq.stokTersedia;

                  return (
                    <div
                      key={`${idx}-${item.peralatanId}`}
                      className="grid gap-2.5 rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-3 sm:grid-cols-[1fr_110px_auto] sm:items-center"
                    >
                      <div>
                        <select
                          aria-label={`Peralatan baris ${idx + 1}`}
                          disabled={Boolean(lockedStatus)}
                          value={item.peralatanId}
                          onChange={(e) => updateItemRow(idx, { peralatanId: e.target.value })}
                          className="w-full rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-xs text-[#141416]"
                        >
                          {(options?.peralatans || [])
                            .filter(
                              (eq) =>
                                String(eq.id) === String(item.peralatanId) ||
                                !usedByOthers.has(String(eq.id))
                            )
                            .map((eq) => (
                              <option key={eq.id} value={eq.id}>
                                {eq.kodeAlat} — {eq.nama} (tersedia: {eq.stokTersedia} {eq.satuan})
                              </option>
                            ))}
                        </select>
                        {selectedEq && (
                          <p className="mt-1 text-[11px] text-[#71717A]">
                            Lokasi: {selectedEq.lokasiGudang || "Gudang BMA"} •{" "}
                            <span className={exceeds ? "font-semibold text-[#B91C1C]" : ""}>
                              Stok siap: {selectedEq.stokTersedia} {selectedEq.satuan}
                            </span>
                          </p>
                        )}
                      </div>

                      <div>
                        <input
                          type="number"
                          min={1}
                          required
                          disabled={Boolean(lockedStatus)}
                          aria-label={`Jumlah pinjam baris ${idx + 1}`}
                          value={item.jumlahPinjam}
                          onChange={(e) => updateItemRow(idx, { jumlahPinjam: e.target.value })}
                          className={`font-mono-num w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-[#141416] ${
                            exceeds ? "border-[#B91C1C]" : "border-[#E6E6E2]"
                          }`}
                        />
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(lockedStatus) || form.items.length <= 1}
                        onClick={() => removeItemRow(idx)}
                        className="rounded-lg border border-[#E6E6E2] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#52525B] hover:text-[#B91C1C] disabled:opacity-40"
                      >
                        Hapus
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Dokumen Surat Permohonan / Proposal (PDF) */}
          <section className="rounded-xl border border-[#E6E6E2] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  {needRoom && needEquip ? "5." : needRoom || needEquip ? "4." : "3."} Dokumen
                  Surat Permohonan / Proposal (PDF)
                </h2>
                <p className="mt-0.5 text-[11px] text-[#71717A]">
                  Unggah surat permohonan resmi atau proposal kegiatan berformat{" "}
                  <code className="font-mono-num">.pdf</code> (maksimal 5 MB).
                </p>
              </div>
              <span className="font-mono-num rounded border border-[#E6E6E2] bg-[#F7F7F5] px-2 py-0.5 text-[10px] font-medium text-[#52525B]">
                PDF • MAX 5 MB
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              disabled={Boolean(lockedStatus) || uploadingPdf}
              onChange={(e) => handlePdfSelected(e.target.files?.[0])}
              className="sr-only"
              id="dokumen-pdf-input"
            />

            {form.dokumenPath ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num shrink-0 rounded bg-[#141416] px-2 py-0.5 text-[10px] font-semibold text-white">
                      PDF
                    </span>
                    <p className="truncate text-xs font-semibold text-[#141416]">
                      {form.dokumenNama || "surat-permohonan.pdf"}
                    </p>
                  </div>
                  <p className="font-mono-num mt-1 text-[11px] text-[#52525B]">
                    Siap dilampirkan{" "}
                    {form.dokumenUkuran ? `• ${formatFileSize(form.dokumenUkuran)}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`/api/peminjaman/dokumen/${form.dokumenPath}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-[#141416] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#27272A]"
                  >
                    Lihat PDF ↗
                  </a>
                  {!lockedStatus && (
                    <>
                      <label
                        htmlFor="dokumen-pdf-input"
                        className="cursor-pointer rounded-lg border border-[#E6E6E2] bg-white px-3 py-1.5 text-[11px] font-medium text-[#141416] hover:bg-[#EFEFED]"
                      >
                        Ganti
                      </label>
                      <button
                        type="button"
                        onClick={clearPdf}
                        className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-[11px] font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
                      >
                        Hapus
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <label
                htmlFor="dokumen-pdf-input"
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!lockedStatus && !uploadingPdf) setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (!lockedStatus && !uploadingPdf) {
                    handlePdfSelected(e.dataTransfer?.files?.[0]);
                  }
                }}
                className={`mt-3 flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-7 text-center transition ${
                  lockedStatus
                    ? "cursor-not-allowed border-[#E6E6E2] bg-[#F7F7F5] opacity-60"
                    : dragActive
                    ? "cursor-pointer border-[#141416] bg-[#EFEFED]"
                    : "cursor-pointer border-[#D4D4CE] bg-[#F7F7F5] hover:border-[#141416] hover:bg-white"
                }`}
              >
                <span className="font-mono-num rounded-md border border-[#E6E6E2] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#141416]">
                  {uploadingPdf ? "MENGUNGGAH..." : "PILIH ATAU TARIK FILE PDF"}
                </span>
                <p className="mt-2 text-xs font-medium text-[#141416]">
                  {uploadingPdf
                    ? "Sedang memvalidasi dan menyimpan PDF ke server..."
                    : "Klik untuk memilih file Surat Permohonan / Proposal (.pdf)"}
                </p>
                <p className="mt-0.5 text-[11px] text-[#71717A]">
                  Hanya dokumen PDF valid (%PDF-), ukuran maksimal 5 MB.
                </p>
              </label>
            )}

            {(pdfError || fieldErrors.dokumenPath) && (
              <p className="mt-2 text-[11px] text-[#B91C1C]">
                {pdfError || fieldErrors.dokumenPath}
              </p>
            )}
          </section>
        </div>

        {/* Sticky pre-validation summary */}
        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-xl border border-[#E6E6E2] bg-white p-5">
            <h2 className="text-sm font-semibold text-[#141416]">
              Pra-Validasi Pengiriman
            </h2>
            <p className="mt-1 text-xs text-[#52525B]">
              Pemeriksaan cepat sebelum dikirim ke backend Express + Zod.
            </p>

            <ul className="mt-4 space-y-2.5">
              {checks.map((ck) => (
                <li
                  key={ck.label}
                  className="flex items-start gap-2.5 rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] p-2.5"
                >
                  <span
                    className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                      ck.ok
                        ? "bg-[#15803D] text-white"
                        : ck.optional
                        ? "bg-[#71717A] text-white"
                        : "bg-[#B45309] text-white"
                    }`}
                  >
                    {ck.ok ? "✓" : ck.optional ? "•" : "!"}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#141416]">{ck.label}</p>
                    <p className="text-[11px] text-[#52525B]">{ck.detail}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-4 border-t border-[#E6E6E2] pt-4">
              <div className="flex items-center justify-between text-xs text-[#52525B]">
                <span>Status Awal</span>
                <span className="font-mono-num font-semibold text-[#141416]">DIAJUKAN</span>
              </div>
              <button
                type="submit"
                disabled={submitting || Boolean(lockedStatus)}
                className="mt-3 w-full rounded-lg bg-[#141416] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting
                  ? "Menyimpan Pengajuan..."
                  : isEdit
                  ? "Simpan Perubahan"
                  : "Kirim Pengajuan Peminjaman"}
              </button>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
