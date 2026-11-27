const PRIMARY_ADMIN_EMAIL = "vijaysrivenkat2105@gmail.com";
function isSingleAdminUser(user) {
  if (!user) return false;
  return user.role === "ADMIN" && user.email.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL;
}
const TOKEN_STORAGE_KEY = "edgeguard_auth_token";
const USER_STORAGE_KEY = "edgeguard_auth_user";
let unauthorizedHandler = null;
function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}
function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) ?? sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}
function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY) ?? sessionStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function saveAuthSession(token, user, rememberMe) {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(USER_STORAGE_KEY);
    const target = rememberMe ? localStorage : sessionStorage;
    target.setItem(TOKEN_STORAGE_KEY, token);
    target.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
  }
}
function updateAuthSession(token, user) {
  try {
    const inLocal = Boolean(localStorage.getItem(TOKEN_STORAGE_KEY));
    const target = inLocal ? localStorage : sessionStorage;
    if (token) {
      target.setItem(TOKEN_STORAGE_KEY, token);
    }
    target.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
  }
}
function clearAuthSession() {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(USER_STORAGE_KEY);
  } catch {
  }
}
class ApiError extends Error {
  status;
  fieldErrors;
  constructor(message, status, fieldErrors) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}
async function apiFetch(url, options) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...options?.headers ?? {}
  };
  if (token && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
    signal: options?.signal ?? (typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(15e3) : void 0)
  });
  if (!res.ok) {
    let message = res.status >= 500 ? `Server error (HTTP ${res.status}). Please retry or verify backend service connectivity.` : `Request failed (HTTP ${res.status})`;
    let fieldErrors;
    try {
      const rawText = await res.text();
      if (rawText) {
        try {
          const body = JSON.parse(rawText);
          if (body?.error) message = body.error;
          else if (body?.message) message = body.message;
          if (body?.fieldErrors && typeof body.fieldErrors === "object") {
            fieldErrors = body.fieldErrors;
          }
        } catch {
          if (res.status >= 500) {
            message = `Server error (HTTP ${res.status}). Please retry in a moment.`;
          }
        }
      }
    } catch {
    }
    if (res.status === 401 && !url.startsWith("/api/auth/login") && !url.startsWith("/api/auth/register")) {
      clearAuthSession();
      unauthorizedHandler?.();
    }
    throw new ApiError(message, res.status, fieldErrors);
  }
  return await res.json();
}
async function downloadAuthenticatedFile(url, filename) {
  const token = getAuthToken();
  const headers = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    let message = `Download failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
    }
    if (res.status === 401) {
      clearAuthSession();
      unauthorizedHandler?.();
    }
    throw new ApiError(message, res.status);
  }
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1e3);
}
const edgeApi = {
  register: (payload) => apiFetch("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  login: (payload) => apiFetch("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  me: () => apiFetch("/api/auth/me"),
  updateProfile: (payload) => apiFetch("/api/auth/profile", {
    method: "PATCH",
    body: JSON.stringify(payload)
  }),
  changePassword: (payload) => apiFetch("/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  requestPasswordResetCode: (email) => apiFetch("/api/auth/password-reset/request", {
    method: "POST",
    body: JSON.stringify({ email })
  }),
  confirmPasswordReset: (payload) => apiFetch("/api/auth/password-reset/confirm", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  revokeOtherSessions: () => apiFetch("/api/auth/revoke-sessions", {
    method: "POST"
  }),
  getUserPreferences: () => apiFetch("/api/user/preferences"),
  updateUserPreferences: (patch) => apiFetch("/api/user/preferences", {
    method: "PUT",
    body: JSON.stringify(patch)
  }),
  submitContactInquiry: (payload) => apiFetch("/api/contact", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  generateQr: (payload) => apiFetch(
    "/api/qr/generate",
    {
      method: "POST",
      body: JSON.stringify(payload ?? {})
    }
  ),
  scanQr: (payload) => apiFetch("/api/qr/scan", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  getQrStatus: (token) => apiFetch(
    `/api/qr/status/${encodeURIComponent(token)}`
  ),
  getQrHistory: (limit = 8) => apiFetch(`/api/qr/history?limit=${limit}`),
  getNetworkInfo: (frontendPort = 3e3) => apiFetch(`/api/network/info?frontendPort=${frontendPort}`),
  getHealth: () => apiFetch("/api/health"),
  // Real-Time Manual & Hardware Sensor Monitoring & Analysis Endpoints
  submitSensorReading: (payload) => apiFetch("/api/sensors/readings", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  submitHardwareReading: (payload) => apiFetch("/api/sensors/hardware", {
    method: "POST",
    headers: { "X-EdgeGuard-Source": "hardware" },
    body: JSON.stringify({ ...payload, source: payload?.source || "HARDWARE" })
  }),
  getHardwareConfig: () => apiFetch("/api/hardware/config"),
  rotateHardwareToken: () => apiFetch("/api/hardware/token/rotate", {
    method: "POST"
  }),
  getLatestReading: () => apiFetch("/api/sensors/readings/latest"),
  getReadingHistory: (params) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.deviceId) qs.set("deviceId", params.deviceId);
    if (params?.status && params.status !== "All") qs.set("status", params.status);
    return apiFetch(`/api/sensors/readings/history?${qs.toString()}`);
  },
  getSensorDashboard: () => apiFetch("/api/sensors/dashboard"),
  getDashboardSummary: () => apiFetch("/api/dashboard/summary"),
  getLiveSensors: (limit = 30) => apiFetch(`/api/sensors/live?limit=${limit}`),
  explainWithAi: (eventId) => apiFetch(
    "/api/fusion/explain-ai",
    {
      method: "POST",
      body: JSON.stringify({ eventId })
    }
  ),
  getEvents: (params) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.severity && params.severity !== "All") qs.set("severity", params.severity);
    if (params.dateFrom) qs.set("dateFrom", params.dateFrom);
    if (params.dateTo) qs.set("dateTo", params.dateTo);
    if (params.sortBy) qs.set("sortBy", params.sortBy);
    if (params.sortDir) qs.set("sortDir", params.sortDir);
    if (params.page) qs.set("page", String(params.page));
    if (params.pageSize) qs.set("pageSize", String(params.pageSize));
    return apiFetch(`/api/events?${qs.toString()}`);
  },
  getEventById: (idOrCode) => apiFetch(`/api/events/${encodeURIComponent(idOrCode)}`),
  getSensorAlerts: (params) => {
    const qs = new URLSearchParams();
    if (params?.severity && params.severity !== "All") qs.set("severity", params.severity);
    if (typeof params?.resolved === "boolean") qs.set("resolved", String(params.resolved));
    return apiFetch(
      `/api/sensors/alerts?${qs.toString()}`
    );
  },
  getAlerts: (params) => {
    const qs = new URLSearchParams();
    if (params?.severity && params.severity !== "All") qs.set("severity", params.severity);
    if (params?.category && params.category !== "All") qs.set("category", params.category);
    if (typeof params?.resolved === "boolean") qs.set("resolved", String(params.resolved));
    return apiFetch(
      `/api/alerts?${qs.toString()}`
    );
  },
  acknowledgeAlert: (id) => apiFetch(`/api/alerts/${id}/acknowledge`, { method: "PATCH" }),
  logout: () => apiFetch("/api/auth/logout", { method: "POST" }),
  resolveAlert: (id) => apiFetch(`/api/alerts/${id}/resolve`, { method: "PATCH" }),
  markAlertRead: (id) => apiFetch(`/api/alerts/${id}/read`, { method: "PATCH" }),
  silenceOutputs: () => apiFetch("/api/alerts/silence-outputs", {
    method: "POST"
  }),
  getAnalytics: (dateFrom, dateTo) => {
    const qs = new URLSearchParams();
    if (dateFrom) qs.set("dateFrom", dateFrom);
    if (dateTo) qs.set("dateTo", dateTo);
    return apiFetch(`/api/analytics?${qs.toString()}`);
  },
  downloadConsolidatedCsv: async (dateFrom, dateTo) => {
    const qs = new URLSearchParams();
    if (dateFrom) qs.set("dateFrom", dateFrom);
    if (dateTo) qs.set("dateTo", dateTo);
    const query = qs.toString();
    const suffix = dateFrom || dateTo ? `_${dateFrom || "start"}_${dateTo || "now"}` : "";
    await downloadAuthenticatedFile(
      `/api/analytics/export/csv${query ? `?${query}` : ""}`,
      `edgeguard-consolidated-report${suffix}.csv`
    );
  },
  getSettings: () => apiFetch("/api/settings"),
  updateSettings: (patch) => apiFetch("/api/settings", {
    method: "PUT",
    body: JSON.stringify(patch)
  }),
  reconnectDb: () => apiFetch("/api/db/reconnect", { method: "POST" }),
  // Face Verification, Eye-Liveness & Access Control Endpoints
  getFaceProfiles: () => apiFetch("/api/face/profiles"),
  enrollFaceProfile: (payload) => apiFetch("/api/face/enroll", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  updateFaceProfile: (id, patch) => apiFetch(`/api/face/profiles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch)
  }),
  deleteFaceProfile: (id) => apiFetch(`/api/face/profiles/${encodeURIComponent(id)}`, {
    method: "DELETE"
  }),
  getLivenessHistory: (limit = 40) => apiFetch(`/api/liveness/history?limit=${limit}`),
  recordLivenessCheck: (payload) => apiFetch("/api/liveness/record", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  verifyAccess: (payload) => apiFetch("/api/access/verify", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  verifyQrAccess: (payload) => apiFetch("/api/access/verify-qr", {
    method: "POST",
    body: JSON.stringify(payload)
  }),
  getAccessAttempts: (limit = 100) => apiFetch(`/api/access/attempts?limit=${limit}`),
  getSecurityReports: (params) => {
    const qs = new URLSearchParams();
    if (params?.reportType && params.reportType !== "ALL") qs.set("reportType", params.reportType);
    if (params?.search) qs.set("search", params.search);
    return apiFetch(`/api/reports?${qs.toString()}`);
  },
  getSecurityReportById: (idOrCode) => apiFetch(`/api/reports/${encodeURIComponent(idOrCode)}`),
  // Centralized Administrator Governance Endpoints
  admin: {
    getOverview: () => apiFetch("/api/admin/overview"),
    getUsers: () => apiFetch("/api/admin/users"),
    getUserActivity: (id) => apiFetch(`/api/admin/users/${encodeURIComponent(id)}/activity`),
    updateUserRole: (id, payload) => apiFetch(
      `/api/admin/users/${encodeURIComponent(id)}/role`,
      {
        method: "PATCH",
        body: JSON.stringify(payload)
      }
    ),
    updateUserStatus: (id, active) => apiFetch(
      `/api/admin/users/${encodeURIComponent(id)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ active })
      }
    ),
    deleteUser: (id) => apiFetch(
      `/api/admin/users/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    ),
    getDevices: (params) => {
      const qs = new URLSearchParams();
      if (params?.search) qs.set("search", params.search);
      if (params?.status && params.status !== "All") qs.set("status", params.status);
      if (params?.ownerUserId && params.ownerUserId !== "All") qs.set("ownerUserId", params.ownerUserId);
      const q = qs.toString();
      return apiFetch(`/api/admin/devices${q ? `?${q}` : ""}`);
    },
    registerDevice: (payload) => apiFetch("/api/admin/devices", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
    updateDevice: (id, patch) => apiFetch(`/api/admin/devices/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch)
    }),
    deleteDevice: (id) => apiFetch(`/api/admin/devices/${encodeURIComponent(id)}`, {
      method: "DELETE"
    }),
    getMonitoring: (params) => {
      const qs = new URLSearchParams();
      if (params?.search) qs.set("search", params.search);
      if (params?.severity && params.severity !== "All") qs.set("severity", params.severity);
      if (params?.userEmail && params.userEmail !== "All") qs.set("userEmail", params.userEmail);
      if (params?.deviceId && params.deviceId !== "All") qs.set("deviceId", params.deviceId);
      if (params?.dateFrom) qs.set("dateFrom", params.dateFrom);
      if (params?.dateTo) qs.set("dateTo", params.dateTo);
      const q = qs.toString();
      return apiFetch(`/api/admin/monitoring${q ? `?${q}` : ""}`);
    },
    getAlerts: (params) => {
      const qs = new URLSearchParams();
      if (params?.search) qs.set("search", params.search);
      if (params?.severity && params.severity !== "All") qs.set("severity", params.severity);
      if (params?.status && params.status !== "All") qs.set("status", params.status);
      if (params?.assignedTo && params.assignedTo !== "All") qs.set("assignedTo", params.assignedTo);
      const q = qs.toString();
      return apiFetch(`/api/admin/alerts${q ? `?${q}` : ""}`);
    },
    updateAlertIncident: (id, payload) => apiFetch(`/api/admin/alerts/${encodeURIComponent(id)}/incident`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    }),
    getAccessOverview: (params) => {
      const qs = new URLSearchParams();
      if (params?.search) qs.set("search", params.search);
      if (params?.decision && params.decision !== "All") qs.set("decision", params.decision);
      if (params?.userEmail && params.userEmail !== "All") qs.set("userEmail", params.userEmail);
      if (params?.deviceId && params.deviceId !== "All") qs.set("deviceId", params.deviceId);
      if (params?.dateFrom) qs.set("dateFrom", params.dateFrom);
      if (params?.dateTo) qs.set("dateTo", params.dateTo);
      const q = qs.toString();
      return apiFetch(`/api/admin/access${q ? `?${q}` : ""}`);
    },
    updateBiometricProfile: (id, patch) => apiFetch(`/api/admin/access/profiles/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch)
    }),
    expireQrSession: (id) => apiFetch(`/api/admin/access/qr/${encodeURIComponent(id)}/expire`, {
      method: "PATCH"
    }),
    getReports: (params) => {
      const qs = new URLSearchParams();
      if (params?.granularity) qs.set("granularity", params.granularity);
      if (params?.dateFrom) qs.set("dateFrom", params.dateFrom);
      if (params?.dateTo) qs.set("dateTo", params.dateTo);
      if (params?.search) qs.set("search", params.search);
      const q = qs.toString();
      return apiFetch(`/api/admin/reports${q ? `?${q}` : ""}`);
    },
    downloadReportsCsv: async (params) => {
      const qs = new URLSearchParams();
      if (params?.granularity) qs.set("granularity", params.granularity);
      if (params?.dateFrom) qs.set("dateFrom", params.dateFrom);
      if (params?.dateTo) qs.set("dateTo", params.dateTo);
      const q = qs.toString();
      const gran = params?.granularity || "daily";
      await downloadAuthenticatedFile(
        `/api/admin/reports/export/csv${q ? `?${q}` : ""}`,
        `edgeguard-admin-report-${gran}.csv`
      );
    },
    getLogs: (params) => {
      const qs = new URLSearchParams();
      if (params?.search) qs.set("search", params.search);
      if (params?.actionType && params.actionType !== "ALL") qs.set("actionType", params.actionType);
      if (params?.actorEmail && params.actorEmail !== "all") qs.set("actorEmail", params.actorEmail);
      if (params?.status && params.status !== "ALL") qs.set("status", params.status);
      if (params?.dateFrom) qs.set("dateFrom", params.dateFrom);
      if (params?.dateTo) qs.set("dateTo", params.dateTo);
      if (params?.limit) qs.set("limit", String(params.limit));
      return apiFetch(`/api/admin/logs?${qs.toString()}`);
    },
    downloadLogsCsv: async (params) => {
      const qs = new URLSearchParams();
      if (params?.search) qs.set("search", params.search);
      if (params?.actionType && params.actionType !== "ALL") qs.set("actionType", params.actionType);
      if (params?.actorEmail && params.actorEmail !== "all") qs.set("actorEmail", params.actorEmail);
      if (params?.status && params.status !== "ALL") qs.set("status", params.status);
      if (params?.dateFrom) qs.set("dateFrom", params.dateFrom);
      if (params?.dateTo) qs.set("dateTo", params.dateTo);
      const query = qs.toString();
      await downloadAuthenticatedFile(
        `/api/admin/logs/export/csv${query ? `?${query}` : ""}`,
        "edgeguard-admin-user-logs.csv"
      );
    },
    getApplicationState: () => apiFetch("/api/admin/application"),
    runMaintenance: (action, payload) => apiFetch("/api/admin/maintenance", {
      method: "POST",
      body: JSON.stringify({ action, ...payload })
    })
  }
};
function playSimulatedBuzzerPulse() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(1e-3, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.29);
    setTimeout(() => void ctx.close(), 350);
  } catch {
  }
}
export {
  ApiError,
  PRIMARY_ADMIN_EMAIL,
  clearAuthSession,
  downloadAuthenticatedFile,
  edgeApi,
  getAuthToken,
  getStoredUser,
  isSingleAdminUser,
  playSimulatedBuzzerPulse,
  saveAuthSession,
  setUnauthorizedHandler,
  updateAuthSession
};
