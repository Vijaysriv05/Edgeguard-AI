import { CheckCircle2, FileCheck2, QrCode, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { QrScannerSection } from "../components/QrScannerSection";
import { SeverityIndicator } from "../components/SeverityBadge";
import { DEFAULT_SECURITY_ZONE, SECURITY_ZONES } from "../constants/zones";
import { edgeApi } from "../services/api";
function QrAccessPage({
  currentUser,
  onNavigateRoute,
  onNavigateTab,
  onAccessRecorded
}) {
  const [rawToken, setRawToken] = useState("");
  const [zone, setZone] = useState(DEFAULT_SECURITY_ZONE);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const handleVerifyQrAccess = async () => {
    setError(null);
    if (!rawToken.trim()) {
      setError("Enter or paste a generated QR token (or full scan URL) to verify fallback access.");
      return;
    }
    setBusy(true);
    try {
      const res = await edgeApi.verifyQrAccess({
        rawPayload: rawToken.trim(),
        securityZone: zone.trim() || "Perimeter Entry Zone A"
      });
      setResult(res.attempt);
      onAccessRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "QR fallback access verification failed.");
    } finally {
      setBusy(false);
    }
  };
  return <div className="space-y-6">
      {
    /* Fallback Access Verification Control */
  }
      <section className="rounded-2xl edge-animated-border-subtle p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
              <QrCode className="h-4 w-4" />
              <span>QR Access Control &amp; Biometric Fallback Gate</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Alternative QR Access Verification
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Use when camera permission is denied, lighting is poor, or biometric liveness requires secondary token verification. Logs an official Access Decision &amp; 14-Field Report.
            </p>
          </div>
          <button
    type="button"
    onClick={() => onNavigateTab("reports")}
    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
  >
            <FileCheck2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>View Security Reports</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs">
          <label className="md:col-span-6 block space-y-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              QR Session Token or Scan URL *
            </span>
            <input
    type="text"
    value={rawToken}
    onChange={(e) => setRawToken(e.target.value)}
    placeholder="Paste token e.g. EG-XXXX or full ?qrToken=... link"
    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] font-mono text-slate-900 dark:text-slate-100"
  />
          </label>

          <label className="md:col-span-3 block space-y-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">Security Zone</span>
            <select
    value={zone}
    onChange={(e) => setZone(e.target.value)}
    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
  >
              {SECURITY_ZONES.map((z) => <option key={z} value={z}>
                  {z}
                </option>)}
            </select>
          </label>

          <div className="md:col-span-3">
            <button
    type="button"
    disabled={busy}
    onClick={() => void handleVerifyQrAccess()}
    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-400 hover:to-blue-500 shadow-md shadow-cyan-500/25 disabled:opacity-50 transition-all cursor-pointer"
  >
              <ShieldCheck className="h-4 w-4" />
              <span>{busy ? "Verifying Token..." : "Verify QR Access"}</span>
            </button>
          </div>
        </div>

        {error && <div className="rounded-lg border border-red-300 dark:border-red-500/35 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-900 dark:text-red-200 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>}

        {result && <div className="rounded-xl border border-emerald-300 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/25 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                  {result.attemptCode}
                </span>
                <SeverityIndicator classification={result.accessDecision} compact />
              </div>
              <p className="text-slate-700 dark:text-slate-300">{result.explanation}</p>
            </div>
            <button
    type="button"
    onClick={() => onNavigateTab("reports")}
    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 cursor-pointer"
  >
              Inspect 14-Field Report
            </button>
          </div>}
      </section>

      {
    /* Existing Live Mobile QR Generator & MongoDB Scanner Section */
  }
      <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800/80">
        <QrScannerSection currentUser={currentUser} onNavigate={onNavigateRoute} />
      </div>
    </div>;
}
export {
  QrAccessPage
};
