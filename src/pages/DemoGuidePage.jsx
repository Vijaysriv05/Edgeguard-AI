import { ArrowRight, BookOpen, CheckCircle2, ClipboardEdit } from "lucide-react";
const THRESHOLD_ROWS = [
  {
    sensor: "PIR Motion Intensity",
    unit: "% (0–100)",
    normal: "< 30%",
    warning: "30% – 69.9%",
    critical: "≥ 70%",
    notes: "Measures infrared motion presence across monitored perimeter zone."
  },
  {
    sensor: "Acoustic Sound Pressure",
    unit: "dB (0–140)",
    normal: "< 55 dB",
    warning: "55 – 79.9 dB",
    critical: "≥ 80 dB",
    notes: "Tracks ambient noise floor vs impulsive or sustained acoustic anomalies."
  },
  {
    sensor: "Piezo Structural Vibration",
    unit: "% (0–100)",
    normal: "< 30%",
    warning: "30% – 69.9%",
    critical: "≥ 70%",
    notes: "Detects door/window frame impact, prying, or structural tampering."
  }
];
const WORKFLOW_STEPS = [
  {
    step: 1,
    title: "Security Layer 1 — Enter Manual Sensor Values",
    detail: "Open Manual Sensor Input and enter numeric values for PIR Motion (%), Acoustic (dB & Sound Category), and Piezo Vibration (%), along with Security Zone, Location, and Online/Degraded/Offline sensor availability."
  },
  {
    step: 2,
    title: "Validation & Offline Channel Detection",
    detail: "Both React frontend and Spring Boot DTO validation reject missing, negative, or out-of-range inputs (HTTP 400). Offline sensors trigger immediate SENSOR_OFFLINE alerts and adjust fusion confidence honestly."
  },
  {
    step: 3,
    title: "Multi-Modal Sensor Fusion & Heuristic Threat Analysis",
    detail: "The backend compares each channel against configurable Normal/Warning/Critical thresholds and computes the 9-stage weighted fusion threat score."
  },
  {
    step: 4,
    title: "Security Layer 2 — Consented Face & Eye-Blink Liveness Verification",
    detail: "Enroll explicit-consent 128-D face descriptors (no raw photos stored), run live Eye Aspect Ratio (EAR) blink verification, and receive backend Access Granted, Access Denied, or Manual Verification Required decisions (plus QR fallback)."
  },
  {
    step: 5,
    title: "Structured 14-Field Reports, Alerts & MongoDB Persistence",
    detail: "Every fusion evaluation and access attempt auto-generates a 14-field Security Report persisted in MongoDB Atlas (`edgeguard`), exportable as print-ready PDF or consolidated CSV analytics. Semester 2 extends Layer 1 cleanly to ESP32 hardware."
  }
];
function DemoGuidePage({ onNavigate }) {
  return <div className="space-y-6">
      <section className="rounded-xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs dark:shadow-none">
        <div className="flex items-start gap-3">
          <BookOpen className="h-5 w-5 text-cyan-700 dark:text-cyan-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Threshold Reference &amp; Dual-Layer Data Flow
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Documented default sensor thresholds (configurable in Settings) and end-to-end Semester 1 software pipeline across Layer 1 &amp; Layer 2.
            </p>
          </div>
        </div>
        <button
    type="button"
    onClick={() => onNavigate("simulator")}
    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-700 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 cursor-pointer whitespace-nowrap"
  >
          <ClipboardEdit className="h-3.5 w-3.5" />
          <span>Enter Manual Readings</span>
        </button>
      </section>

      {
    /* Documented Default Threshold Table */
  }
      <section className="rounded-xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 overflow-hidden shadow-xs dark:shadow-none">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Default Sensor Threshold Rules
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Customize these limits at any time in the Settings tab.
            </p>
          </div>
          <button
    type="button"
    onClick={() => onNavigate("settings")}
    className="inline-flex items-center gap-1 text-xs text-cyan-700 dark:text-cyan-400 hover:underline font-medium cursor-pointer"
  >
            <span>Configure Thresholds</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0B101D] text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Sensor</th>
                <th className="py-3 px-4 font-medium">Range &amp; Unit</th>
                <th className="py-3 px-4 font-medium text-emerald-700 dark:text-emerald-400">Normal</th>
                <th className="py-3 px-4 font-medium text-amber-700 dark:text-amber-400">Warning</th>
                <th className="py-3 px-4 font-medium text-red-700 dark:text-red-400">Critical</th>
                <th className="py-3 px-4 font-medium">Operating Context</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
              {THRESHOLD_ROWS.map((row) => <tr key={row.sensor}>
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">{row.sensor}</td>
                  <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">{row.unit}</td>
                  <td className="py-3 px-4 font-mono text-emerald-700 dark:text-emerald-400">{row.normal}</td>
                  <td className="py-3 px-4 font-mono text-amber-700 dark:text-amber-400">{row.warning}</td>
                  <td className="py-3 px-4 font-mono text-red-700 dark:text-red-400">{row.critical}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{row.notes}</td>
                </tr>)}
            </tbody>
          </table>
        </div>
      </section>

      {
    /* Architecture Steps */
  }
      <section className="space-y-3">
        {WORKFLOW_STEPS.map((item) => <div
    key={item.step}
    className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-[#0D1322]/95 p-4 flex items-start gap-3 shadow-sm hover:border-cyan-500/40 hover:shadow-md hover:scale-[1.008] transition-all duration-300 backdrop-blur-md"
  >
            <CheckCircle2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <div className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                <span className="font-mono text-cyan-700 dark:text-cyan-400 mr-2">
                  0{item.step}.
                </span>
                {item.title}
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{item.detail}</p>
            </div>
          </div>)}
      </section>
    </div>;
}
export {
  DemoGuidePage
};
