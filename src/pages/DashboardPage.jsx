import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardEdit,
  Cpu,
  Radio,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
  Waves,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "../components/EmptyState";
import { SeverityIndicator, scoreColorClass, scoreStrokeHex } from "../components/SeverityBadge";
import { Tilt3DCard } from "../components/Tilt3DCard";
import { formatDateWithPreferences } from "../utils/formatting";

const EMPTY_STATE_MESSAGE = "No sensor readings available. Please enter sensor values manually.";

function DashboardPage({
  summary,
  loading,
  region,
  onNavigate,
  onSelectEvent,
}) {
  if (loading || !summary) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 rounded-3xl bg-slate-200/60 dark:bg-[#070D1B]/80 border border-slate-200 dark:border-cyan-500/20" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 rounded-3xl bg-slate-200/60 dark:bg-[#070D1B]/80 border border-slate-200 dark:border-cyan-500/20"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 h-72 rounded-3xl bg-slate-200/60 dark:bg-[#070D1B]/80 border border-slate-200 dark:border-cyan-500/20" />
          <div className="lg:col-span-7 h-72 rounded-3xl bg-slate-200/60 dark:bg-[#070D1B]/80 border border-slate-200 dark:border-cyan-500/20" />
        </div>
      </div>
    );
  }

  const {
    kpis,
    latestReading,
    latestEvent,
    recentEvents = [],
    distribution = [],
    timeline = [],
  } = summary;
  const hasReadings = kpis.totalReadings > 0 && latestReading !== null;
  const activeDistribution = distribution.filter((d) => d.value > 0);

  return (
    <div className="space-y-7">
      {/* Top Futuristic Action Bar */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-500/20 bg-white/75 dark:bg-[#070D1B]/80 backdrop-blur-2xl px-6 py-5 flex flex-wrap items-center justify-between gap-4 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
        {/* Subtle Ambient Glow */}
        <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-cyan-500/10 dark:bg-cyan-500/20 blur-2xl" />

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              Security Operations Cockpit
            </h2>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              LIVE TELEMETRY
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Real-time multimodal perimeter fusion status, threat anomaly scoring, and verified biometric logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate("simulator")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-[0_0_20px_rgba(6,182,212,0.35)] transition-all cursor-pointer whitespace-nowrap"
          >
            <ClipboardEdit className="h-3.5 w-3.5" />
            <span>Enter Sensor Readings</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("face")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-slate-300 dark:border-cyan-500/30 bg-white/70 dark:bg-[#091122]/70 text-slate-800 dark:text-slate-200 hover:border-cyan-400 hover:text-cyan-600 dark:hover:text-cyan-300 backdrop-blur-md transition-all cursor-pointer whitespace-nowrap"
          >
            <ScanFace className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>Face Verification</span>
          </button>
        </div>
      </section>

      {/* 4-Card 3D KPI Row */}
      <section aria-label="Core Security Metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
        <Tilt3DCard maxTiltDeg={4} className="h-full rounded-3xl">
          <div className="h-full rounded-3xl border border-cyan-500/30 bg-gradient-to-br from-white/90 via-cyan-500/5 to-white/80 dark:from-[#070D1B]/90 dark:via-cyan-950/20 dark:to-[#070D1B]/80 backdrop-blur-2xl p-5 flex flex-col justify-between shadow-[0_8px_30px_rgba(6,182,212,0.12)]">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>Sensor Readings</span>
              <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25">
                <Activity className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 font-mono tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white drop-shadow-[0_0_12px_rgba(6,182,212,0.3)]">
              {kpis.totalReadings}
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{kpis.normalReadings} norm</span> ·{" "}
              <span className="text-amber-600 dark:text-amber-400 font-semibold">{kpis.warningReadings} warn</span> ·{" "}
              <span className="text-red-600 dark:text-red-400 font-semibold">{kpis.criticalReadings} crit</span>
            </div>
          </div>
        </Tilt3DCard>

        <Tilt3DCard maxTiltDeg={4} className="h-full rounded-3xl">
          <button
            type="button"
            onClick={() => onNavigate("alerts")}
            className="w-full text-left h-full rounded-3xl border border-amber-500/30 bg-gradient-to-br from-white/90 via-amber-500/5 to-white/80 dark:from-[#070D1B]/90 dark:via-amber-950/20 dark:to-[#070D1B]/80 backdrop-blur-2xl p-5 flex flex-col justify-between shadow-[0_8px_30px_rgba(245,158,11,0.12)] cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>Active Alerts</span>
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                <Bell className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 font-mono tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white drop-shadow-[0_0_12px_rgba(245,158,11,0.3)]">
              {kpis.activeAlerts}
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {kpis.unreadAlerts} unread notification{kpis.unreadAlerts === 1 ? "" : "s"}
            </div>
          </button>
        </Tilt3DCard>

        <Tilt3DCard maxTiltDeg={4} className="h-full rounded-3xl">
          <button
            type="button"
            onClick={() => onNavigate("face")}
            className="w-full text-left h-full rounded-3xl border border-blue-500/30 bg-gradient-to-br from-white/90 via-blue-500/5 to-white/80 dark:from-[#070D1B]/90 dark:via-blue-950/20 dark:to-[#070D1B]/80 backdrop-blur-2xl p-5 flex flex-col justify-between shadow-[0_8px_30px_rgba(59,130,246,0.12)] cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>Access Attempts</span>
              <div className="p-2 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/25">
                <ScanFace className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 font-mono tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white drop-shadow-[0_0_12px_rgba(59,130,246,0.3)]">
              {kpis.totalAccessAttempts ?? 0}
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{kpis.successfulAccessAttempts ?? 0} granted</span> ·{" "}
              <span className="text-red-600 dark:text-red-400 font-semibold">{kpis.failedAccessAttempts ?? 0} denied</span>
            </div>
          </button>
        </Tilt3DCard>

        <Tilt3DCard maxTiltDeg={4} className="h-full rounded-3xl">
          <div className="h-full rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-white/90 via-emerald-500/5 to-white/80 dark:from-[#070D1B]/90 dark:via-emerald-950/20 dark:to-[#070D1B]/80 backdrop-blur-2xl p-5 flex flex-col justify-between shadow-[0_8px_30px_rgba(16,185,129,0.12)]">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>System Threat State</span>
              <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                <Cpu className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3">
              {hasReadings ? (
                <SeverityIndicator classification={kpis.overallStatus} compact />
              ) : (
                <span className="text-xs font-mono text-slate-500">No Data</span>
              )}
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
              {hasReadings ? `Threat Score ${kpis.currentThreatScore}/100` : "Awaiting entry"}
            </div>
          </div>
        </Tilt3DCard>
      </section>

      {/* Empty State Banner When Zero Submissions */}
      {!hasReadings && (
        <section className="rounded-3xl bg-cyan-500/10 dark:bg-cyan-950/30 border border-cyan-500/30 p-6 flex flex-wrap items-center justify-between gap-4 backdrop-blur-xl">
          <div className="space-y-1">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-500" />
              <span>{EMPTY_STATE_MESSAGE}</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Submit manual sensor readings to populate threat fusion, real-time charts, and 14-field security reports.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("simulator")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-sm cursor-pointer whitespace-nowrap"
          >
            <ClipboardEdit className="h-4 w-4" />
            <span>Enter Sensor Values</span>
          </button>
        </section>
      )}

      {/* Latest Sensor Fusion Gauge + 3 Sensor Channel Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: 5-Col Latest Sensor Fusion Gauge */}
        <div className="lg:col-span-5 rounded-3xl border border-cyan-500/25 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 flex flex-col justify-between shadow-[0_10px_35px_rgba(0,0,0,0.05)] dark:shadow-[0_10px_35px_rgba(0,0,0,0.5)]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Zap className="h-4 w-4 text-cyan-500" />
                <span>Latest Sensor Fusion Engine</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {latestEvent
                  ? `${formatDateWithPreferences(latestEvent.timestamp, region, true)}`
                  : EMPTY_STATE_MESSAGE}
              </p>
            </div>
            {latestEvent && (
              <SeverityIndicator classification={latestEvent.analysis.classification} compact />
            )}
          </div>

          {latestEvent ? (
            <div className="my-6 flex items-center gap-6">
              {/* Radial Score Gauge with Neon Glow */}
              <div className="relative h-28 w-28 shrink-0 flex items-center justify-center">
                <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeWidth="8"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke={scoreStrokeHex(kpis.currentThreatScore)}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${(kpis.currentThreatScore / 100) * 264} 264`}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span
                    className={`font-mono tabular-nums text-2xl font-black ${scoreColorClass(
                      kpis.currentThreatScore
                    )}`}
                  >
                    {kpis.currentThreatScore}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                    THREAT / 100
                  </span>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-3">
                  {latestEvent.analysis.explanation}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-semibold">
                    Status: {latestEvent.analysis.overallStatus}
                  </span>
                  <span>Confidence: {latestEvent.analysis.confidence}%</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="my-6">
              <EmptyState
                compact
                icon={Cpu}
                title="No records available yet"
                description={EMPTY_STATE_MESSAGE}
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800/80 text-xs">
            <button
              type="button"
              onClick={() => onNavigate("fusion")}
              className="inline-flex items-center gap-1.5 text-cyan-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer"
            >
              <span>Inspect Fusion Breakdown</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("reports")}
              className="text-slate-600 dark:text-slate-300 hover:text-cyan-600 font-medium cursor-pointer"
            >
              View Reports
            </button>
          </div>
        </div>

        {/* Right: 7-Col 3 Uniform Sensor Channels */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-5">
          {/* PIR Card */}
          <Tilt3DCard maxTiltDeg={4} className="h-full rounded-3xl">
            <div className="h-full rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-5 flex flex-col justify-between shadow-sm">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-600 dark:text-cyan-400">
                    <Radio className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                    {latestReading ? latestReading.pir.status : "—"}
                  </span>
                </div>
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white mt-4">
                  PIR Motion
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {latestReading ? latestReading.pir.zone : "Awaiting input"}
                </p>
              </div>

              {latestReading ? (
                <div className="mt-5">
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono tabular-nums text-2xl font-black text-slate-900 dark:text-white">
                      {latestReading.pir.intensity}%
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        latestReading.pir.motionDetected
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {latestReading.pir.motionDetected ? "Motion Detected" : "Clear"}
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, latestReading.pir.intensity)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-5 text-xs text-slate-400 font-mono">No reading</div>
              )}
            </div>
          </Tilt3DCard>

          {/* Acoustic Card */}
          <Tilt3DCard maxTiltDeg={4} className="h-full rounded-3xl">
            <div className="h-full rounded-3xl border border-blue-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-5 flex flex-col justify-between shadow-sm">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-600 dark:text-blue-400">
                    <Volume2 className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                    {latestReading ? latestReading.acoustic.status : "—"}
                  </span>
                </div>
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white mt-4">
                  Acoustic Level
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  Sound pressure (dB)
                </p>
              </div>

              {latestReading ? (
                <div className="mt-5">
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono tabular-nums text-2xl font-black text-slate-900 dark:text-white">
                      {latestReading.acoustic.decibels} <span className="text-xs font-normal text-slate-500">dB</span>
                    </span>
                    <span
                      className={`text-xs font-bold truncate ml-1 ${
                        latestReading.acoustic.unusualSound
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {latestReading.acoustic.classification}
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (latestReading.acoustic.decibels / 140) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-5 text-xs text-slate-400 font-mono">No reading</div>
              )}
            </div>
          </Tilt3DCard>

          {/* Piezo Card */}
          <Tilt3DCard maxTiltDeg={4} className="h-full rounded-3xl">
            <div className="h-full rounded-3xl border border-purple-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-5 flex flex-col justify-between shadow-sm">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-600 dark:text-purple-400">
                    <Waves className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                    {latestReading ? latestReading.vibration.status : "—"}
                  </span>
                </div>
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white mt-4">
                  Piezo Vibration
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {latestReading ? latestReading.vibration.surface : "Structural surface"}
                </p>
              </div>

              {latestReading ? (
                <div className="mt-5">
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono tabular-nums text-2xl font-black text-slate-900 dark:text-white">
                      {latestReading.vibration.intensity}%
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        latestReading.vibration.tamperingDetected
                          ? "text-red-600 dark:text-red-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {latestReading.vibration.tamperingDetected ? "Tampering" : "Stable"}
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, latestReading.vibration.intensity)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-5 text-xs text-slate-400 font-mono">No reading</div>
              )}
            </div>
          </Tilt3DCard>
        </div>
      </section>

      {/* Primary Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Timeline Chart */}
        <div className="lg:col-span-8 rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 flex flex-col shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="h-4 w-4 text-cyan-500" />
                <span>Sensor Activity Timeline</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PIR Motion (%), Acoustic dB, Vibration (%), and Integrated Threat Score
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer"
            >
              Open Full Analytics
            </button>
          </div>

          {timeline.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-6">
              <div className="w-full">
                <EmptyState
                  compact
                  icon={Activity}
                  title="No activity recorded yet"
                  description={EMPTY_STATE_MESSAGE}
                />
              </div>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timeline} margin={{ top: 12, right: 16, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="time" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} domain={[0, 140]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(7, 13, 27, 0.95)",
                      borderColor: "rgba(6, 182, 212, 0.3)",
                      borderRadius: "12px",
                      color: "#fff",
                      fontSize: "12px",
                      boxShadow: "0 10px 25px rgba(0,0,0,0.5)",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                  <Line
                    type="monotone"
                    dataKey="pir"
                    name="PIR (%)"
                    stroke="#06B6D4"
                    strokeWidth={2.5}
                    dot={{ fill: "#06B6D4", r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="acoustic"
                    name="Acoustic (dB)"
                    stroke="#3B82F6"
                    strokeWidth={2.5}
                    dot={{ fill: "#3B82F6", r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="vibration"
                    name="Vibration (%)"
                    stroke="#8B5CF6"
                    strokeWidth={2.5}
                    dot={{ fill: "#8B5CF6", r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="threatScore"
                    name="Threat Score"
                    stroke="#F59E0B"
                    strokeWidth={2.5}
                    strokeDasharray="4 4"
                    dot={{ fill: "#F59E0B", r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Status Distribution Pie */}
        <div className="lg:col-span-4 rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 flex flex-col shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-purple-500" />
            <span>Incident Status Distribution</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Normal, Warning, and Critical classification breakdown
          </p>

          {activeDistribution.length === 0 ? (
            <div className="flex-1 flex items-center justify-center my-4">
              <div className="w-full">
                <EmptyState
                  compact
                  icon={ShieldCheck}
                  title="No records available yet"
                  description={EMPTY_STATE_MESSAGE}
                />
              </div>
            </div>
          ) : (
            <div className="h-56 w-full mt-3">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={activeDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                  >
                    {activeDistribution.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(7, 13, 27, 0.95)",
                      borderColor: "rgba(6, 182, 212, 0.3)",
                      borderRadius: "12px",
                      color: "#fff",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 mt-auto pt-4 border-t border-slate-200 dark:border-slate-800/80">
            {distribution.map((d) => (
              <div key={d.name} className="flex items-center justify-between text-xs px-1">
                <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: d.color }}
                  />
                  <span>{d.name}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-white font-bold">
                  {d.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Analyzed Events Table */}
      <section className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
        <div className="px-6 py-4.5 border-b border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="h-4 w-4 text-cyan-500" />
              <span>Recent Analyzed Events</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select any event row to inspect full 9-stage correlation breakdown
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("history")}
            className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer"
          >
            View Full Forensic History
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800/80 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#040813]/70">
                <th className="py-3.5 px-6 font-mono">Event ID</th>
                <th className="py-3.5 px-6 font-mono">Timestamp</th>
                <th className="py-3.5 px-6 text-right">PIR Motion</th>
                <th className="py-3.5 px-6 text-right">Acoustic</th>
                <th className="py-3.5 px-6 text-right">Vibration</th>
                <th className="py-3.5 px-6 text-right">Threat Score</th>
                <th className="py-3.5 px-6">Classification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60 text-xs">
              {recentEvents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    {EMPTY_STATE_MESSAGE}
                  </td>
                </tr>
              ) : (
                recentEvents.map((ev) => (
                  <tr
                    key={ev.id}
                    onClick={() => onSelectEvent(ev)}
                    className="hover:bg-cyan-500/5 dark:hover:bg-cyan-500/10 transition-colors cursor-pointer group"
                  >
                    <td className="py-4 px-6 font-mono font-bold text-cyan-600 dark:text-cyan-400 whitespace-nowrap group-hover:underline">
                      {ev.eventCode}
                    </td>
                    <td className="py-4 px-6 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDateWithPreferences(ev.timestamp, region, true)}
                    </td>
                    <td className="py-4 px-6 font-mono tabular-nums text-right font-medium text-slate-800 dark:text-slate-200">
                      {ev.reading?.pir?.intensity ?? 0}%
                    </td>
                    <td className="py-4 px-6 font-mono tabular-nums text-right font-medium text-slate-800 dark:text-slate-200">
                      {ev.reading?.acoustic?.decibels ?? 0} dB
                    </td>
                    <td className="py-4 px-6 font-mono tabular-nums text-right font-medium text-slate-800 dark:text-slate-200">
                      {ev.reading?.vibration?.intensity ?? 0}%
                    </td>
                    <td
                      className={`py-4 px-6 font-mono tabular-nums text-right font-black ${scoreColorClass(
                        ev.analysis?.threatScore ?? 0
                      )}`}
                    >
                      {ev.analysis?.threatScore ?? 0}
                    </td>
                    <td className="py-4 px-6">
                      <SeverityIndicator
                        classification={
                          ev.analysis?.overallStatus ??
                          ev.analysis?.classification ??
                          "Normal"
                        }
                        compact
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export { DashboardPage };
