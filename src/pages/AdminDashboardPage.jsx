import { AlertTriangle, CheckCircle2, ShieldAlert, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AdminAccessControlSection } from "../components/admin/AdminAccessControlSection";
import { AdminAlertsSection } from "../components/admin/AdminAlertsSection";
import { AdminAuditLogsSection } from "../components/admin/AdminAuditLogsSection";
import { AdminDevicesSection } from "../components/admin/AdminDevicesSection";
import { AdminOverviewSection } from "../components/admin/AdminOverviewSection";
import { AdminReportsSection } from "../components/admin/AdminReportsSection";
import { AdminSettingsSection } from "../components/admin/AdminSettingsSection";
import { AdminUsersSection } from "../components/admin/AdminUsersSection";
import { edgeApi, isSingleAdminUser, PRIMARY_ADMIN_EMAIL } from "../services/api";

const VALID_ADMIN_SECTIONS = new Set([
  "overview",
  "users",
  "devices",
  "alerts",
  "access",
  "reports",
  "logs",
  "settings"
]);

function AdminDashboardPage({
  currentUser,
  adminSection,
  onSelectAdminSection,
  refreshSignal,
  themePreference,
  onSelectThemePreference,
  onUserUpdated,
  onAlertsCountChange,
  onLogout,
  onNavigateTab,
  onGlobalRefresh
}) {
  const isSingleAdmin = isSingleAdminUser(currentUser);
  const section = VALID_ADMIN_SECTIONS.has(adminSection) ? adminSection : "overview";

  const [overview, setOverview] = useState(null);
  const [usersData, setUsersData] = useState({ users: [], availableRoles: [], availablePermissions: [] });
  const [devicesData, setDevicesData] = useState({ devices: [], unregisteredTelemetryDeviceIds: [], summary: {} });
  const [alertsData, setAlertsData] = useState(null);
  const [accessData, setAccessData] = useState(null);
  const [reportsData, setReportsData] = useState(null);
  const [logsData, setLogsData] = useState(null);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [alertsFilters, setAlertsFilters] = useState({
    search: "",
    severity: "All",
    status: "All",
    assignedTo: "All"
  });
  const [accessFilters, setAccessFilters] = useState({
    search: "",
    decision: "All",
    userEmail: "All",
    deviceId: "All",
    dateFrom: "",
    dateTo: ""
  });
  const [reportFilters, setReportFilters] = useState({
    granularity: "daily",
    dateFrom: "",
    dateTo: "",
    search: ""
  });
  const [logsFilters, setLogsFilters] = useState({
    search: "",
    actionType: "ALL",
    actorEmail: "all",
    status: "ALL",
    dateFrom: "",
    dateTo: ""
  });

  const notify = useCallback((type, text) => {
    setFeedback({ type, text });
  }, []);

  const loadSectionData = useCallback(async () => {
    if (!isSingleAdmin) return;
    setLoading(true);
    try {
      if (section === "overview") {
        const res = await edgeApi.admin.getOverview();
        setOverview(res);
        onAlertsCountChange?.(res?.telemetrySummary?.activeAlerts ?? 0);
      } else if (section === "users") {
        const res = await edgeApi.admin.getUsers();
        setUsersData(res);
      } else if (section === "devices") {
        const [devRes, usrRes] = await Promise.all([
          edgeApi.admin.getDevices(),
          edgeApi.admin.getUsers()
        ]);
        setDevicesData(devRes);
        if (usrRes?.users) setUsersData(usrRes);
      } else if (section === "alerts") {
        const res = await edgeApi.admin.getAlerts(alertsFilters);
        setAlertsData(res);
        if (typeof res?.counts?.open === "number" || typeof res?.counts?.investigating === "number") {
          onAlertsCountChange?.((res.counts.open ?? 0) + (res.counts.investigating ?? 0));
        }
      } else if (section === "access") {
        const [accRes, usrRes] = await Promise.all([
          edgeApi.admin.getAccessOverview(accessFilters),
          edgeApi.admin.getUsers()
        ]);
        setAccessData(accRes);
        if (usrRes?.users) setUsersData(usrRes);
      } else if (section === "reports") {
        const res = await edgeApi.admin.getReports(reportFilters);
        setReportsData(res);
      } else if (section === "logs") {
        const res = await edgeApi.admin.getLogs({ ...logsFilters, limit: 250 });
        setLogsData(res);
      }
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Failed to load administrator data.");
    } finally {
      setLoading(false);
    }
  }, [
    isSingleAdmin,
    section,
    alertsFilters,
    accessFilters,
    reportFilters,
    logsFilters,
    onAlertsCountChange,
    notify
  ]);

  useEffect(() => {
    void loadSectionData();
  }, [loadSectionData, refreshSignal]);

  if (!isSingleAdmin) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-950/30 p-8 text-center space-y-3 max-w-xl mx-auto mt-10">
        <ShieldAlert className="h-8 w-8 text-red-600 dark:text-red-400 mx-auto" />
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
          Administrator Access Restricted
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Centralized governance controls are restricted strictly to the authorized administrator account (
          <span className="font-mono">{PRIMARY_ADMIN_EMAIL}</span>).
        </p>
        <button
          type="button"
          onClick={() => onNavigateTab?.("dashboard")}
          className="px-4 py-2 rounded-lg bg-cyan-600 text-white text-xs font-semibold hover:bg-cyan-700 cursor-pointer"
        >
          Return to Operator Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role="status"
          className={`no-print rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs ${
            feedback.type === "error"
              ? "border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/35 text-red-800 dark:text-red-200"
              : "border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {feedback.type === "error" ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 text-current opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {section === "overview" && (
        <AdminOverviewSection
          overview={overview}
          loading={loading}
          onRefresh={() => void loadSectionData()}
          onSelectSection={(next) => onSelectAdminSection?.(next)}
        />
      )}

      {section === "users" && (
        <AdminUsersSection
          users={usersData.users || []}
          availableRoles={usersData.availableRoles || []}
          availablePermissions={usersData.availablePermissions || []}
          loading={loading}
          onUsersChanged={async () => {
            await loadSectionData();
            onGlobalRefresh?.();
          }}
          onNotify={notify}
        />
      )}

      {section === "devices" && (
        <AdminDevicesSection
          devices={devicesData.devices || []}
          unregisteredIds={devicesData.unregisteredTelemetryDeviceIds || []}
          users={usersData.users || []}
          summary={devicesData.summary || {}}
          loading={loading}
          onDevicesChanged={async () => {
            await loadSectionData();
            onGlobalRefresh?.();
          }}
          onNotify={notify}
        />
      )}

      {section === "alerts" && (
        <AdminAlertsSection
          data={alertsData}
          filters={alertsFilters}
          loading={loading}
          onChangeFilters={setAlertsFilters}
          onRefresh={async () => {
            await loadSectionData();
            onGlobalRefresh?.();
          }}
          onNotify={notify}
        />
      )}

      {section === "access" && (
        <AdminAccessControlSection
          data={accessData}
          usersData={usersData}
          filters={accessFilters}
          loading={loading}
          onChangeFilters={setAccessFilters}
          onRefresh={async () => {
            await loadSectionData();
            onGlobalRefresh?.();
          }}
          onNotify={notify}
        />
      )}

      {section === "reports" && (
        <AdminReportsSection
          data={reportsData}
          filters={reportFilters}
          loading={loading}
          onChangeFilters={setReportFilters}
          onNotify={notify}
        />
      )}

      {section === "logs" && (
        <AdminAuditLogsSection
          logsData={logsData}
          filters={logsFilters}
          loading={loading}
          onChangeFilters={setLogsFilters}
          onRefresh={() => void loadSectionData()}
          onNotify={notify}
        />
      )}

      {section === "settings" && (
        <AdminSettingsSection
          currentUser={currentUser}
          themePreference={themePreference}
          onSelectThemePreference={onSelectThemePreference}
          onUserUpdated={onUserUpdated}
          onLogout={onLogout}
          onNotify={notify}
        />
      )}
    </div>
  );
}

export { AdminDashboardPage };
