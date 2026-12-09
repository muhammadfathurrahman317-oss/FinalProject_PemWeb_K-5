import { NavLink, Outlet } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/kalender", label: "Kalender" },
  { to: "/admin", label: "Panel Admin" },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/peminjaman", label: "Daftar" },
  { to: "/peminjaman/baru", label: "+ Ajukan" },
  { to: "/ruangan", label: "Ruangan" },
  { to: "/peralatan", label: "Peralatan" },
];

export function Layout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <NavLink to="/kalender" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-900 text-sm font-bold text-white shadow-xs">
              BMA
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-slate-900">
                Biro Manajemen Aset Kampus
              </p>
              <p className="text-xs text-slate-500">
                Kalender Penjadwalan Ruangan & Peminjaman Sarpras
              </p>
            </div>
          </NavLink>

          <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-1">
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
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        : item.to === "/admin"
                          ? "border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100"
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
