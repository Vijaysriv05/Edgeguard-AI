import {
  BarChart3,
  CalendarRange,
  Download,
  FileText,
  Printer,
  Search
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { edgeApi } from "../../services/api";
import { exportAdminReportPdf } from "../../utils/pdfReports";

function AdminReportsSection({ data, filters, loading, onChangeFilters, onNotify }) {
  const summary = data?.summary || {};
  const series = data?.timeSeries || [];
  const devicePerf = data?.devicePerformance || [];

  const handleDownloadCsv = async () => {
    try {
      await edgeApi.admin.downloadReportsCsv(filters);
      onNotify("success", "Admin analytical report CSV downloaded.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to download CSV.");
    }
  };

  const handleDownloadPdf = () => {
    try {
      exportAdminReportPdf(data || {});
      onNotify("success", "Admin analytical report PDF exported.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to generate PDF.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Reports &amp; Analytics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Platform-wide analytics covering user registrations, device activity, security alerts, and access activity with CSV &amp; PDF export.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDownloadCsv()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-400 hover:to-blue-500 shadow-md shadow-cyan-500/25 cursor-pointer whitespace-nowrap transition-all"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Filters & Granularity */}
      <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
            placeholder="Filter by event, device ID, zone, user..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
          />
        </div>
        <select
          value={filters.granularity}
          onChange={(e) => onChangeFilters({ ...filters, granularity: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
        >
          <option value="daily">Date-wise (Daily)</option>
          <option value="monthly">Monthly Summary</option>
          <option value="yearly">Yearly Summary</option>
        </select>
        <input
          type="date"
          aria-label="Report start date"
          value={filters.dateFrom}
          onChange={(e) => onChangeFilters({ ...filters, dateFrom: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
        />
        <input
          type="date"
          aria-label="Report end date"
          value={filters.dateTo}
          onChange={(e) => onChangeFilters({ ...filters, dateTo: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
        />
      </div>

      {/* Period Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "User Registrations", value: summary.registrations ?? 0, tone: "text-cyan-600 dark:text-cyan-400", highlight: true },
          { label: "Active Devices", value: summary.activeDevices ?? 0, tone: "text-indigo-600 dark:text-indigo-400" },
          { label: "Security Alerts", value: summary.alerts ?? 0, tone: "text-amber-600 dark:text-amber-400" },
          { label: "Critical Alerts", value: summary.criticalIncidents ?? 0, tone: "text-red-600 dark:text-red-400" },
          { label: "Access Granted", value: summary.accessGranted ?? 0, tone: "text-emerald-600 dark:text-emerald-400" },
          { label: "Access Denied", value: summary.accessDenied ?? 0, tone: "text-red-600 dark:text-red-400" }
        ].map((k) => (
          <div
            key={k.label}
            className={`rounded-xl p-4 ${
              k.highlight
                ? "edge-animated-border-subtle"
                : "border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322]"
            }`}
          >
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{k.label}</div>
            <div className={`mt-1 font-mono tabular-nums text-xl font-bold ${k.tone}`}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Security Alert &amp; Event Reports
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Aggregated across {filters.granularity} periods
          </p>
          {series.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              {loading ? "Aggregating report data..." : "No security alert series found for this date window."}
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B101D",
                      borderColor: "#1E293B",
                      borderRadius: "10px",
                      fontSize: "12px",
                      color: "#F1F5F9"
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Line type="monotone" dataKey="events" name="Security Events" stroke="#06B6D4" strokeWidth={2} />
                  <Line type="monotone" dataKey="alerts" name="Security Alerts" stroke="#F59E0B" strokeWidth={2} />
                  <Line type="monotone" dataKey="criticalIncidents" name="Critical Alerts" stroke="#EF4444" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
            User Registration &amp; Access Activity Reports
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Aggregated across {filters.granularity} periods
          </p>
          {series.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              No access or registration series recorded for this period.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B101D",
                      borderColor: "#1E293B",
                      borderRadius: "10px",
                      fontSize: "12px",
                      color: "#F1F5F9"
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="registrations" name="New Users" fill="#6366F1" />
                  <Bar dataKey="accessGranted" name="Access Granted" fill="#10B981" />
                  <Bar dataKey="accessDenied" name="Access Denied" fill="#EF4444" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Platform Date-wise Analytics Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-cyan-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Platform Date-Wise Analytics Summary ({series.length})
            </h3>
          </div>
          <span className="text-xs font-mono uppercase text-slate-400">{filters.granularity}</span>
        </div>
        {series.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No platform records matched this date filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#090E1A] border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">User Registrations</th>
                  <th className="py-3 px-4">Security Events</th>
                  <th className="py-3 px-4">Security Alerts</th>
                  <th className="py-3 px-4">Critical Alerts</th>
                  <th className="py-3 px-4">Access Granted</th>
                  <th className="py-3 px-4">Access Denied</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {series.map((row) => (
                  <tr key={row.period} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {row.period}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                      {row.registrations}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {row.events}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-amber-600 dark:text-amber-400">
                      {row.alerts}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-red-600 dark:text-red-400">
                      {row.criticalIncidents}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {row.accessGranted}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-red-600 dark:text-red-400">
                      {row.accessDenied}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Device Activity & Performance Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-cyan-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Device Activity Report
            </h3>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">{devicePerf.length} node(s)</span>
        </div>
        {devicePerf.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            No device activity recorded in this filter window.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#090E1A] border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4">Device ID</th>
                  <th className="py-3 px-4">Name &amp; Zone</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Events</th>
                  <th className="py-3 px-4">Alerts</th>
                  <th className="py-3 px-4">Avg Threat Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {devicePerf.map((d) => (
                  <tr key={d.deviceId} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {d.deviceId}
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 dark:text-slate-200">{d.name}</div>
                      <div className="text-[11px] text-slate-400">{d.zone}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">{d.status}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{d.eventCount}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{d.alertCount}</td>
                    <td className="py-3 px-4 font-mono tabular-nums font-semibold">{d.avgThreatScore}/100</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export { AdminReportsSection };
