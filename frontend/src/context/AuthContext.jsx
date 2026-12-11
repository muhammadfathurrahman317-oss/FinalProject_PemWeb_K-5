import { createContext, useContext, useEffect, useState } from "react";
import { apiFetch, getStoredAuth, setStoredAuth } from "../api/client.js";

const DEFAULT_ADMIN_USER = {
  id: 1,
  email: "admin@bma.its.ac.id",
  role: "PETUGAS_BMA",
  name: "Petugas BMA (Verdya)",
  unit: "Biro Manajemen Aset ITS",
};

const DEFAULT_PEMOHON_USER = {
  id: 2,
  email: "pemohon@its.ac.id",
  role: "PEMOHON",
  name: "Andi Wijaya",
  unit: "Himpunan Mahasiswa Informatika",
};

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = getStoredAuth();
    return stored?.user || DEFAULT_ADMIN_USER;
  });
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    let active = true;
    async function syncSession() {
      const stored = getStoredAuth();
      if (!stored?.token) {
        // Inisialisasi token demo awal agar header X-BMA-Role & Bearer selaras dengan backend
        try {
          const res = await apiFetch("/auth/demo-switch", {
            method: "POST",
            body: { role: (stored?.user?.role || "PETUGAS_BMA") },
          });
          if (active && res?.user) {
            setStoredAuth({ token: res.token, user: res.user });
            setUser(res.user);
          }
        } catch {
          // fallback offline mode jika API belum aktif
        }
        return;
      }

      try {
        const res = await apiFetch("/auth/me");
        if (active && res?.user) {
          setUser(res.user);
        }
      } catch {
        // abaikan jika server sedang offline
      }
    }
    syncSession();
    return () => {
      active = false;
    };
  }, []);

  async function login({ email, password }) {
    const res = await apiFetch("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    setStoredAuth({ token: res.token, user: res.user });
    setUser(res.user);
    return res.user;
  }

  async function switchDemoRole(role) {
    setSwitching(true);
    try {
      const res = await apiFetch("/auth/demo-switch", {
        method: "POST",
        body: { role },
      });
      setStoredAuth({ token: res.token, user: res.user });
      setUser(res.user);
      return res.user;
    } catch {
      // Fallback jika API belum menyala, tetap simpan role di localStorage
      const fallback = role === "PEMOHON" ? DEFAULT_PEMOHON_USER : DEFAULT_ADMIN_USER;
      setStoredAuth({ token: null, user: fallback });
      setUser(fallback);
      return fallback;
    } finally {
      setSwitching(false);
    }
  }

  function logout() {
    setStoredAuth(null);
    setUser(DEFAULT_PEMOHON_USER);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdmin: user?.role === "PETUGAS_BMA",
        switching,
        login,
        switchDemoRole,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider.");
  }
  return ctx;
}
