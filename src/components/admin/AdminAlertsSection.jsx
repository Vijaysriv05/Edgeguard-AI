import {
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Search,
  UserPlus,
  X
} from "lucide-react";
import { useState } from "react";
import { edgeApi } from "../../services/api";

function AdminAlertsSection({
  data,
  filters,
  loading,
  onChangeFilters,
  onRefresh,
  onNotify
}) {
  const alerts = data?.alerts || [];
  const counts = data?.counts || {};
  const assignees = data?.authorizedAssignees || [];

  const [selectedAlert, setSelectedAlert] = useState(null);
  const [nextStatus, setNextStatus] = useState("Investigating");
  const [assigneeEmail, setAssigneeEmail] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const openInspector = (alert) => {
    setSelectedAlert(alert);
    setNextStatus(alert.incidentStatus || "Open");
    setAssigneeEmail(alert.assignedToEmail || "");
    setNote("");
  };

  const handleQuickAcknowledge = async (alert) => {
    try {
      const res = await edgeApi.admin.updateAlertIncident(alert.id, {
        acknowledge: true,
        incidentStatus: "Investigating"
      });
      onNotify("success", `Alert ${alert.eventCode} acknowledged.`);
      if (selectedAlert?.id === alert.id) setSelectedAlert(res.alert);
      await onRefresh();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to acknowledge alert.");
    }
  };

  const handleSaveIncident = async (e) => {
    e.preventDefault();
    if (!selectedAlert) return;
    setSaving(true);
    try {
      const res = await edgeApi.admin.updateAlertIncident(selectedAlert.id, {
        incidentStatus: nextStatus,
        assignedToEmail: assigneeEmail,
        note: note.trim()
      });
      onNotify("success", res.message || "Security alert updated.");
      setSelectedAlert(res.alert);
      setNote("");
      await onRefresh();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to update alert.");
    } finally {
      setSaving(false);
    }
  };

  const handleResolveAll = async () => {
    try {
      const res = await edgeApi.admin.runMaintenance("RESOLVE_ALL_ALERTS");
      onNotify("success", res.message || "All unresolved security alerts marked resolved.");
      await onRefresh();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to resolve open alerts.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Security Alerts
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Centralized platform alerts across Critical, High, Medium, and Low severity levels with acknowledgement and resolution tracking.
          </p>
        </div>

        {(counts.open > 0 || counts.investigating > 0) && (
          <button
            type="button"
            onClick={() => void handleResolveAll()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap shrink-0"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Resolve All Open</span>
          </button>
        )}
      </div>

      {/* Queue Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: "Total Alerts", value: counts.total ?? 0, color: "text-slate-900 dark:text-slate-100" },
          { label: "Critical Active", value: counts.critical ?? 0, color: "text-red-600 dark:text-red-400" },
          { label: "Unresolved (Open)", value: counts.open ?? 0, color: "text-amber-600 dark:text-amber-400" },
          { label: "Investigating", value: counts.investigating ?? 0, color: "text-cyan-600 dark:text-cyan-400" },
          { label: "Resolved", value: counts.resolved ?? 0, color: "text-emerald-600 dark:text-emerald-400" }
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4"
          >
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{card.label}</div>
            <div className={`mt-1 font-mono tabular-nums text-xl font-bold ${card.color}`}>
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
            placeholder="Search alert title, code, device..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
          />
        </div>
        <select
          value={filters.severity}
          onChange={(e) => onChangeFilters({ ...filters, severity: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
        >
          <option value="All">All Severities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <select
          value={filters.status}
          onChange={(e) => onChangeFilters({ ...filters, status: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
        >
          <option value="All">All Alert Statuses</option>
          <option value="Open">Unresolved (Open)</option>
          <option value="Investigating">Investigating</option>
          <option value="Resolved">Resolved</option>
        </select>
        <select
          value={filters.assignedTo}
          onChange={(e) => onChangeFilters({ ...filters, assignedTo: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
        >
          <option value="All">All Assignees</option>
          <option value="unassigned">Unassigned Only</option>
          {assignees.map((u) => (
            <option key={u.id} value={u.email}>
              {u.fullName} ({u.email})
            </option>
          ))}
        </select>
      </div>

      {/* Alert List */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] divide-y divide-slate-100 dark:divide-slate-800/80">
        {loading && alerts.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500">Loading security alerts...</div>
        ) : alerts.length === 0 ? (
          <div className="py-16 text-center space-y-2 px-4">
            <BellRing className="h-7 w-7 text-slate-400 mx-auto" />
            <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No security alerts match your current filters
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Genuine anomalies and denied access alerts will appear here when triggered.
            </p>
          </div>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id}
              className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                  <span
                    className={`font-bold ${
                      alert.priorityLevel === "Critical"
                        ? "text-red-600 dark:text-red-400"
                        : alert.priorityLevel === "High"
                          ? "text-amber-600 dark:text-amber-400"
                          : alert.priorityLevel === "Medium"
                            ? "text-blue-600 dark:text-blue-400"
                            : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {alert.priorityLevel}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span
                    className={`font-semibold ${
                      alert.incidentStatus === "Resolved"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : alert.incidentStatus === "Investigating"
                          ? "text-cyan-600 dark:text-cyan-400"
                          : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {alert.incidentStatus}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {alert.eventCode} · {alert.deviceId} · {alert.zone}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {alert.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                  {alert.message}
                </p>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  <span>Account: {alert.ownerName}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Assignee: {alert.assignedToName ? `${alert.assignedToName} (${alert.assignedToEmail})` : "Unassigned"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{new Date(alert.timestamp).toLocaleString()}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!alert.acknowledged && alert.incidentStatus === "Open" && (
                  <button
                    type="button"
                    onClick={() => void handleQuickAcknowledge(alert)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-500/35 text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10 cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    <span>Acknowledge</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openInspector(alert)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:border-cyan-500 cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Update Status</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Alert Details & Triage Modal */}
      {selectedAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="font-bold text-cyan-600 dark:text-cyan-400">
                    {selectedAlert.eventCode}
                  </span>
                  <span className="text-slate-400">
                    {selectedAlert.priorityLevel} · {selectedAlert.incidentStatus}
                  </span>
                </div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {selectedAlert.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAlert(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090E1A]/80 p-4 space-y-2">
                <div className="text-slate-700 dark:text-slate-200 leading-relaxed">
                  {selectedAlert.message}
                </div>
                {selectedAlert.recommendedResponse && (
                  <div className="text-[11px] text-cyan-700 dark:text-cyan-300 font-medium">
                    Recommended Action: {selectedAlert.recommendedResponse}
                  </div>
                )}
              </div>

              <form onSubmit={(e) => void handleSaveIncident(e)} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Alert Status
                    </label>
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
                    >
                      <option value="Open">Open (Unresolved)</option>
                      <option value="Investigating">Investigating</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Assign Responder
                    </label>
                    <select
                      value={assigneeEmail}
                      onChange={(e) => setAssigneeEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Unassigned</option>
                      {assignees.map((u) => (
                        <option key={u.id} value={u.email}>
                          {u.fullName} ({u.role})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Resolution / Investigation Note
                  </label>
                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Document investigation findings or mitigation steps..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{saving ? "Updating..." : "Save Alert Update"}</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <h4 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-cyan-500" />
                  <span>Action History</span>
                </h4>
                {(selectedAlert.actionHistory || []).length === 0 ? (
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                    No administrative actions recorded on this alert yet.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {selectedAlert.actionHistory.map((h) => (
                      <div
                        key={h.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {h.action}
                          </div>
                          {h.note && <div className="text-slate-600 dark:text-slate-300 mt-0.5">{h.note}</div>}
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            By {h.actorName} ({h.actorEmail})
                          </div>
                        </div>
                        <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                          {new Date(h.timestamp).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { AdminAlertsSection };
