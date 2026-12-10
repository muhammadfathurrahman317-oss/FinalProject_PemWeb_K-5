import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import {
  BoxIcon,
  BuildingIcon,
  CalendarIcon,
  CheckSquareIcon,
  ClockIcon,
  CloseIcon,
  DashboardIcon,
  ListIcon,
  MenuIcon,
  PlusIcon,
  SearchIcon,
  ShieldIcon,
  UserIcon,
} from "./Icons.jsx";

const NAV_GROUPS = [
  {
    heading: "Menu Utama",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: DashboardIcon },
      { to: "/kalender", label: "Kalender", icon: CalendarIcon },
      { to: "/admin", label: "Panel Admin", icon: CheckSquareIcon, adminBadge: true, adminOnly: true },
    ],
  },
  {
    heading: "Peminjaman",
    items: [
      { to: "/peminjaman", label: "Daftar Pengajuan", icon: ListIcon, end: true },
      { to: "/peminjaman/baru", label: "Ajukan Baru", icon: PlusIcon },
    ],
  },
  {
    heading: "Master Aset",
    items: [
      { to: "/ruangan", label: "Ruangan Kampus", icon: BuildingIcon },
      { to: "/peralatan", label: "Peralatan Sarpras", icon: BoxIcon },
    ],
  },
  {
    heading: "Sistem",
    items: [{ to: "/audit-log", label: "Audit Log", icon: ClockIcon, adminOnly: true }],
  },
];

function getBreadcrumbLabel(pathname) {
  if (pathname.startsWith("/dashboard")) return ["Dashboard", "Monitoring"];
  if (pathname.startsWith("/kalender")) return ["Kalender", "Ketersediaan Ruangan"];
  if (pathname.startsWith("/admin")) return ["Panel Admin", "Verifikasi Pengajuan"];
  if (pathname === "/peminjaman/baru") return ["Peminjaman", "Ajukan Baru"];
  if (pathname.endsWith("/edit")) return ["Peminjaman", "Edit Pengajuan"];
  if (pathname.startsWith("/peminjaman/")) return ["Daftar Pengajuan", "Detail & Riwayat"];
  if (pathname.startsWith("/peminjaman")) return ["Peminjaman", "Daftar Pengajuan"];
  if (pathname.startsWith("/ruangan")) return ["Master Aset", "Ruangan Kampus"];
  if (pathname.startsWith("/peralatan")) return ["Master Aset", "Peralatan Sarpras"];
  if (pathname.startsWith("/audit-log")) return ["Sistem", "Audit Log Transaksi"];
  return ["SIM-BMA", "Workspace"];
}

export function Layout() {
  const { user, isAdmin, switching, switchDemoRole } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");

  const [crumbSection, crumbCurrent] = getBreadcrumbLabel(location.pathname);

  async function handleRoleSwitch(targetRole) {
    await switchDemoRole(targetRole);
    if (
      targetRole !== "PETUGAS_BMA" &&
      (location.pathname.startsWith("/admin") || location.pathname.startsWith("/audit-log"))
    ) {
      navigate("/dashboard", { replace: true });
    }
  }

  const visibleNavGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.adminOnly || isAdmin),
  })).filter((group) => group.items.length > 0);

  function handleQuickSearch(e) {
    e.preventDefault();
    const q = quickSearch.trim();
    navigate(q ? `/peminjaman?search=${encodeURIComponent(q)}` : "/peminjaman");
    setMobileOpen(false);
  }

  function renderSidebarContent() {
    return (
      <div className="flex h-full flex-col justify-between px-3.5 py-4">
        <div className="space-y-5">
          {/* Workspace Switcher -> Link back to Reboot Landing */}
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-between gap-2.5 rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] px-2.5 py-2 transition-colors hover:bg-white"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#141416] text-white">
                <BuildingIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-medium text-[#71717A]">BMA Kampus</p>
                <p className="truncate text-xs font-semibold text-[#141416]">SIM-BMA ITS</p>
              </div>
            </div>
            <span className="font-mono-num text-[10px] text-[#71717A]">v2</span>
          </Link>

          {/* Grouped Navigation */}
          <nav aria-label="Navigasi utama" className="space-y-4">
            {visibleNavGroups.map((group) => (
              <div key={group.heading} className="space-y-1">
                <p className="px-2.5 pb-0.5 text-[11px] font-medium text-[#71717A]">
                  {group.heading}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
                          isActive
                            ? "border border-[#E6E6E2] bg-white font-semibold text-[#141416] shadow-2xs"
                            : "border border-transparent font-medium text-[#52525B] hover:bg-[#EFEFED] hover:text-[#141416]"
                        }`
                      }
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="whitespace-nowrap">{item.label}</span>
                      </span>
                      {item.adminBadge && (
                        <span className="font-mono-num rounded bg-[#EFEFED] px-1.5 py-0.5 text-[9px] font-semibold text-[#52525B]">
                          BMA
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Role Switcher (Demo RBAC Pemohon vs Petugas BMA) */}
        <div className="space-y-2 border-t border-[#E6E6E2] pt-3">
          <div className="rounded-lg border border-[#E6E6E2] bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#141416]">
                <ShieldIcon className="h-3.5 w-3.5 text-[#52525B]" />
                {isAdmin ? "Petugas BMA" : "Pemohon Unit"}
              </span>
              <Link
                to="/masuk"
                onClick={() => setMobileOpen(false)}
                className="text-[10px] font-medium text-[#71717A] underline underline-offset-2 hover:text-[#141416]"
              >
                Akun
              </Link>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-[#71717A]">{user?.name}</p>

            <div className="mt-2 grid grid-cols-2 gap-1 rounded-md border border-[#E6E6E2] bg-[#F7F7F5] p-0.5">
              <button
                type="button"
                disabled={switching}
                onClick={() => handleRoleSwitch("PETUGAS_BMA")}
                className={`rounded px-2 py-1 text-[10px] font-semibold transition-colors ${
                  isAdmin
                    ? "bg-[#141416] text-white"
                    : "text-[#52525B] hover:text-[#141416]"
                }`}
              >
                Petugas
              </button>
              <button
                type="button"
                disabled={switching}
                onClick={() => handleRoleSwitch("PEMOHON")}
                className={`rounded px-2 py-1 text-[10px] font-semibold transition-colors ${
                  !isAdmin
                    ? "bg-[#141416] text-white"
                    : "text-[#52525B] hover:text-[#141416]"
                }`}
              >
                Pemohon
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-white text-[#141416]">
      {/* Desktop Left Warm-Stone Sidebar */}
      <aside className="hidden w-[248px] shrink-0 border-r border-[#E6E6E2] bg-[#F5F5F3] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#141416]/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-[264px] border-r border-[#E6E6E2] bg-[#F5F5F3]">
            <div className="flex items-center justify-between border-b border-[#E6E6E2] px-4 py-3">
              <span className="text-xs font-semibold text-[#141416]">Navigasi SIM-BMA</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup menu"
                className="rounded-md p-1 text-[#52525B] hover:bg-[#EFEFED]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <div className="h-[calc(100vh-49px)] overflow-y-auto">{renderSidebarContent()}</div>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#F0F0EC] bg-white/95 px-4 py-3 backdrop-blur-xs sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka navigasi"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] text-[#141416] lg:hidden"
            >
              <MenuIcon className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-[13px]">
              <span className="font-medium text-[#71717A]">{crumbSection}</span>
              <span className="text-[#A1A1AA]">/</span>
              <span className="font-semibold text-[#141416]">{crumbCurrent}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <form onSubmit={handleQuickSearch} className="relative hidden sm:block">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Cari kode / kegiatan..."
                aria-label="Pencarian cepat peminjaman"
                className="h-8 w-52 rounded-lg border border-[#E6E6E2] bg-[#F7F7F5] pr-3 pl-8 text-xs text-[#141416] placeholder:text-[#71717A] focus:bg-white focus:outline-none"
              />
            </form>

            <Link
              to="/masuk"
              className="hidden items-center gap-1.5 rounded-lg border border-[#E6E6E2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#52525B] hover:bg-[#F7F7F5] hover:text-[#141416] md:inline-flex"
            >
              <UserIcon className="h-3.5 w-3.5" />
              <span>{isAdmin ? "Petugas BMA" : "Pemohon"}</span>
            </Link>

            <Link
              to="/peminjaman/baru"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#141416] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>Ajukan</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1220px] flex-1 px-4 py-6 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
