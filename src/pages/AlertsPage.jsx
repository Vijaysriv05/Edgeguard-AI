import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Lightbulb,
  ShieldAlert,
  Siren,
  Volume2,
  VolumeX
} from "lucide-react";
import { useState } from "react";
import { EmptyState } from "../components/EmptyState";
import { SeverityIndicator } from "../components/SeverityBadge";
import { Tilt3DCard } from "../components/Tilt3DCard";
import { edgeApi, playSimulatedBuzzerPulse } from "../services/api";
const CATEGORIES = [
  { value: "All", label: "All Categories" },
  { value: "SENSOR_FUSION", label: "Sensor Fusion" },
  { value: "SENSOR_OFFLINE", label: "Sensor Offline" },
  { value: "FACE_VERIFICATION", label: "Face Verification" },
  { value: "LIVENESS_CHECK", label: "Liveness Check" },
  { value: "ACCESS_DENIED", label: "Access Denied" },
  { value: "REPEATED_ACCESS_FAILURE", label: "Repeated Failures (3+)" }
];
function AlertsPage({ alerts, simulatedOutputs, onRefresh }) {
  const [severityFilter, setSeverityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("all");
  const [busyId, setBusyId] = useState(null);
  const [audioMuted, setAudioMuted] = useState(false);
  const filtered = alerts.filter((a) => {
    if (severityFilter !== "All" && a.severity !== severityFilter) return false;
    if (categoryFilter !== "All" && (a.category ?? "SENSOR_FUSION") !== categoryFilter) return false;
    if (statusFilter === "active" && a.resolved) return false;
    if (statusFilter === "resolved" && !a.resolved) return false;
    return true;
  });
  const activeCriticalAlerts = alerts.filter((a) => a.severity === "Critical" && !a.resolved);
  const handleAction = async (id, action) => {
    setBusyId(id);
    try {
      if (action === "acknowledge") await edgeApi.acknowledgeAlert(id);
      else if (action === "resolve") await edgeApi.resolveAlert(id);
      else await edgeApi.markAlertRead(id);
      onRefresh();
    } finally {
      setBusyId(null);
    }
  };
  const handleSilenceOutputs = async () => {
    await edgeApi.silenceOutputs();
    onRefresh();
  };
  const handleTestBuzzerSound = () => {
    if (!audioMuted) {
      playSimulatedBuzzerPulse();
    }
  };
  return <div className="space-y-6">
      {
    /* Software Alert Actuator Console */
  }
      <section className="relative rounded-2xl bg-white/95 dark:bg-[#0D1322]/95 border border-slate-200 dark:border-slate-800/80 p-5 space-y-4 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Alert Output Indicators
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Triggered automatically from sensor threshold breaches, offline sensors, denied biometric access, liveness failures, and repeated attempts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
    type="button"
    onClick={handleTestBuzzerSound}
    disabled={audioMuted}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
  >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Test Buzzer Tone</span>
            </button>
            <button
    type="button"
    onClick={() => setAudioMuted(!audioMuted)}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#090E1A] text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 cursor-pointer"
  >
              {audioMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{audioMuted ? "Audio Muted" : "Audio Enabled"}</span>
            </button>
            <button
    type="button"
    onClick={() => void handleSilenceOutputs()}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/30 hover:bg-red-100 cursor-pointer"
  >
              <VolumeX className="h-3.5 w-3.5" />
              <span>Silence All Outputs</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          <Tilt3DCard className="rounded-xl">
            <div
    className={`h-full rounded-xl p-4 border flex items-center justify-between ${simulatedOutputs.buzzerActive ? "bg-red-50 dark:bg-red-950/40 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.35)]" : "bg-slate-50 dark:bg-[#090E1A] border-slate-200 dark:border-slate-800/70"}`}
  >
            <div className="flex items-center gap-3">
              <div
    className={`h-10 w-10 rounded-lg flex items-center justify-center border ${simulatedOutputs.buzzerActive ? "bg-red-100 dark:bg-red-500/20 border-red-300 dark:border-red-500/40 text-red-600 dark:text-red-300" : "bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-400"}`}
  >
                <Volume2 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                  Piezo Buzzer
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Audible critical siren
                </div>
              </div>
            </div>
            <span
    className={`font-mono text-xs font-bold ${simulatedOutputs.buzzerActive ? "text-red-600 dark:text-red-400" : "text-slate-400"}`}
  >
              {simulatedOutputs.buzzerActive ? "ACTIVE" : "OFF"}
            </span>
            </div>
          </Tilt3DCard>

          <Tilt3DCard className="rounded-xl">
            <div
    className={`h-full rounded-xl p-4 border flex items-center justify-between ${simulatedOutputs.warningLedActive ? "bg-amber-50 dark:bg-amber-950/40 border-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.35)]" : "bg-slate-50 dark:bg-[#090E1A] border-slate-200 dark:border-slate-800/70"}`}
  >
            <div className="flex items-center gap-3">
              <div
    className={`h-10 w-10 rounded-lg flex items-center justify-center border ${simulatedOutputs.warningLedActive ? "bg-amber-100 dark:bg-amber-500/20 border-amber-300 dark:border-amber-500/40 text-amber-600 dark:text-amber-300" : "bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-400"}`}
  >
                <Lightbulb className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                  Warning LED
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Perimeter amber beacon
                </div>
              </div>
            </div>
            <span
    className={`font-mono text-xs font-bold ${simulatedOutputs.warningLedActive ? "text-amber-600 dark:text-amber-400" : "text-slate-400"}`}
  >
              {simulatedOutputs.warningLedActive ? "ILLUMINATED" : "OFF"}
            </span>
            </div>
          </Tilt3DCard>

          <Tilt3DCard className="rounded-xl">
            <div
    className={`h-full rounded-xl p-4 border flex items-center justify-between ${simulatedOutputs.criticalAlarmActive ? "bg-red-50 dark:bg-red-950/50 border-red-500 shadow-[0_0_25px_rgba(239,68,68,0.45)]" : "bg-slate-50 dark:bg-[#090E1A] border-slate-200 dark:border-slate-800/70"}`}
  >
            <div className="flex items-center gap-3">
              <div
    className={`h-10 w-10 rounded-lg flex items-center justify-center border ${simulatedOutputs.criticalAlarmActive ? "bg-red-100 dark:bg-red-500/25 border-red-300 dark:border-red-500/50 text-red-600 dark:text-red-300" : "bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-400"}`}
  >
                <Siren className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                  Critical Alarm State
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Incident escalation latch
                </div>
              </div>
            </div>
            <span
    className={`font-mono text-xs font-bold ${simulatedOutputs.criticalAlarmActive ? "text-red-600 dark:text-red-400" : "text-slate-400"}`}
  >
              {simulatedOutputs.criticalAlarmActive ? "TRIGGERED" : "CLEAR"}
            </span>
            </div>
          </Tilt3DCard>
        </div>
      </section>

      {
    /* Active Critical Alerts */
  }
      {activeCriticalAlerts.length > 0 && <section className="rounded-2xl bg-red-50/80 dark:bg-red-950/25 border border-red-200 dark:border-red-500/35 p-5 space-y-3">
          <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
            <ShieldAlert className="h-5 w-5" />
            <h3 className="font-display text-sm font-semibold">
              Active Critical Alerts ({activeCriticalAlerts.length})
            </h3>
          </div>
          <div className="space-y-3">
            {activeCriticalAlerts.map((alert, idx) => <div
    key={alert.id || alert._id || `crit-${alert.timestamp}-${idx}`}
    className="rounded-xl bg-white dark:bg-[#0B101D] border border-red-200 dark:border-red-500/30 p-4 flex flex-wrap items-start justify-between gap-4"
  >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-red-700 dark:text-red-300">
                    <span>{alert.eventCode}</span>
                    {alert.category && <span>· {alert.category}</span>}
                    {alert.zone && <span>· {alert.zone}</span>}
                    <span>· {new Date(alert.timestamp).toLocaleString()}</span>
                  </div>
                  <div className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {alert.title}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300">{alert.message}</p>
                  <p className="text-xs text-red-800 dark:text-red-200/90 pt-1">
                    <strong>Recommended Response:</strong> {alert.recommendedResponse}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!alert.acknowledged && <button
    type="button"
    disabled={busyId === alert.id}
    onClick={() => void handleAction(alert.id, "acknowledge")}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-500/35 hover:bg-amber-200 cursor-pointer"
  >
                      <Check className="h-3.5 w-3.5" />
                      <span>Acknowledge</span>
                    </button>}
                  <button
    type="button"
    disabled={busyId === alert.id}
    onClick={() => void handleAction(alert.id, "resolve")}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 cursor-pointer"
  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Resolve</span>
                  </button>
                </div>
              </div>)}
          </div>
        </section>}

      {
    /* Filter Bar & Full Alert History */
  }
      <section className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 overflow-hidden shadow-xs dark:shadow-none">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Persisted Alert Queue &amp; History ({filtered.length})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
    aria-label="Filter Alert Category"
    value={categoryFilter}
    onChange={(e) => setCategoryFilter(e.target.value)}
    className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200"
  >
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>
                  {c.label}
                </option>)}
            </select>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800">
              {["All", "Critical", "Warning", "Suspicious", "Low Risk"].map((sev) => <button
    key={sev}
    type="button"
    onClick={() => setSeverityFilter(sev)}
    className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${severityFilter === sev ? "bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900"}`}
  >
                  {sev}
                </button>)}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800">
              {["all", "active", "resolved"].map((st) => <button
    key={st}
    type="button"
    onClick={() => setStatusFilter(st)}
    className={`px-2.5 py-1 rounded text-xs font-medium capitalize cursor-pointer transition-colors ${statusFilter === st ? "bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900"}`}
  >
                  {st}
                </button>)}
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800/60">
          {alerts.length === 0 ? <div className="p-6">
              <EmptyState
    icon={Bell}
    title="No records available yet"
    description="Alerts appear automatically from sensor threshold breaches, offline channels, or failed biometric access."
  />
            </div> : filtered.length === 0 ? <div className="p-6">
              <EmptyState
    compact
    icon={Bell}
    title="No matching alerts"
    description="No alerts match the selected filter criteria."
  />
            </div> : filtered.map((alert, idx) => <div
    key={alert.id || alert._id || `alt-${alert.timestamp}-${idx}`}
    className={`p-4 flex flex-wrap items-start justify-between gap-4 transition-colors ${!alert.read ? "bg-cyan-50/40 dark:bg-slate-900/50" : "hover:bg-slate-50 dark:hover:bg-slate-800/25"}`}
  >
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityIndicator classification={alert.severity} compact />
                    <span className="font-mono text-xs text-cyan-700 dark:text-cyan-300">
                      {alert.eventCode}
                    </span>
                    {alert.category && <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {alert.category}
                      </span>}
                    {alert.zone && <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {alert.zone}
                      </span>}
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {new Date(alert.timestamp).toLocaleString()}
                    </span>
                    {!alert.read && <span className="text-[11px] font-mono text-cyan-700 dark:text-cyan-400 font-semibold">
                        UNREAD
                      </span>}
                    {alert.resolved && <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                        RESOLVED
                      </span>}
                    {!alert.resolved && alert.acknowledged && <span className="text-[11px] font-mono text-amber-600 dark:text-amber-300">
                        ACKNOWLEDGED
                      </span>}
                  </div>

                  <div className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {alert.title}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {alert.message}
                  </p>
                  <div className="flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>Response: {alert.recommendedResponse}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!alert.read && <button
    type="button"
    disabled={busyId === alert.id}
    onClick={() => void handleAction(alert.id, "read")}
    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 cursor-pointer"
  >
                      Mark Read
                    </button>}
                  {!alert.acknowledged && !alert.resolved && <button
    type="button"
    disabled={busyId === alert.id}
    onClick={() => void handleAction(alert.id, "acknowledge")}
    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30 hover:bg-amber-200 cursor-pointer"
  >
                      Acknowledge
                    </button>}
                  {!alert.resolved && <button
    type="button"
    disabled={busyId === alert.id}
    onClick={() => void handleAction(alert.id, "resolve")}
    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30 hover:bg-emerald-200 cursor-pointer"
  >
                      Resolve
                    </button>}
                </div>
              </div>)}
        </div>
      </section>
    </div>;
}
export {
  AlertsPage
};
