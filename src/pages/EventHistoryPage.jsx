import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  QrCode,
  ScanFace,
  Search,
  ShieldCheck,
  X
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { SeverityIndicator, scoreColorClass } from "../components/SeverityBadge";
import { downloadAuthenticatedFile, edgeApi } from "../services/api";
import { exportSingleEventPdf } from "../utils/pdfReports";
function EventHistoryPage({ refreshSignal, onInspectInFusion }) {
  const [subTab, setSubTab] = useState("sensors");
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("timestamp");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [accessAttempts, setAccessAttempts] = useState([]);
  const [livenessChecks, setLivenessChecks] = useState([]);
  const [qrLogs, setQrLogs] = useState([]);
  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const [evRes, accRes, livRes, qrRes] = await Promise.all([
        edgeApi.getEvents({
          search,
          severity,
          dateFrom,
          dateTo,
          sortBy,
          sortDir,
          page,
          pageSize: 12
        }),
        edgeApi.getAccessAttempts(100).catch(() => ({ attempts: [], total: 0 })),
        edgeApi.getLivenessHistory(60).catch(() => ({ items: [], total: 0 })),
        edgeApi.getQrHistory(50).catch(() => ({ logs: [], totalSessions: 0, totalScans: 0, databaseName: "edgeguard" }))
      ]);
      setItems(evRes.items);
      setTotal(evRes.total);
      setTotalPages(evRes.totalPages);
      setAccessAttempts(accRes.attempts);
      setLivenessChecks(livRes.items);
      setQrLogs(qrRes.logs);
    } finally {
      setLoading(false);
    }
  }, [search, severity, dateFrom, dateTo, sortBy, sortDir, page, refreshSignal]);
  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);
  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir(sortDir === "desc" ? "asc" : "desc");
    } else {
      setSortBy(col);
      setSortDir("desc");
    }
    setPage(1);
  };
  const handleExportCsv = async () => {
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    if (severity !== "All") qs.set("severity", severity);
    if (dateFrom) qs.set("dateFrom", dateFrom);
    if (dateTo) qs.set("dateTo", dateTo);
    await downloadAuthenticatedFile(
      `/api/events/export/csv?${qs.toString()}`,
      "edgeguard-sensor-history.csv"
    );
  };
  const hasActiveFilters = Boolean(search || severity !== "All" || dateFrom || dateTo);
  return <div className="space-y-6">
      {
    /* Category Sub-Tabs */
  }
      <section className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 p-3 flex flex-wrap items-center justify-between gap-3 shadow-xs dark:shadow-none">
        <div className="flex flex-wrap items-center gap-2">
          <button
    type="button"
    onClick={() => setSubTab("sensors")}
    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${subTab === "sensors" ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25 scale-[1.01]" : "bg-slate-100 dark:bg-[#090E1A] text-slate-700 dark:text-slate-300"}`}
  >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Sensor Analyses ({total})</span>
          </button>

          <button
    type="button"
    onClick={() => setSubTab("access")}
    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${subTab === "access" ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25 scale-[1.01]" : "bg-slate-100 dark:bg-[#090E1A] text-slate-700 dark:text-slate-300"}`}
  >
            <ScanFace className="h-3.5 w-3.5" />
            <span>Access &amp; Face History ({accessAttempts.length})</span>
          </button>

          <button
    type="button"
    onClick={() => setSubTab("liveness")}
    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${subTab === "liveness" ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25 scale-[1.01]" : "bg-slate-100 dark:bg-[#090E1A] text-slate-700 dark:text-slate-300"}`}
  >
            <Eye className="h-3.5 w-3.5" />
            <span>Liveness Checks ({livenessChecks.length})</span>
          </button>

          <button
    type="button"
    onClick={() => setSubTab("qr")}
    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${subTab === "qr" ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25 scale-[1.01]" : "bg-slate-100 dark:bg-[#090E1A] text-slate-700 dark:text-slate-300"}`}
  >
            <QrCode className="h-3.5 w-3.5" />
            <span>QR Scan History ({qrLogs.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab === "sensors" && <button
    type="button"
    onClick={handleExportCsv}
    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
  >
              <Download className="h-3.5 w-3.5" />
              <span>Export Filtered CSV</span>
            </button>}
          <button
    type="button"
    onClick={() => void edgeApi.downloadConsolidatedCsv(dateFrom || void 0, dateTo || void 0)}
    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] text-slate-800 dark:text-slate-200 hover:border-cyan-500 transition-colors cursor-pointer whitespace-nowrap"
  >
            <Download className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>Export Full CSV</span>
          </button>
        </div>
      </section>

      {subTab === "sensors" && <>
          {
    /* Search & Filters */
  }
          <section className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 p-4 space-y-4 shadow-xs dark:shadow-none">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
    type="text"
    value={search}
    onChange={(e) => {
      setSearch(e.target.value);
      setPage(1);
    }}
    placeholder="Search ID, device, explanation..."
    className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-400 focus:shadow-[0_0_15px_rgba(6,182,212,0.25)] transition-all"
  />
              </div>

              <select
    value={severity}
    onChange={(e) => {
      setSeverity(e.target.value);
      setPage(1);
    }}
    className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-400 focus:shadow-[0_0_15px_rgba(6,182,212,0.25)] transition-all"
  >
                <option value="All">All Statuses &amp; Severities</option>
                <option value="Normal">Normal</option>
                <option value="Warning">Warning</option>
                <option value="Critical">Critical</option>
                <option value="Safe">Fusion: Safe</option>
                <option value="Low Risk">Fusion: Low Risk</option>
                <option value="Suspicious">Fusion: Suspicious</option>
              </select>

              <input
    type="date"
    value={dateFrom}
    onChange={(e) => {
      setDateFrom(e.target.value);
      setPage(1);
    }}
    aria-label="Date From"
    className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
  />

              <input
    type="date"
    value={dateTo}
    onChange={(e) => {
      setDateTo(e.target.value);
      setPage(1);
    }}
    aria-label="Date To"
    className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
  />
            </div>
          </section>

          {
    /* Sensor Data Table */
  }
          <section className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 overflow-hidden shadow-xs dark:shadow-none">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#0B101D]">
                    <th className="py-3 px-4 font-medium">Event ID</th>
                    <th className="py-3 px-4 font-medium">
                      <button
    type="button"
    onClick={() => toggleSort("timestamp")}
    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
  >
                        <span>Date &amp; Time</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4 font-medium">Source / Device</th>
                    <th className="py-3 px-4 font-medium text-right">PIR</th>
                    <th className="py-3 px-4 font-medium text-right">Acoustic</th>
                    <th className="py-3 px-4 font-medium text-right">Vibration</th>
                    <th className="py-3 px-4 font-medium text-right">
                      <button
    type="button"
    onClick={() => toggleSort("threatScore")}
    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
  >
                        <span>Score</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Explanation</th>
                    <th className="py-3 px-4 font-medium text-right">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-xs">
                  {loading ? Array.from({ length: 5 }).map((_, i) => <tr key={i} className="animate-pulse">
                        <td colSpan={10} className="py-4 px-4 bg-slate-50 dark:bg-slate-900/30" />
                      </tr>) : items.length === 0 ? <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-500 dark:text-slate-400">
                        {hasActiveFilters ? "No records matched your filter criteria." : "No sensor readings available. Please enter sensor values manually."}
                      </td>
                    </tr> : items.map((ev) => <tr key={ev.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-4 font-mono font-semibold text-cyan-700 dark:text-cyan-300 whitespace-nowrap">
                          {ev.eventCode}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {new Date(ev.timestamp).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {ev.source} · {ev.reading.deviceId}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-800 dark:text-slate-200">
                          {ev.reading.pir.intensity}%
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-800 dark:text-slate-200">
                          {ev.reading.acoustic.decibels} dB
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-800 dark:text-slate-200">
                          {ev.reading.vibration.intensity}%
                        </td>
                        <td
    className={`py-3 px-4 font-mono tabular-nums text-right font-bold ${scoreColorClass(
      ev.analysis.threatScore
    )}`}
  >
                          {ev.analysis.threatScore}
                        </td>
                        <td className="py-3 px-4">
                          <SeverityIndicator
    classification={ev.analysis.overallStatus ?? ev.analysis.classification}
    compact
  />
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-xs truncate">
                          {ev.analysis.explanation}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
    type="button"
    onClick={() => setSelectedEvent(ev)}
    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
  >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>)}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                Page {page} of {totalPages} ({total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
    type="button"
    disabled={page <= 1}
    onClick={() => setPage((p) => Math.max(1, p - 1))}
    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
  >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>
                <button
    type="button"
    disabled={page >= totalPages}
    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
  >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>
        </>}

      {subTab === "access" && <section className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 overflow-hidden shadow-xs dark:shadow-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0B101D] text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Attempt ID</th>
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium">Zone</th>
                  <th className="py-3 px-4 font-medium">Method</th>
                  <th className="py-3 px-4 font-medium">Matched / Outcome</th>
                  <th className="py-3 px-4 font-medium">Similarity</th>
                  <th className="py-3 px-4 font-medium">Liveness</th>
                  <th className="py-3 px-4 font-medium">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                {accessAttempts.length === 0 ? <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No biometric or QR access verification attempts recorded yet.
                    </td>
                  </tr> : accessAttempts.map((a) => <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/25">
                      <td className="py-3 px-4 font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                        {a.attemptCode}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {new Date(a.timestamp).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-slate-800 dark:text-slate-200">{a.securityZone}</td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {a.verificationMethod}
                      </td>
                      <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                        {a.matchedUserName ? `${a.matchedUserName} (${a.faceOutcome})` : a.faceOutcome}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                        {a.similarityScore}%
                      </td>
                      <td className="py-3 px-4">
                        <SeverityIndicator classification={a.livenessStatus} compact />
                      </td>
                      <td className="py-3 px-4">
                        <SeverityIndicator classification={a.accessDecision} compact />
                      </td>
                    </tr>)}
              </tbody>
            </table>
          </div>
        </section>}

      {subTab === "liveness" && <section className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 overflow-hidden shadow-xs dark:shadow-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0B101D] text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Check ID</th>
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium">Zone</th>
                  <th className="py-3 px-4 font-medium text-right">Blinks</th>
                  <th className="py-3 px-4 font-medium text-right">Lighting</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Explanation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                {livenessChecks.length === 0 ? <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No eye-liveness checks logged yet.
                    </td>
                  </tr> : livenessChecks.map((l) => <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/25">
                      <td className="py-3 px-4 font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                        {l.checkCode}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {new Date(l.timestamp).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-slate-800 dark:text-slate-200">{l.securityZone}</td>
                      <td className="py-3 px-4 font-mono text-right text-slate-800 dark:text-slate-200">
                        {l.blinkCount} / {l.requiredBlinks}
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-slate-600 dark:text-slate-300">
                        {l.lightingScore}/100
                      </td>
                      <td className="py-3 px-4">
                        <SeverityIndicator classification={l.livenessStatus} compact />
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-md truncate">
                        {l.explanation}
                      </td>
                    </tr>)}
              </tbody>
            </table>
          </div>
        </section>}

      {subTab === "qr" && <section className="rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 overflow-hidden shadow-xs dark:shadow-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0B101D] text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">QR Token</th>
                  <th className="py-3 px-4 font-medium">Scanned At</th>
                  <th className="py-3 px-4 font-medium">Node</th>
                  <th className="py-3 px-4 font-medium">Source</th>
                  <th className="py-3 px-4 font-medium">Device</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                {qrLogs.length === 0 ? <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No mobile QR scans recorded yet.
                    </td>
                  </tr> : qrLogs.map((log) => <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/25">
                      <td className="py-3 px-4 font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                        {log.token}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {new Date(log.scannedAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-800 dark:text-slate-200">
                        {log.nodeCode}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {log.scanSource}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{log.deviceInfo}</td>
                      <td className="py-3 px-4">
                        <span
    className={`font-mono font-semibold ${log.verificationStatus === "VERIFIED" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
  >
                          {log.verificationStatus}
                        </span>
                      </td>
                    </tr>)}
              </tbody>
            </table>
          </div>
        </section>}

      {
    /* Event Detail Slide-over Drawer */
  }
      {selectedEvent && <div className="fixed inset-0 z-50 flex justify-end">
          <div
    className="fixed inset-0 bg-black/70 backdrop-blur-xs"
    onClick={() => setSelectedEvent(null)}
  />
          <div className="relative z-10 w-full max-w-lg bg-white dark:bg-[#0D1322] border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="font-mono text-xs text-cyan-700 dark:text-cyan-400">
                  {selectedEvent.eventCode} · {selectedEvent.source}
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  Sensor Submission Detail
                </h3>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {new Date(selectedEvent.timestamp).toLocaleString()}
                </div>
              </div>
              <button
    type="button"
    onClick={() => setSelectedEvent(null)}
    className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
    aria-label="Close Event Detail"
  >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SeverityIndicator classification={selectedEvent.analysis.overallStatus ?? "Normal"} />
                <SeverityIndicator classification={selectedEvent.analysis.classification} />
              </div>
              <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100">
                Score: {selectedEvent.analysis.threatScore}/100
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500 dark:text-slate-400">PIR Motion</div>
                <div className="font-mono text-sm font-semibold text-cyan-700 dark:text-cyan-300 mt-1">
                  {selectedEvent.reading.pir.intensity}%
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500 dark:text-slate-400">Acoustic</div>
                <div className="font-mono text-sm font-semibold text-blue-700 dark:text-blue-300 mt-1">
                  {selectedEvent.reading.acoustic.decibels} dB
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500 dark:text-slate-400">Vibration</div>
                <div className="font-mono text-sm font-semibold text-violet-700 dark:text-violet-300 mt-1">
                  {selectedEvent.reading.vibration.intensity}%
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-semibold text-slate-900 dark:text-slate-200">Decision Explanation</div>
              <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-3.5 text-slate-700 dark:text-slate-300 leading-relaxed">
                {selectedEvent.analysis.explanation}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-semibold text-slate-900 dark:text-slate-200">Recommended Action</div>
              <div className="rounded-lg bg-blue-50 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-500/25 p-3.5 text-slate-800 dark:text-slate-300">
                {selectedEvent.analysis.recommendedAction}
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
    type="button"
    onClick={() => exportSingleEventPdf(selectedEvent)}
    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/35 cursor-pointer"
  >
                <FileText className="h-3.5 w-3.5" />
                <span>Download Event PDF</span>
              </button>
              <button
    type="button"
    onClick={() => {
      onInspectInFusion(selectedEvent);
      setSelectedEvent(null);
    }}
    className="flex-1 py-2.5 px-3 rounded-lg text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-700 dark:bg-cyan-500 dark:text-slate-950 cursor-pointer"
  >
                Open in Sensor Fusion
              </button>
            </div>
          </div>
        </div>}
    </div>;
}
export {
  EventHistoryPage
};
