import {
  ArrowRight,
  Clock,
  Cpu,
  Layers,
  Radio,
  Scale,
  ShieldAlert,
  Sparkles,
  Volume2,
  Waves,
} from "lucide-react";
import { SeverityIndicator, scoreColorClass } from "./SeverityBadge";

function SensorFusionDiagram({ event }) {
  const reading = event?.reading;
  const analysis = event?.analysis;

  return (
    <section className="relative overflow-hidden rounded-3xl border border-cyan-500/25 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 space-y-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
      {/* Top Ambient Glow */}
      <div className="pointer-events-none absolute top-0 right-1/4 h-32 w-64 bg-cyan-500/10 dark:bg-cyan-500/15 blur-2xl -z-10" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
            <Cpu className="h-4 w-4" />
            <span>9-Stage Correlation Engine</span>
          </div>
          <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
            Multi-Modal Sensor Fusion Architecture
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Data flow from raw PIR, Acoustic, and Vibration telemetry to dynamic weighting, damping, and final verdict.
          </p>
        </div>
        {analysis && <SeverityIndicator classification={analysis.classification} compact />}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Stage 1: Heterogeneous Channels */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold">
            <span>1. Sensor Channels</span>
            <span className="text-cyan-500">LAYER 1</span>
          </div>

          {/* PIR Card */}
          <div className="rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-cyan-500/10 via-cyan-500/5 to-transparent p-3.5 flex items-center justify-between gap-3 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0 border border-cyan-500/30 shadow-[0_0_10px_rgba(6,182,212,0.25)]">
                <Radio className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  PIR Motion Sensor
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {reading
                    ? `${reading.pir.motionDetected ? "Motion Detected" : "Clear"} · ${reading.pir.status}`
                    : "Infrared presence (0–100%)"}
                </div>
              </div>
            </div>
            <span className="font-mono text-xs font-extrabold text-cyan-600 dark:text-cyan-300 shrink-0">
              {reading ? `${reading.pir.intensity}%` : "0–100%"}
            </span>
          </div>

          {/* Acoustic Card */}
          <div className="rounded-2xl border border-blue-500/30 bg-gradient-to-r from-blue-500/10 via-blue-500/5 to-transparent p-3.5 flex items-center justify-between gap-3 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-blue-500/20 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0 border border-blue-500/30 shadow-[0_0_10px_rgba(59,130,246,0.25)]">
                <Volume2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  Acoustic Level
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {reading
                    ? `${reading.acoustic.classification} · ${reading.acoustic.status}`
                    : "Sound pressure (0–140 dB)"}
                </div>
              </div>
            </div>
            <span className="font-mono text-xs font-extrabold text-blue-600 dark:text-blue-300 shrink-0">
              {reading ? `${reading.acoustic.decibels} dB` : "0–140 dB"}
            </span>
          </div>

          {/* Vibration Card */}
          <div className="rounded-2xl border border-purple-500/30 bg-gradient-to-r from-purple-500/10 via-purple-500/5 to-transparent p-3.5 flex items-center justify-between gap-3 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-purple-500/20 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0 border border-purple-500/30 shadow-[0_0_10px_rgba(168,85,247,0.25)]">
                <Waves className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  Piezo Vibration
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {reading
                    ? `${reading.vibration.tamperingDetected ? "Tamper Yes" : "Tamper No"} · ${reading.vibration.status}`
                    : "Structural shock wave"}
                </div>
              </div>
            </div>
            <span className="font-mono text-xs font-extrabold text-purple-600 dark:text-purple-300 shrink-0">
              {reading ? `${reading.vibration.intensity}%` : "0–100%"}
            </span>
          </div>
        </div>

        {/* Pulse Connector 1 */}
        <div className="hidden lg:flex items-center justify-center">
          <div className="flex items-center text-cyan-500 animate-pulse">
            <ArrowRight className="h-6 w-6" />
          </div>
        </div>

        {/* Stage 2: Correlation, Window & Damping */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold">
            <span>2. Fusion Pipeline</span>
            <span className="text-purple-500">CORRELATION</span>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#050A18]/60 p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <Scale className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
              <span>Channel Reliability &amp; Offline Tolerance</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {analysis
                ? `${analysis.healthySensorCount}/3 healthy channels factored into re-normalized weights.`
                : "Offline channels scale to 0×; degraded channels scale to 0.65×."}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#050A18]/60 p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Temporal Window Correlation</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {analysis
                ? `Correlation factor: ${Math.round(analysis.temporalCorrelationFactor * 100)}% (${analysis.correlatedWithinWindow ? "Coincident Spikes" : "Isolated Event"})`
                : "Correlates co-occurring spikes across channels within temporal window."}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#050A18]/60 p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <Layers className="h-4 w-4 text-amber-500" />
              <span>False-Alarm Suppression Filter</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {analysis
                ? analysis.falseAlarmDamped
                  ? `Damped (${analysis.dampingReason || "single-channel spike"})`
                  : `${analysis.activeSensorCount} active channel(s) confirmed`
                : "Prevents isolated single-sensor noise from triggering false panic."}
            </p>
          </div>
        </div>

        {/* Pulse Connector 2 */}
        <div className="hidden lg:flex items-center justify-center">
          <div className="flex items-center text-purple-500 animate-pulse">
            <ArrowRight className="h-6 w-6" />
          </div>
        </div>

        {/* Stage 3: Fusion Output Verdict */}
        <div className="lg:col-span-2 flex flex-col justify-between rounded-3xl border border-cyan-500/40 bg-gradient-to-b from-cyan-500/10 via-purple-500/10 to-transparent p-5 text-center shadow-[0_0_20px_rgba(6,182,212,0.15)]">
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold">
              3. Final Verdict
            </div>
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <ShieldAlert className="h-4 w-4 text-cyan-500" />
              <span>Threat Score</span>
            </div>
          </div>

          <div className="my-4">
            <div
              className={`font-mono tabular-nums text-4xl font-black ${
                analysis ? scoreColorClass(analysis.threatScore) : "text-cyan-500"
              }`}
            >
              {analysis ? analysis.threatScore : "0–100"}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-1">
              Deterministic (0–100)
            </div>
          </div>

          <div className="space-y-2">
            {analysis ? (
              <>
                <div className="flex justify-center">
                  <SeverityIndicator classification={analysis.classification} compact />
                </div>
                <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                  Confidence: {analysis.confidence}%
                </div>
              </>
            ) : (
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Safe · Low Risk · Suspicious · Critical
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export { SensorFusionDiagram };
