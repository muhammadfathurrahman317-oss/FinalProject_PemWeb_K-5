import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api/client.js";
import { BuildingIcon } from "../components/Icons.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function DotMatrixWing({ side = "left" }) {
  const isRight = side === "right";
  const dots = [];
  const cols = 24;
  const rows = 18;
  for (let c = 0; c < cols; c += 1) {
    const nx = isRight ? (cols - 1 - c) / (cols - 1) : c / (cols - 1);
    const waveTop = 3 + Math.sin(nx * 4.2) * 2.5 + nx * 4.2;
    const waveBot = 15 - Math.cos(nx * 3.1) * 2.2 - nx * 3.5;
    for (let r = 0; r < rows; r += 1) {
      if (r < waveTop || r > waveBot) continue;
      if ((c + r) % 7 === 0 && nx > 0.55) continue;
      if (nx > 0.82 && r % 2 === 1) continue;
      const distCenter = Math.abs(r - 9) / 8;
      const density = (1 - nx * 0.72) * (1 - distCenter * 0.45);
      if (density < 0.16) continue;
      const radius = density > 0.58 ? 2.1 : density > 0.35 ? 1.6 : 1.1;
      const fill =
        density > 0.62
          ? "#141416"
          : density > 0.42
            ? "#52525B"
            : density > 0.25
              ? "#A1A1AA"
              : "#D4D4CE";
      dots.push(
        <circle
          key={`${c}-${r}`}
          cx={c * 14 + 7}
          cy={r * 14 + 7}
          r={radius}
          fill={fill}
        />
      );
    }
  }

  return (
    <svg
      viewBox={`0 0 ${cols * 14} ${rows * 14}`}
      className="h-full w-full select-none"
      aria-hidden="true"
    >
      {dots}
    </svg>
  );
}

export function LandingPage() {
  const { isAdmin } = useAuth();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    let active = true;
    apiFetch("/dashboard")
      .then((res) => {
        if (active) setSummary(res);
      })
      .catch(() => {
        // Fallback tanpa error jika API offline saat preview frontend saja
      });
    return () => {
      active = false;
    };
  }, []);

  const totalRuangan = summary?.kpi?.totalRuangan ?? "—";
  const totalStok = summary?.kpi?.totalStokAlat ?? "—";
  const totalTransaksi = summary?.kpi?.totalPeminjaman ?? "—";

  return (
    <div className="min-h-screen bg-white text-[#141416]">
      {/* Minimal Centered Reboot Header */}
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#141416] text-white">
            <BuildingIcon className="h-4 w-4" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-[#141416]">SIM-BMA</span>
        </Link>

        <nav aria-label="Navigasi landing" className="hidden items-center gap-7 text-[13px] font-medium text-[#52525B] md:flex">
          <Link to="/kalender" className="hover:text-[#141416]">Kalender</Link>
          <Link to="/dashboard" className="hover:text-[#141416]">Dashboard</Link>
          <Link to="/peminjaman" className="hover:text-[#141416]">Pengajuan</Link>
          <Link to="/ruangan" className="hover:text-[#141416]">Ruangan</Link>
          <Link to="/peralatan" className="hover:text-[#141416]">Sarpras</Link>
        </nav>

        <Link
          to="/masuk"
          className="rounded-full bg-[#141416] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
        >
          Masuk Portal
        </Link>
      </header>

      {/* Hero Section with Programmatic Monochrome Dot-Matrix Flanking Artwork */}
      <section className="relative mx-auto max-w-[1440px] overflow-hidden px-6 pt-12 pb-20 sm:pt-16 sm:pb-24">
        <div className="pointer-events-none absolute top-8 left-0 hidden h-[260px] w-[320px] opacity-90 lg:block">
          <DotMatrixWing side="left" />
        </div>
        <div className="pointer-events-none absolute top-8 right-0 hidden h-[260px] w-[320px] opacity-90 lg:block">
          <DotMatrixWing side="right" />
        </div>

        <div className="relative z-10 mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            <span className="block font-medium text-[#A1A1AA]">Menyatukan Penjadwalan</span>
            <span className="mt-1 block text-[#141416]">Ruangan &amp; Sarpras Kampus.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-lg text-[15px] leading-relaxed text-[#71717A]">
            Sistem operasional terpadu Biro Manajemen Aset ITS untuk pengajuan aula, auditorium,
            dan peralatan acara secara transparan tanpa bentrok jadwal.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/peminjaman/baru"
              className="rounded-full bg-[#141416] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
            >
              Mulai Pengajuan →
            </Link>
            <Link
              to="/kalender"
              className="rounded-full border border-[#E6E6E2] bg-white px-5 py-2.5 text-xs font-semibold text-[#141416] transition-colors hover:bg-[#F7F7F5]"
            >
              Lihat Kalender Aktif
            </Link>
          </div>
        </div>
      </section>

      {/* Monochrome Campus Units Strip */}
      <div className="border-y border-[#E6E6E2] bg-white">
        <div className="font-mono-num mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5 text-[11px] font-semibold tracking-widest text-[#71717A]">
          <span>GRAHA ITS</span>
          <span>REKTORAT</span>
          <span>FT-EIC</span>
          <span>STUDENT CENTER</span>
          <span>PASCASARJANA</span>
          <span>LPPM</span>
          <span>SENAT AKADEMIK</span>
          <span>BEM ITS</span>
        </div>
      </div>

      {/* 3 Ruled Architecture Pillars */}
      <section className="mx-auto grid max-w-6xl gap-6 px-6 py-12 md:grid-cols-3">
        {[
          {
            idx: "01 / ANTI-BENTROK 409",
            title: "Validasi Jadwal Atomik",
            desc: "Mencegah double booking untuk ruangan publik kampus dengan penguncian baris dan cek irisan waktu di dalam transaksi database.",
            stat: `${totalRuangan} Ruangan Terdaftar`,
            to: "/kalender",
          },
          {
            idx: "02 / STOK ATOMIK",
            title: "Kontrol Stok Baik & Rusak",
            desc: "Pemotongan stok saat persetujuan dan pencatatan kondisi pengembalian baik vs rusak dengan rollback penuh jika salah satu item kurang.",
            stat: `${totalStok} Unit Sarpras`,
            to: "/peralatan",
          },
          {
            idx: "03 / AUDIT LOG AKTIVITAS",
            title: "Jejak Transaksi Permanen",
            desc: "Setiap perpindahan dari 6 status pengajuan tercatat otomatis beserta aktor dan timestamp di PostgreSQL.",
            stat: `${totalTransaksi} Transaksi Tercatat`,
            to: isAdmin ? "/audit-log" : "/peminjaman",
          },
        ].map((p) => (
          <Link
            key={p.idx}
            to={p.to}
            className="group flex flex-col justify-between rounded-xl border border-[#E6E6E2] bg-[#F7F7F5] p-6 transition-colors hover:border-[#141416] hover:bg-white"
          >
            <div>
              <p className="font-mono-num text-[11px] font-medium text-[#71717A]">{p.idx}</p>
              <h2 className="mt-2 text-base font-semibold text-[#141416]">{p.title}</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[#52525B]">{p.desc}</p>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-[#E6E6E2] pt-3">
              <div className="flex items-end gap-1" aria-hidden="true">
                {[12, 8, 14, 10, 14, 6, 10].map((h, i) => (
                  <span
                    key={i}
                    style={{ height: `${h}px` }}
                    className={`w-1.5 rounded-xs ${i < 5 ? "bg-[#141416]" : "bg-[#D4D4CE]"}`}
                  />
                ))}
              </div>
              <span className="font-mono-num text-[11px] font-semibold text-[#141416] group-hover:underline">
                {p.stat}
              </span>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
