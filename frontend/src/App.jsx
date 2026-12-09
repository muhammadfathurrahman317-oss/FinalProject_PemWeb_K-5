import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout.jsx";
import { DashboardPage } from "./pages/DashboardPage.jsx";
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
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/peminjaman" element={<PeminjamanListPage />} />
          <Route path="/peminjaman/baru" element={<PeminjamanFormPage />} />
          <Route path="/peminjaman/:id" element={<PeminjamanDetailPage />} />
          <Route path="/peminjaman/:id/edit" element={<PeminjamanFormPage />} />
          <Route path="/ruangan" element={<RuanganPage />} />
          <Route path="/peralatan" element={<PeralatanPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
