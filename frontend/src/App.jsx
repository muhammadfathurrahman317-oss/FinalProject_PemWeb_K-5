import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout.jsx";
import { AdminApprovalPage } from "./pages/AdminApprovalPage.jsx";
import { DashboardPage } from "./pages/DashboardPage.jsx";
import { KalenderPage } from "./pages/KalenderPage.jsx";
import { PeminjamanDetailPage } from "./pages/PeminjamanDetailPage.jsx";
import { PeminjamanFormPage } from "./pages/PeminjamanFormPage.jsx";
import { PeminjamanListPage } from "./pages/PeminjamanListPage.jsx";
import { PeralatanPage } from "./pages/PeralatanPage.jsx";
import { RuanganPage } from "./pages/RuanganPage.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/kalender" replace />} />
          <Route path="/kalender" element={<KalenderPage />} />
          <Route path="/admin" element={<AdminApprovalPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/peminjaman" element={<PeminjamanListPage />} />
          <Route path="/peminjaman/baru" element={<PeminjamanFormPage />} />
          <Route path="/peminjaman/:id" element={<PeminjamanDetailPage />} />
          <Route path="/peminjaman/:id/edit" element={<PeminjamanFormPage />} />
          <Route path="/ruangan" element={<RuanganPage />} />
          <Route path="/peralatan" element={<PeralatanPage />} />
          <Route path="*" element={<Navigate to="/kalender" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
