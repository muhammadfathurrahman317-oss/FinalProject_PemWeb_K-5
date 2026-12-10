import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout.jsx";
import { RequireAdminRoute } from "./components/RequireAdminRoute.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { AdminApprovalPage } from "./pages/AdminApprovalPage.jsx";
import { AuditLogPage } from "./pages/AuditLogPage.jsx";
import { DashboardPage } from "./pages/DashboardPage.jsx";
import { KalenderPage } from "./pages/KalenderPage.jsx";
import { LandingPage } from "./pages/LandingPage.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { PeminjamanDetailPage } from "./pages/PeminjamanDetailPage.jsx";
import { PeminjamanFormPage } from "./pages/PeminjamanFormPage.jsx";
import { PeminjamanListPage } from "./pages/PeminjamanListPage.jsx";
import { PeralatanPage } from "./pages/PeralatanPage.jsx";
import { RuanganPage } from "./pages/RuanganPage.jsx";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/masuk" element={<LoginPage />} />
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/kalender" element={<KalenderPage />} />
            <Route
              path="/admin"
              element={
                <RequireAdminRoute>
                  <AdminApprovalPage />
                </RequireAdminRoute>
              }
            />
            <Route path="/peminjaman" element={<PeminjamanListPage />} />
            <Route path="/peminjaman/baru" element={<PeminjamanFormPage />} />
            <Route path="/peminjaman/:id" element={<PeminjamanDetailPage />} />
            <Route path="/peminjaman/:id/edit" element={<PeminjamanFormPage />} />
            <Route path="/ruangan" element={<RuanganPage />} />
            <Route path="/peralatan" element={<PeralatanPage />} />
            <Route
              path="/audit-log"
              element={
                <RequireAdminRoute>
                  <AuditLogPage />
                </RequireAdminRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
