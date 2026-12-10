const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";
const AUTH_STORAGE_KEY = "sim_bma_auth_v1";

export class ApiError extends Error {
  constructor(status, message, details = null, fieldErrors = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
    this.fieldErrors = fieldErrors;
  }
}

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredAuth(auth) {
  try {
    if (!auth) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
    }
  } catch {
    // ignore storage errors
  }
}

export async function apiFetch(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const stored = getStoredAuth();

  const authHeaders = {};
  if (stored?.token) {
    authHeaders.Authorization = `Bearer ${stored.token}`;
  }
  if (stored?.user?.role) {
    authHeaders["X-BMA-Role"] = stored.user.role;
  }

  const config = {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
      ...(options.headers || {}),
    },
  };

  if (config.body && typeof config.body !== "string") {
    config.body = JSON.stringify(config.body);
  }

  let response;
  try {
    response = await fetch(url, config);
  } catch {
    throw new ApiError(
      0,
      "Gagal terhubung ke server API. Pastikan backend Express sedang berjalan."
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.message || `Permintaan gagal dengan kode ${response.status}.`,
      payload?.details || null,
      payload?.fieldErrors || payload?.details?.fieldErrors || null
    );
  }

  return payload;
}

export async function apiUpload(path, formData) {
  const url = `${API_BASE}${path}`;
  const stored = getStoredAuth();

  const authHeaders = {};
  if (stored?.token) {
    authHeaders.Authorization = `Bearer ${stored.token}`;
  }
  if (stored?.user?.role) {
    authHeaders["X-BMA-Role"] = stored.user.role;
  }

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: authHeaders,
      body: formData,
    });
  } catch {
    throw new ApiError(
      0,
      "Gagal mengunggah file ke server API. Pastikan backend Express sedang berjalan."
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.message || `Unggah dokumen gagal dengan kode ${response.status}.`,
      payload?.details || null,
      payload?.fieldErrors || payload?.details?.fieldErrors || null
    );
  }

  return payload;
}

export function buildQueryString(params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      search.set(key, String(value).trim());
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}
