import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  QrCode,
  ScanFace,
  Search,
  ShieldCheck,
  ShieldX,
  UserCog,
  X,
  XCircle
} from "lucide-react";
import { useState } from "react";
import { edgeApi } from "../../services/api";

const PERMISSION_LABELS = {
  "sensors:submit": "Submit & Inspect Sensors",
  "biometrics:verify": "Biometric & QR Verification",
  "alerts:acknowledge": "Acknowledge Security Alerts",
  "reports:export": "View & Export Reports"
};

function AdminAccessControlSection({
  data,
  usersData,
  filters,
  loading,
  onChangeFilters,
  onRefresh,
  onNotify
}) {
  const [viewMode, setViewMode] = useState("attempts");
  const [busyId, setBusyId] = useState(null);

  const [roleEditorUser, setRoleEditorUser] = useState(null);
  const [draftRoleTitle, setDraftRoleTitle] = useState("OPERATOR");
  const [draftPermissions, setDraftPermissions] = useState([]);
  const [savingRole, setSavingRole] = useState(false);

  const attempts = data?.attempts || [];
  const faceProfiles = data?.faceProfiles || [];
  const qrSessions = data?.qrSessions || [];
  const summary = data?.summary || {};
  const distinctZones = data?.distinctZones || [];
  const distinctUsers = data?.distinctUsers || [];

  const users = usersData?.users || [];
  const availableRoles = usersData?.availableRoles || [
    "OPERATOR",
    "SECURITY_ANALYST",
    "AUDITOR",
    "VIEWER"
  ];
  const availablePermissions = usersData?.availablePermissions || Object.keys(PERMISSION_LABELS);

  const handleToggleProfileAuth = async (profile, field) => {
    setBusyId(profile.id);
    try {
      await edgeApi.admin.updateBiometricProfile(profile.id, {
        [field]: !profile[field]
      });
      onNotify("success", `Updated biometric authorization for ${profile.fullName}.`);
      await onRefresh();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setBusyId(null);
    }
  };

  const handleExpireQr = async (session) => {
    setBusyId(session.id);
    try {
      await edgeApi.admin.expireQrSession(session.id);
      onNotify("success", `Revoked QR access session ${session.token}.`);
      await onRefresh();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to revoke QR session.");
    } finally {
      setBusyId(null);
    }
  };

  const openRoleEditor = (user) => {
    setRoleEditorUser(user);
    setDraftRoleTitle(user.roleTitle || "OPERATOR");
    setDraftPermissions(Array.isArray(user.permissions) ? user.permissions : []);
  };

  const togglePermission = (perm) => {
    setDraftPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    if (!roleEditorUser) return;
    setSavingRole(true);
    try {
      const res = await edgeApi.admin.updateUserRole(roleEditorUser.id, {
        roleTitle: draftRoleTitle,
        permissions: draftPermissions
      });
      onNotify("success", res.message || `Updated role and permissions for ${roleEditorUser.fullName}.`);
      setRoleEditorUser(null);
      await onRefresh();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to update user permissions.");
    } finally {
      setSavingRole(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Access Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Monitor granted and denied access records, inspect authorized biometric history, manage QR sessions, and configure user roles and permissions.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-1 text-xs">
          {[
            { id: "attempts", label: "Access Attempts", icon: KeyRound },
            { id: "profiles", label: "Authorized Profiles", icon: ScanFace },
            { id: "qr", label: "QR Sessions", icon: QrCode },
            { id: "permissions", label: "Roles & Permissions", icon: UserCog }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25 scale-[1.01]"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl edge-animated-border-subtle p-4">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Access Attempts</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-slate-100">
            {summary.total ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Access Granted</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {summary.granted ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Access Denied</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-bold text-red-600 dark:text-red-400">
            {summary.denied ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Authorized Profiles</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-bold text-cyan-600 dark:text-cyan-400">
            {summary.authorizedProfiles ?? 0} / {summary.totalProfiles ?? 0}
          </div>
        </div>
      </div>

      {viewMode === "attempts" && (
        <>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2 relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
                placeholder="Search user, attempt code, reason..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <select
              value={filters.decision}
              onChange={(e) => onChangeFilters({ ...filters, decision: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Decisions</option>
              <option value="Access Granted">Access Granted</option>
              <option value="Access Denied">Access Denied</option>
              <option value="Manual Verification Required">Manual Verification Required</option>
            </select>
            <select
              value={filters.userEmail}
              onChange={(e) => onChangeFilters({ ...filters, userEmail: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Operators</option>
              {distinctUsers.map((em) => (
                <option key={em} value={em}>
                  {em}
                </option>
              ))}
            </select>
            <select
              value={filters.deviceId}
              onChange={(e) => onChangeFilters({ ...filters, deviceId: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Zones / Gates</option>
              {distinctZones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
            <div className="flex gap-1.5">
              <input
                type="date"
                aria-label="Filter attempts from date"
                value={filters.dateFrom}
                onChange={(e) => onChangeFilters({ ...filters, dateFrom: e.target.value })}
                className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-[11px] text-slate-900 dark:text-slate-100"
              />
              <input
                type="date"
                aria-label="Filter attempts to date"
                value={filters.dateTo}
                onChange={(e) => onChangeFilters({ ...filters, dateTo: e.target.value })}
                className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-[11px] text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] overflow-hidden">
            {loading && attempts.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">Loading access attempts...</div>
            ) : attempts.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
                No access verification attempts recorded matching your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[#090E1A] border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-3 px-4">Attempt</th>
                      <th className="py-3 px-4">Subject / Operator</th>
                      <th className="py-3 px-4">Zone &amp; Method</th>
                      <th className="py-3 px-4">Verification Metrics</th>
                      <th className="py-3 px-4">Decision</th>
                      <th className="py-3 px-4">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {attempts.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {a.attemptCode}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {a.matchedUserName || "Unrecognized Subject"}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">{a.ownerEmail || "—"}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-800 dark:text-slate-200">{a.securityZone}</div>
                          <div className="text-[11px] font-mono text-slate-400">{a.verificationMethod}</div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300">
                          <div>
                            Match {a.faceSimilarityScore ?? 0}% · Liveness: {a.livenessStatus} ({a.blinkCount ?? 0} blinks)
                          </div>
                          {a.reason && (
                            <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400 truncate max-w-xs mt-0.5">
                              {a.reason}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold whitespace-nowrap ${
                              a.accessDecision === "Access Granted"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : a.accessDecision === "Access Denied"
                                  ? "text-red-600 dark:text-red-400"
                                  : "text-amber-600 dark:text-amber-400"
                            }`}
                          >
                            {a.accessDecision === "Access Granted" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            ) : a.accessDecision === "Access Denied" ? (
                              <XCircle className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span>{a.accessDecision}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {new Date(a.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {viewMode === "profiles" && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] overflow-hidden">
          {faceProfiles.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
              No enrolled biometric face profiles found in MongoDB.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#090E1A] border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4">Enrolled Identity</th>
                    <th className="py-3 px-4">Role / Department</th>
                    <th className="py-3 px-4">Account</th>
                    <th className="py-3 px-4">Consent &amp; Vector</th>
                    <th className="py-3 px-4 text-right">Authorization Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {faceProfiles.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{p.fullName}</div>
                        <div className="text-[11px] font-mono text-slate-400">
                          Enrolled {new Date(p.enrolledAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800 dark:text-slate-200">{p.role}</div>
                        <div className="text-[11px] text-slate-400">{p.department}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {p.ownerEmail || "—"}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {p.consentGiven ? "Consented" : "No Consent"} · {p.descriptorLength}D vector
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => void handleToggleProfileAuth(p, "authorized")}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer disabled:opacity-50 ${
                              p.authorized
                                ? "border-emerald-300 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300"
                                : "border-red-300 dark:border-red-500/35 text-red-700 dark:text-red-300"
                            }`}
                          >
                            {p.authorized ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldX className="h-3.5 w-3.5" />}
                            <span>{p.authorized ? "Authorized" : "Revoked"}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => void handleToggleProfileAuth(p, "active")}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                          >
                            {p.active ? "Disable" : "Enable"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {viewMode === "qr" && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] overflow-hidden">
          {qrSessions.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
              No QR access sessions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#090E1A] border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4">Token</th>
                    <th className="py-3 px-4">Node / Purpose</th>
                    <th className="py-3 px-4">Owner</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Expires</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {qrSessions.map((q) => (
                    <tr key={q.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {q.token}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono text-slate-800 dark:text-slate-200">{q.nodeCode}</div>
                        <div className="text-[11px] text-slate-400">{q.purpose}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {q.ownerEmail || "—"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            q.status === "VERIFIED"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : q.status === "PENDING"
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {q.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {new Date(q.expiresAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {q.status === "PENDING" && (
                          <button
                            type="button"
                            disabled={busyId === q.id}
                            onClick={() => void handleExpireQr(q)}
                            className="px-2.5 py-1 rounded-md border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 text-[11px] font-medium cursor-pointer"
                          >
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {viewMode === "permissions" && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] overflow-hidden">
          {users.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
              No registered user accounts available.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#090E1A] border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4">User Account</th>
                    <th className="py-3 px-4">Assigned Role</th>
                    <th className="py-3 px-4">Granted Permissions</th>
                    <th className="py-3 px-4">Account Status</th>
                    <th className="py-3 px-4 text-right">Manage Permissions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{u.fullName}</div>
                        <div className="text-[11px] font-mono text-slate-400">{u.email}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {u.isPrimaryAdmin ? "PRIMARY ADMIN" : u.roleTitle || "OPERATOR"}
                      </td>
                      <td className="py-3.5 px-4 text-[11px] text-slate-600 dark:text-slate-300">
                        {u.isPrimaryAdmin
                          ? "Full Administrative Governance"
                          : (u.permissions || []).length === 0
                            ? "Read-only / No operator actions"
                            : u.permissions.map((perm) => PERMISSION_LABELS[perm] || perm).join(" · ")}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            u.active
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-red-600 dark:text-red-400"
                          }`}
                        >
                          {u.active ? "Active" : "Suspended"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {u.isPrimaryAdmin ? (
                          <span className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400">
                            Protected Root
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openRoleEditor(u)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>Edit Role &amp; Access</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Role & Permission Modal */}
      {roleEditorUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <form
            onSubmit={(e) => void handleSaveRole(e)}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Manage Role &amp; Permissions
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {roleEditorUser.fullName} · {roleEditorUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoleEditorUser(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Operator Functional Role
              </label>
              <select
                value={draftRoleTitle}
                onChange={(e) => setDraftRoleTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
              >
                {availableRoles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Access Permissions
              </label>
              <div className="space-y-2">
                {availablePermissions.map((perm) => {
                  const checked = draftPermissions.includes(perm);
                  return (
                    <label
                      key={perm}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090E1A]/80 cursor-pointer text-xs"
                    >
                      <span className="text-slate-800 dark:text-slate-200">
                        {PERMISSION_LABELS[perm] || perm}
                      </span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePermission(perm)}
                        className="accent-cyan-500 h-4 w-4"
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoleEditorUser(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingRole}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{savingRole ? "Saving..." : "Save Permissions"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export { AdminAccessControlSection };
