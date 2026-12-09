import { NavLink, Outlet } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/peminjaman", label: "Daftar Peminjaman" },
  { to: "/peminjaman/baru", label: "+ Ajukan Peminjaman" },
  { to: "/ruangan", label: "Ruangan & Fasilitas" },
  { to: "/peralatan", label: "Peralatan & Kategori" },
];

export function Layout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-900 text-sm font-bold text-white shadow-xs">
              BMA
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-slate-900">
                Biro Manajemen Aset Kampus
              </p>
              <p className="text-xs text-slate-500">
                Sistem Peminjaman Ruangan (Aula/Auditorium) & Sarpras
              </p>
            </div>
          </div>

          <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-1.5">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/peminjaman"}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                    isActive
                      ? "bg-blue-700 text-white shadow-xs"
                      : item.to === "/peminjaman/baru"
                        ? "border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
