import { Download, History, RefreshCw, Search } from "lucide-react";
import { edgeApi } from "../../services/api";

function AdminAuditLogsSection({
  logsData,
  filters,
  loading,
  onChangeFilters,
  onRefresh,
  onNotify
}) {
  const logs = logsData?.logs || [];
  const actors = logsData?.actors || [];
  const actionTypes = logsData?.actionTypes || [];

  const handleExportCsv = async () => {
    try {
      await edgeApi.admin.downloadLogsCsv(filters);
      onNotify("success", "Activity logs CSV exported.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to export activity logs.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Activity Logs
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track user registrations, logins, logouts, account status changes, role updates, device events, and alert updates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-400 hover:to-blue-500 shadow-md shadow-cyan-500/25 cursor-pointer whitespace-nowrap transition-all"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
            placeholder="Search log code, user, action, details..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
          />
        </div>
        <select
          value={filters.actionType}
          onChange={(e) => onChangeFilters({ ...filters, actionType: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
        >
          <option value="ALL">All Activity Types</option>
          {actionTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={filters.actorEmail}
          onChange={(e) => onChangeFilters({ ...filters, actorEmail: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
        >
          <option value="all">All Responsible Users</option>
          {actors.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => onChangeFilters({ ...filters, status: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
        >
          <option value="ALL">All Outcomes</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="WARNING">WARNING</option>
          <option value="FAILED">FAILED</option>
        </select>
        <div className="flex gap-1.5">
          <input
            type="date"
            aria-label="Activity logs from date"
            value={filters.dateFrom}
            onChange={(e) => onChangeFilters({ ...filters, dateFrom: e.target.value })}
            className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-[11px] text-slate-900 dark:text-slate-100"
          />
          <input
            type="date"
            aria-label="Activity logs to date"
            value={filters.dateTo}
            onChange={(e) => onChangeFilters({ ...filters, dateTo: e.target.value })}
            className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-[11px] text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Activity Log Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] overflow-hidden">
        {logs.length === 0 ? (
          <div className="py-16 text-center space-y-2 px-4">
            <History className="h-7 w-7 text-slate-400 mx-auto" />
            <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No activity log entries match your filters
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#090E1A] border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Responsible User</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-4">Outcome</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                        {l.actionType}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 truncate max-w-[200px]">
                        {l.logCode} · {l.resource}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{l.actorName}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {l.actorEmail} · {l.actorRole}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-md">
                      {l.details}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-mono text-xs font-semibold ${
                          l.status === "SUCCESS"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : l.status === "FAILED"
                              ? "text-red-600 dark:text-red-400"
                              : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(l.timestamp).toLocaleString()}
                    </td>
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

export { AdminAuditLogsSection };
