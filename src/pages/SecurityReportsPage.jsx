import { FileCheck2, FileText, Printer, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import reportsHeaderImg from "../assets/images/security_reports_ops_1794824963090.jpg";
import { EmptyState } from "../components/EmptyState";
import { SeverityIndicator, scoreColorClass } from "../components/SeverityBadge";
import { edgeApi } from "../services/api";
import { exportSecurityReportPdf } from "../utils/pdfReports";
function SecurityReportsPage() {
  const [reports, setReports] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filterType, setFilterType] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await edgeApi.getSecurityReports({
        reportType: filterType,
        search: search.trim() || void 0
      });
      setReports(res.reports);
      setSelected(
        (prev) => prev && res.reports.some((r) => r.id === prev.id) ? res.reports.find((r) => r.id === prev.id) ?? res.reports[0] ?? null : res.reports[0] ?? null
      );
    } finally {
      setLoading(false);
    }
  }, [filterType, search]);
  useEffect(() => {
    void loadReports();
  }, [loadReports]);
  return <div className="space-y-6">
      {
    /* Header Banner */
  }
      <section className="no-print rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center shadow-xs dark:shadow-none">
        <div className="lg:col-span-8 space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            <FileCheck2 className="h-4 w-4" />
            <span>Persisted 14-Field Security Audit Reports</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Structured Security Reports (Print &amp; PDF Ready)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            Every sensor fusion run and biometric/QR access decision automatically creates an immutable 14-field Security Report stored in MongoDB (<code className="font-mono">security_reports</code>) for audit review, browser printing, and PDF download.
          </p>
        </div>
        <div className="lg:col-span-4">
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 aspect-[16/9] bg-slate-100 dark:bg-[#070B14]">
            <img
    src={reportsHeaderImg}
    alt="EdgeGuard AI Security Operations Center Reports"
    className="h-full w-full object-cover"
  />
          </div>
        </div>
      </section>

      {
    /* Filter & Search Bar */
  }
      <section className="no-print rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs dark:shadow-none">
        <div className="flex flex-wrap items-center gap-1.5">
          {["ALL", "SENSOR_FUSION", "ACCESS_CONTROL"].map((t) => <button
    key={t}
    type="button"
    onClick={() => setFilterType(t)}
    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${filterType === t ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25" : "bg-slate-100 dark:bg-[#090E1A] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800"}`}
  >
              {t === "ALL" ? "All Reports" : t === "SENSOR_FUSION" ? "Sensor Fusion" : "Biometric & QR Access"}
            </button>)}
        </div>

        <div className="relative min-w-[240px] flex-1 max-w-sm">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
    type="text"
    value={search}
    onChange={(e) => setSearch(e.target.value)}
    placeholder="Search Report ID, zone, user, decision..."
    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
  />
        </div>
      </section>

      {
    /* Split Master-Detail View */
  }
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {
    /* Left List */
  }
        <div className="no-print lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] overflow-hidden shadow-xs dark:shadow-none">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800/80 text-xs font-semibold text-slate-900 dark:text-slate-100">
            Generated Reports ({reports.length})
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800/70 max-h-[640px] overflow-y-auto">
            {loading ? <div className="p-6 text-center text-xs text-slate-500">Loading reports...</div> : reports.length === 0 ? <div className="p-4">
                <EmptyState
    compact
    icon={FileCheck2}
    title="No records available yet"
    description="Submit manual sensor readings or run biometric/QR access verification to generate 14-field security reports."
  />
              </div> : reports.map((rep) => {
    const isSelected = selected?.id === rep.id;
    return <button
      key={rep.id}
      type="button"
      onClick={() => setSelected(rep)}
      className={`w-full text-left p-4 space-y-1.5 transition-colors cursor-pointer ${isSelected ? "bg-cyan-50/80 dark:bg-cyan-500/10 ring-1 ring-inset ring-cyan-500/40" : "hover:bg-slate-50 dark:hover:bg-slate-800/30"}`}
    >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-cyan-700 dark:text-cyan-300">
                        {rep.reportCode}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {new Date(rep.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {rep.securityZone}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {rep.threatClassification && <SeverityIndicator classification={rep.threatClassification} compact />}
                      {rep.accessDecision && <SeverityIndicator classification={rep.accessDecision} compact />}
                    </div>
                  </button>;
  })}
          </div>
        </div>

        {
    /* Right 14-Field Structured Viewer */
  }
        <div className="lg:col-span-8">
          {!selected ? <EmptyState
    icon={FileText}
    title="No records available yet"
    description="Select a report from the list to inspect all 14 structured security fields, print, or download PDF."
  /> : <article className="print-report-sheet rounded-2xl edge-animated-border-subtle p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                    EDGEGUARD AI · STRUCTURED SECURITY REPORT
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {selected.reportCode} ({selected.reportType})
                  </h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    Source Ref: {selected.sourceRefCode} · Recorded {new Date(selected.timestamp).toLocaleString()}
                  </div>
                </div>

                <div className="no-print flex flex-wrap items-center gap-2">
                  <button
    type="button"
    onClick={() => window.print()}
    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] text-slate-800 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print Report</span>
                  </button>
                  <button
    type="button"
    onClick={() => exportSecurityReportPdf(selected)}
    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-400 hover:to-blue-500 shadow-md shadow-cyan-500/25 cursor-pointer transition-all hover:scale-[1.01]"
  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Download Security Report PDF</span>
                  </button>
                </div>
              </div>

              {
    /* 14 Structured Fields Grid */
  }
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    1. Report ID
                  </div>
                  <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {selected.reportCode}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    2. Date &amp; Time
                  </div>
                  <div className="font-mono text-slate-900 dark:text-slate-100 mt-0.5">
                    {new Date(selected.timestamp).toLocaleString()}
                  </div>
                </div>

                <div className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    3. Security Zone &amp; Location
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {selected.securityZone}
                    {selected.location ? ` · ${selected.location}` : ""}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    4. Sensor Readings Summary
                  </div>
                  <div className="text-slate-800 dark:text-slate-200 mt-0.5 font-mono">
                    {selected.sensorReadingsSummary ? `PIR ${selected.sensorReadingsSummary.pirIntensity}% (${selected.sensorReadingsSummary.pirMotionDetected ? "Motion" : "Clear"}) · Acoustic ${selected.sensorReadingsSummary.acousticDb} dB · Vib ${selected.sensorReadingsSummary.vibrationIntensity}%` : "Standalone access control event (no sensor batch attached)"}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    5. Sensor Availability
                  </div>
                  <div className="text-slate-800 dark:text-slate-200 mt-0.5 font-mono">
                    {selected.sensorAvailability ? `PIR: ${selected.sensorAvailability.pir} | Acoustic: ${selected.sensorAvailability.acoustic} | Vib: ${selected.sensorAvailability.vibration} (${selected.sensorAvailability.healthyCount}/3 Healthy)` : "N/A"}
                  </div>
                </div>
              </div>

              {
    /* 6. Individual Sensor Analysis */
  }
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-4 space-y-2 text-xs">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  6. Individual Sensor Analysis
                </div>
                {selected.individualSensorAnalysis && selected.individualSensorAnalysis.length > 0 ? <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {selected.individualSensorAnalysis.map((s) => <div
    key={s.sensorKey}
    className="rounded-lg bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800 p-2.5 space-y-1"
  >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {s.sensorName}
                          </span>
                          <SeverityIndicator classification={s.status} compact />
                        </div>
                        <div className="font-mono font-bold text-cyan-700 dark:text-cyan-300">
                          {s.enteredValue} {s.unit}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">{s.analysis}</p>
                      </div>)}
                  </div> : <div className="text-slate-600 dark:text-slate-400">
                    Not applicable for standalone biometric / QR access verification record.
                  </div>}
              </div>

              {
    /* 7, 8, 9 Sensor Fusion Verdict */
  }
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    7. Fusion Result
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {selected.fusionResult ?? "N/A"}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    8. Threat Score
                  </div>
                  <div
    className={`font-mono text-lg font-bold mt-0.5 ${selected.threatScore !== null && selected.threatScore !== void 0 ? scoreColorClass(selected.threatScore) : "text-slate-500"}`}
  >
                    {selected.threatScore !== null && selected.threatScore !== void 0 ? `${selected.threatScore} / 100` : "N/A"}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    9. Threat Classification
                  </div>
                  <div className="mt-1">
                    {selected.threatClassification ? <SeverityIndicator classification={selected.threatClassification} compact /> : <span className="font-mono text-slate-500">N/A</span>}
                  </div>
                </div>
              </div>

              {
    /* 10, 11, 12 Biometric Access Results */
  }
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    10. Face Verification Result
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {selected.faceVerificationResult ?? "Not run"}
                  </div>
                  {selected.matchedUserName && <div className="text-[11px] font-mono text-cyan-700 dark:text-cyan-400 mt-0.5">
                      {selected.matchedUserName} ({selected.similarityScore}%)
                    </div>}
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    11. Eye-Liveness Result
                  </div>
                  <div className="mt-1">
                    {selected.eyeLivenessResult ? <SeverityIndicator classification={selected.eyeLivenessResult} compact /> : <span className="font-mono text-slate-500">Not run</span>}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    12. Access Decision
                  </div>
                  <div className="mt-1">
                    {selected.accessDecision ? <SeverityIndicator classification={selected.accessDecision} compact /> : <span className="font-mono text-slate-500">N/A</span>}
                  </div>
                </div>
              </div>

              {
    /* 13 & 14 Explanation & Recommended Action */
  }
              <div className="space-y-3 text-xs">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-3.5 space-y-1">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    13. Detailed Explanation
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {selected.explanation}
                  </p>
                </div>

                <div className="rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/25 p-3.5 space-y-1">
                  <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                    14. Recommended Action
                  </div>
                  <p className="text-slate-900 dark:text-slate-100 leading-relaxed font-medium">
                    {selected.recommendedAction}
                  </p>
                </div>
              </div>
            </article>}
        </div>
      </section>
    </div>;
}
export {
  SecurityReportsPage
};
