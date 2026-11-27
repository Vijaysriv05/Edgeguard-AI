import {
  CheckCircle2,
  Eye,
  KeyRound,
  Loader2,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X
} from "lucide-react";
import { useMemo, useState } from "react";
import { edgeApi } from "../../services/api";

const PERMISSION_LABELS = {
  "sensors:submit": "Submit & Inspect Sensors",
  "biometrics:verify": "Biometric & QR Verification",
  "alerts:acknowledge": "Acknowledge Security Alerts",
  "reports:export": "View & Export Reports"
};

function AdminUsersSection({ users, availableRoles, availablePermissions, loading, onUsersChanged, onNotify }) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // User Details & Security Activity drawer state
  const [inspectingUser, setInspectingUser] = useState(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  // Role & Permission editor modal state
  const [roleEditorUser, setRoleEditorUser] = useState(null);
  const [draftRoleTitle, setDraftRoleTitle] = useState("OPERATOR");
  const [draftPermissions, setDraftPermissions] = useState([]);
  const [savingRole, setSavingRole] = useState(false);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL") {
        const effectiveRole = u.isPrimaryAdmin ? "ADMIN" : u.roleTitle || "OPERATOR";
        if (effectiveRole !== roleFilter) return false;
      }
      if (statusFilter === "ACTIVE" && !u.active) return false;
      if (statusFilter === "INACTIVE" && u.active) return false;
      if (q) {
        const hay = `${u.fullName} ${u.email} ${u.roleTitle || u.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, roleFilter, statusFilter]);

  const handleInspectUser = async (user) => {
    setInspectLoading(true);
    setInspectingUser({ user, activityLogs: [], recentEvents: [], recentAccessAttempts: [], assignedDevices: [] });
    try {
      const data = await edgeApi.admin.getUserActivity(user.id);
      setInspectingUser(data);
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to load user details.");
      setInspectingUser(null);
    } finally {
      setInspectLoading(false);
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
      onNotify("success", res.message || "User role and permissions updated.");
      setRoleEditorUser(null);
      await onUsersChanged();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to update role.");
    } finally {
      setSavingRole(false);
    }
  };

  const handleToggleStatus = async (user) => {
    setBusyId(user.id);
    try {
      const res = await edgeApi.admin.updateUserStatus(user.id, !user.active);
      onNotify("success", res.message);
      await onUsersChanged();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to update account status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await edgeApi.admin.deleteUser(deleteTarget.id);
      onNotify("success", `Deleted operator account ${deleteTarget.email}.`);
      setDeleteTarget(null);
      await onUsersChanged();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to delete user.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            User Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Inspect registered accounts, review activity history, control operator permissions, and activate or suspend accounts.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
          Showing {filteredUsers.length} of {users.length} accounts
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by full name or email..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
        >
          <option value="ALL">All Roles</option>
          <option value="ADMIN">Primary Admin</option>
          {(availableRoles || ["OPERATOR", "SECURITY_ANALYST", "AUDITOR", "VIEWER"]).map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active Accounts</option>
          <option value="INACTIVE">Inactive / Suspended</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] overflow-hidden">
        {loading && users.length === 0 ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
            <span>Loading registered user directory...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
            No registered user accounts match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#090E1A] border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role &amp; Permissions</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Registered</th>
                  <th className="py-3 px-4">Last Login</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {u.fullName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {u.email}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                          u.isPrimaryAdmin
                            ? "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {u.isPrimaryAdmin ? "PRIMARY ADMIN" : u.roleTitle || "OPERATOR"}
                      </span>
                      <div className="text-[10px] text-slate-400 mt-1 font-mono">
                        {u.isPrimaryAdmin
                          ? "Full Governance"
                          : `${(u.permissions || []).length} permission(s) · ${u.assignedDevices ?? 0} device(s)`}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] font-semibold ${
                          u.active
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                            : "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300"
                        }`}
                      >
                        {u.active ? "Active" : "Suspended"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "—"}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleInspectUser(u)}
                          title="Inspect User Details & Security Activity"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Details</span>
                        </button>
                        {!u.isPrimaryAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openRoleEditor(u)}
                              title="Manage Role & Permissions"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              <span>Role</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => void handleToggleStatus(u)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer disabled:opacity-50 ${
                                u.active
                                  ? "border-amber-300 dark:border-amber-500/35 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10"
                                  : "border-emerald-300 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                              }`}
                            >
                              {u.active ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                              <span>{u.active ? "Deactivate" : "Activate"}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => setDeleteTarget(u)}
                              title="Delete User Account"
                              className="inline-flex items-center justify-center p-1.5 rounded-lg border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Confirm User Account Deletion
              </h3>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Permanently remove operator account <strong>{deleteTarget.fullName}</strong> (
              <span className="font-mono">{deleteTarget.email}</span>) from MongoDB Atlas? Existing audit trails are preserved.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={() => void handleConfirmDelete()}
                className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busyId === deleteTarget.id ? "Deleting..." : "Delete Account"}
              </button>
            </div>
          </div>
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
                {(availableRoles || ["OPERATOR", "SECURITY_ANALYST", "AUDITOR", "VIEWER"]).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Granular Security Permissions
              </label>
              <div className="space-y-2">
                {(availablePermissions || Object.keys(PERMISSION_LABELS)).map((perm) => {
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

      {/* User Details & Security Activity Drawer/Modal */}
      {inspectingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {inspectingUser.user.fullName}
                </h3>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {inspectingUser.user.email} · {inspectingUser.user.isPrimaryAdmin ? "PRIMARY ADMIN" : inspectingUser.user.roleTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingUser(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {inspectLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
                  <span>Loading user-specific security activity...</span>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                      <div className="text-slate-500 dark:text-slate-400">Registered Date</div>
                      <div className="mt-1 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {new Date(inspectingUser.user.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                      <div className="text-slate-500 dark:text-slate-400">Last Login</div>
                      <div className="mt-1 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {inspectingUser.user.lastLoginAt
                          ? new Date(inspectingUser.user.lastLoginAt).toLocaleString()
                          : "—"}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                      <div className="text-slate-500 dark:text-slate-400">Assigned Devices</div>
                      <div className="mt-1 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {(inspectingUser.assignedDevices || []).length} device(s)
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-cyan-500" />
                      <span>Recent Security &amp; Access Activity ({(inspectingUser.activityLogs || []).length})</span>
                    </h4>
                    {(inspectingUser.activityLogs || []).length === 0 ? (
                      <p className="text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                        No activity recorded for this account yet.
                      </p>
                    ) : (
                      <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-lg">
                        {inspectingUser.activityLogs.map((log) => (
                          <div key={log.id} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="font-medium text-slate-800 dark:text-slate-200">{log.details}</div>
                              <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                {log.logCode} · {log.actionType} · {log.ipAddress}
                              </div>
                            </div>
                            <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                              {new Date(log.timestamp).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { AdminUsersSection };
