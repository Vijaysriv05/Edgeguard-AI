import { Download, FileSpreadsheet, FileText, Info, ScanFace } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { EmptyState } from "../components/EmptyState";
import { Tilt3DCard } from "../components/Tilt3DCard";
import { edgeApi } from "../services/api";
import {
  exportSingleEventPdf,
  exportSpecificAnalyticsPdf
} from "../utils/pdfReports";
const EMPTY_STATE_MESSAGE = "No sensor readings available. Please enter sensor values manually.";
function AnalyticsPage({ refreshSignal }) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [data, setData] = useState(null);
  const [thresholds, setThresholds] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pdfTarget, setPdfTarget] = useState("pir");
  const [selectedEventCode, setSelectedEventCode] = useState("");
  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState(null);
  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [res, settingsRes] = await Promise.all([
        edgeApi.getAnalytics(dateFrom || void 0, dateTo || void 0),
        edgeApi.getSettings().catch(() => null)
      ]);
      setData(res);
      if (settingsRes?.settings?.sensorThresholds) {
        setThresholds(settingsRes.settings.sensorThresholds);
      }
      if (res.scoreTrends.length > 0) {
        setSelectedEventCode(
          (prev) => prev && res.scoreTrends.some((t) => t.eventCode === prev) ? prev : res.scoreTrends[res.scoreTrends.length - 1].eventCode
        );
      } else {
        setSelectedEventCode("");
      }
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, refreshSignal]);
  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);
  const handleDownloadConsolidatedCsv = async () => {
    setExportBusy(true);
    setExportError(null);
    try {
      await edgeApi.downloadConsolidatedCsv(dateFrom || void 0, dateTo || void 0);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Failed to download consolidated CSV.");
    } finally {
      setExportBusy(false);
    }
  };
  const handleDownloadSpecificPdf = async () => {
    if (!data) return;
    setExportError(null);
    if (pdfTarget === "single-event") {
      if (!selectedEventCode) {
        setExportError("Select a specific submission event code to export its PDF report.");
        return;
      }
      setExportBusy(true);
      try {
        const event = await edgeApi.getEventById(selectedEventCode);
        exportSingleEventPdf(event);
      } catch (err) {
        setExportError(
          err instanceof Error ? err.message : "Unable to fetch selected submission for PDF export."
        );
      } finally {
        setExportBusy(false);
      }
      return;
    }
    exportSpecificAnalyticsPdf(data, {
      focus: pdfTarget,
      dateFrom: dateFrom || void 0,
      dateTo: dateTo || void 0,
      thresholds
    });
  };
  const handleExportJsonReport = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "edgeguard-analytics-report.json";
    a.click();
    URL.revokeObjectURL(url);
  };
  if (loading || !data) {
    return <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80" />
          <div className="h-72 rounded-xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80" />
        </div>
      </div>;
  }
  const accessChartData = data.accessStats ? [
    { metric: "Granted", count: data.accessStats.granted },
    { metric: "Denied", count: data.accessStats.denied },
    { metric: "Manual Req", count: data.accessStats.manualRequired },
    { metric: "Liveness Pass", count: data.accessStats.livenessPassed },
    { metric: "Liveness Fail", count: data.accessStats.livenessFailed }
  ] : [];
  return <div className="space-y-6">
      {
    /* Filter & Export Header */
  }
      <section className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 p-5 space-y-4 shadow-xs dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Analytics, Biometric Metrics &amp; Consolidated Exports
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Download the total consolidated dataset as CSV or export a specific item as PDF ({data.totalAnalyzedEvents} analyzed).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
    type="date"
    value={dateFrom}
    onChange={(e) => setDateFrom(e.target.value)}
    aria-label="Filter Date From"
    className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
  />
            <input
    type="date"
    value={dateTo}
    onChange={(e) => setDateTo(e.target.value)}
    aria-label="Filter Date To"
    className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
  />
            <button
    type="button"
    disabled={exportBusy}
    onClick={() => void handleDownloadConsolidatedCsv()}
    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 disabled:opacity-50 cursor-pointer whitespace-nowrap"
  >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Download Consolidated CSV</span>
            </button>
            <button
    type="button"
    onClick={handleExportJsonReport}
    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 cursor-pointer whitespace-nowrap"
  >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {
    /* Specific Item PDF Export Bar */
  }
        <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-200">
              Specific PDF Export
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Choose one specific sensor channel, chronological timeline, single submission, or full overview to download as PDF.
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
    aria-label="Specific PDF Scope"
    value={pdfTarget}
    onChange={(e) => setPdfTarget(e.target.value)}
    className="px-3 py-2 rounded-lg bg-white dark:bg-[#0D1322] border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
  >
              <option value="pir">Specific Sensor: PIR Motion (%)</option>
              <option value="acoustic">Specific Sensor: Acoustic (dB)</option>
              <option value="vibration">Specific Sensor: Piezo Vibration (%)</option>
              <option value="timeline">Specific Section: Threat Score &amp; Timeline</option>
              <option value="single-event">Specific Submission (by Event Code)</option>
              <option value="full">Full Analytics Overview</option>
            </select>

            {pdfTarget === "single-event" && <select
    aria-label="Select Specific Event Code"
    value={selectedEventCode}
    onChange={(e) => setSelectedEventCode(e.target.value)}
    disabled={data.scoreTrends.length === 0}
    className="px-3 py-2 rounded-lg bg-white dark:bg-[#0D1322] border border-slate-300 dark:border-slate-700 text-xs font-mono text-cyan-700 dark:text-cyan-300 disabled:opacity-50"
  >
                {data.scoreTrends.length === 0 ? <option value="">No submissions yet</option> : [...data.scoreTrends].reverse().map((row) => <option key={row.eventCode} value={row.eventCode}>
                      {row.eventCode} · {row.overallStatus} ({row.threatScore}/100)
                    </option>)}
              </select>}

            <button
    type="button"
    disabled={exportBusy || pdfTarget === "single-event" && !selectedEventCode}
    onClick={() => void handleDownloadSpecificPdf()}
    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-700 dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-50 cursor-pointer whitespace-nowrap"
  >
              <FileText className="h-3.5 w-3.5" />
              <span>Download Specific PDF</span>
            </button>
          </div>
        </div>

        {exportError && <div className="rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-300 dark:border-red-500/35 px-4 py-2 text-xs text-red-900 dark:text-red-200">
            {exportError}
          </div>}

        <div className="rounded-lg bg-blue-50 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-500/25 px-4 py-2.5 flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
          <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <span>{data.evaluationNote}</span>
        </div>
      </section>

      {
    /* Status & Summary Cards */
  }
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <Tilt3DCard className="rounded-2xl">
          <div className="h-full rounded-2xl edge-animated-border-subtle p-4 flex flex-col justify-between">
            <div className="text-xs text-slate-500 dark:text-slate-400">Normal Submissions</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">
              {data.statusSummary.normal}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Fusion Safe: {data.severitySummary.safe} · Low Risk: {data.severitySummary.lowRisk}
            </div>
          </div>
        </Tilt3DCard>

        <Tilt3DCard className="rounded-2xl">
          <div className="h-full rounded-2xl edge-animated-border-subtle p-4 flex flex-col justify-between">
            <div className="text-xs text-slate-500 dark:text-slate-400">Warning Submissions</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400 mt-2">
              {data.statusSummary.warning}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Fusion Suspicious: {data.severitySummary.suspicious}
            </div>
          </div>
        </Tilt3DCard>

        <Tilt3DCard className="rounded-2xl">
          <div className="h-full rounded-2xl edge-animated-border-subtle p-4 flex flex-col justify-between">
            <div className="text-xs text-slate-500 dark:text-slate-400">Critical Submissions</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-red-600 dark:text-red-400 mt-2">
              {data.statusSummary.critical}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Fusion Critical: {data.severitySummary.critical}
            </div>
          </div>
        </Tilt3DCard>

        <Tilt3DCard className="rounded-2xl">
          <div className="h-full rounded-2xl edge-animated-border-subtle p-4 flex flex-col justify-between">
            <div className="text-xs text-slate-500 dark:text-slate-400">Damped Single-Sensor Spikes</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-sky-600 dark:text-sky-400 mt-2">
              {data.dampedFalseAlarmCount}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Single-channel anomalies suppressed by fusion
            </div>
          </div>
        </Tilt3DCard>
      </section>

      {
    /* Biometric Access & Eye-Liveness Statistics */
  }
      {data.accessStats && <section className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 p-5 space-y-4 shadow-xs dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ScanFace className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Biometric Access Decisions &amp; Liveness Outcomes
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {data.accessStats.totalAttempts} total access attempts · {data.accessStats.enrolledProfiles} enrolled profiles
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500 dark:text-slate-400">Access Granted</div>
                <div className="font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  {data.accessStats.granted}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500 dark:text-slate-400">Access Denied</div>
                <div className="font-mono text-xl font-bold text-red-600 dark:text-red-400 mt-1">
                  {data.accessStats.denied}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500 dark:text-slate-400">Manual Req.</div>
                <div className="font-mono text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                  {data.accessStats.manualRequired}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500 dark:text-slate-400">Liveness Passed</div>
                <div className="font-mono text-xl font-bold text-cyan-700 dark:text-cyan-400 mt-1">
                  {data.accessStats.livenessPassed}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500 dark:text-slate-400">Liveness Failed</div>
                <div className="font-mono text-xl font-bold text-red-600 dark:text-red-400 mt-1">
                  {data.accessStats.livenessFailed}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500 dark:text-slate-400">Undetermined</div>
                <div className="font-mono text-xl font-bold text-slate-600 dark:text-slate-300 mt-1">
                  {data.accessStats.livenessUndetermined}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={accessChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="metric" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" name="Events" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>}

      {data.totalAnalyzedEvents === 0 ? <EmptyState
    icon={FileText}
    title="No records available yet"
    description={EMPTY_STATE_MESSAGE}
  /> : <>
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            <div className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 p-5 shadow-xs dark:shadow-none">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Threat Score &amp; Confidence Trends
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Chronological evolution across persisted submissions
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.scoreTrends} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                    <XAxis dataKey="time" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} domain={[0, 100]} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Area type="monotone" dataKey="threatScore" name="Threat Score" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.2} />
                    <Area type="monotone" dataKey="confidence" name="Confidence (%)" stroke="#06B6D4" fill="#06B6D4" fillOpacity={0.14} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 p-5 shadow-xs dark:shadow-none">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Sensor Activation Frequency
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Threshold-triggered submissions vs. nominal readings per sensor
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.sensorActivationFrequency} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                    <XAxis dataKey="sensor" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="triggered" name="Warning/Critical Triggers" fill="#EF4444" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="nominal" name="Normal Readings" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 p-5 shadow-xs dark:shadow-none">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Sensor Reliability vs. Average Contribution
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Configured reliability weight (%) alongside average fusion share (%) across persisted records
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.reliabilityComparison} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="sensor" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} domain={[0, 100]} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="configuredReliability" name="Configured Reliability (%)" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="avgContribution" name="Avg Contribution (%)" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>}
    </div>;
}
export {
  AnalyticsPage
};
