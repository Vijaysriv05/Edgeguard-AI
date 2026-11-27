import {
  Activity,
  ClipboardEdit,
  Radio,
  Sparkles,
  Volume2,
  Waves,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "../components/EmptyState";
import { SeverityIndicator } from "../components/SeverityBadge";
import { Tilt3DCard } from "../components/Tilt3DCard";

const EMPTY_STATE_MESSAGE = "No sensor readings available. Please enter sensor values manually.";

function LiveSensorsPage({
  wsConnected,
  latestReading,
  history,
  onNavigate,
}) {
  const chartData = history.slice(-24).map((r) => ({
    time: new Date(r.timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
    pir: r.pir.intensity,
    acoustic: r.acoustic.decibels,
    vibration: r.vibration.intensity,
  }));

  return (
    <div className="space-y-7">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-500/25 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              Live Sensor Channel Telemetry
            </h2>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25">
              <span
                className={`h-2 w-2 rounded-full ${
                  wsConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                }`}
              />
              <span>{wsConnected ? "REAL-TIME SYNC ACTIVE" : "CONNECTING..."}</span>
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Displays verified perimeter sensor channels persisted in MongoDB Atlas (<span className="font-mono text-cyan-500">edgeguard</span>) from edge microcontrollers or manual input.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("simulator")}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-[0_0_20px_rgba(6,182,212,0.35)] transition-all cursor-pointer whitespace-nowrap"
        >
          <ClipboardEdit className="h-4 w-4" />
          <span>Enter Manual Sensor Reading</span>
        </button>
      </section>

      {!latestReading ? (
        <EmptyState
          icon={Radio}
          title="No records available yet"
          description="No sensor readings available. Use Manual Sensor Input to submit PIR Motion, Acoustic (dB), and Piezo Vibration values."
          action={
            <button
              type="button"
              onClick={() => onNavigate("simulator")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 cursor-pointer shadow-sm"
            >
              <ClipboardEdit className="h-4 w-4" />
              <span>Open Manual Sensor Input</span>
            </button>
          }
        />
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {/* PIR Motion Sensor Card */}
          <Tilt3DCard maxTiltDeg={4} className="h-full rounded-3xl">
            <div className="h-full rounded-3xl border border-cyan-500/30 bg-white/85 dark:bg-[#070D1B]/85 bg-gradient-to-br from-cyan-500/10 via-transparent to-transparent backdrop-blur-2xl p-6 flex flex-col justify-between space-y-5 shadow-[0_8px_30px_rgba(6,182,212,0.12)]">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.25)]">
                    <Radio className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      PIR Motion Sensor
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {latestReading.pir.zone}
                    </p>
                  </div>
                </div>
                <span
                  className={`font-mono text-xs uppercase font-extrabold px-2.5 py-0.5 rounded-full border ${
                    latestReading.pir.status === "offline"
                      ? "text-red-500 border-red-500/30 bg-red-500/10"
                      : latestReading.pir.status === "degraded"
                      ? "text-amber-500 border-amber-500/30 bg-amber-500/10"
                      : "text-emerald-500 border-emerald-500/30 bg-emerald-500/10"
                  }`}
                >
                  {latestReading.pir.status}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-200 dark:border-slate-800/80 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Presence State</div>
                  <div
                    className={`font-bold mt-1 ${
                      latestReading.pir.motionDetected
                        ? "text-amber-500"
                        : "text-emerald-500"
                    }`}
                  >
                    {latestReading.pir.motionDetected ? "Motion" : "Clear"}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Intensity</div>
                  <div className="font-mono tabular-nums font-black text-xl text-slate-900 dark:text-white mt-1">
                    {latestReading.pir.intensity}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Reliability</div>
                  <div className="font-mono tabular-nums font-bold text-cyan-600 dark:text-cyan-400 mt-1">
                    {Math.round(latestReading.pir.reliability * 100)}%
                  </div>
                </div>
              </div>

              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="pirGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="time" stroke="#64748B" fontSize={10} />
                    <YAxis stroke="#64748B" fontSize={10} domain={[0, 100]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "rgba(7, 13, 27, 0.95)",
                        borderColor: "rgba(6, 182, 212, 0.3)",
                        borderRadius: "10px",
                        fontSize: "12px",
                        color: "#F1F5F9",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="pir"
                      name="Motion (%)"
                      stroke="#06B6D4"
                      strokeWidth={2}
                      fill="url(#pirGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Tilt3DCard>

          {/* Acoustic Sensor Card */}
          <Tilt3DCard maxTiltDeg={4} className="h-full rounded-3xl">
            <div className="h-full rounded-3xl border border-blue-500/30 bg-white/85 dark:bg-[#070D1B]/85 bg-gradient-to-br from-blue-500/10 via-transparent to-transparent backdrop-blur-2xl p-6 flex flex-col justify-between space-y-5 shadow-[0_8px_30px_rgba(59,130,246,0.12)]">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-[0_0_12px_rgba(59,130,246,0.25)]">
                    <Volume2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Acoustic Sensor
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      Sound pressure (dB)
                    </p>
                  </div>
                </div>
                <span
                  className={`font-mono text-xs uppercase font-extrabold px-2.5 py-0.5 rounded-full border ${
                    latestReading.acoustic.status === "offline"
                      ? "text-red-500 border-red-500/30 bg-red-500/10"
                      : latestReading.acoustic.status === "degraded"
                      ? "text-amber-500 border-amber-500/30 bg-amber-500/10"
                      : "text-emerald-500 border-emerald-500/30 bg-emerald-500/10"
                  }`}
                >
                  {latestReading.acoustic.status}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-200 dark:border-slate-800/80 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Class</div>
                  <div
                    className={`font-bold mt-1 truncate ${
                      latestReading.acoustic.unusualSound
                        ? "text-amber-500"
                        : "text-emerald-500"
                    }`}
                  >
                    {latestReading.acoustic.classification}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Decibels</div>
                  <div className="font-mono tabular-nums font-black text-xl text-slate-900 dark:text-white mt-1">
                    {latestReading.acoustic.decibels} <span className="text-xs font-normal">dB</span>
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Reliability</div>
                  <div className="font-mono tabular-nums font-bold text-blue-600 dark:text-blue-400 mt-1">
                    {Math.round(latestReading.acoustic.reliability * 100)}%
                  </div>
                </div>
              </div>

              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="acGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="time" stroke="#64748B" fontSize={10} />
                    <YAxis stroke="#64748B" fontSize={10} domain={[0, 140]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "rgba(7, 13, 27, 0.95)",
                        borderColor: "rgba(59, 130, 246, 0.3)",
                        borderRadius: "10px",
                        fontSize: "12px",
                        color: "#F1F5F9",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="acoustic"
                      name="Sound (dB)"
                      stroke="#3B82F6"
                      strokeWidth={2}
                      fill="url(#acGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Tilt3DCard>

          {/* Piezoelectric Vibration Sensor Card */}
          <Tilt3DCard maxTiltDeg={4} className="h-full rounded-3xl">
            <div className="h-full rounded-3xl border border-purple-500/30 bg-white/85 dark:bg-[#070D1B]/85 bg-gradient-to-br from-purple-500/10 via-transparent to-transparent backdrop-blur-2xl p-6 flex flex-col justify-between space-y-5 shadow-[0_8px_30px_rgba(168,85,247,0.12)]">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-600 dark:text-purple-400 shadow-[0_0_12px_rgba(168,85,247,0.25)]">
                    <Waves className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Piezo Vibration
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {latestReading.vibration.surface}
                    </p>
                  </div>
                </div>
                <span
                  className={`font-mono text-xs uppercase font-extrabold px-2.5 py-0.5 rounded-full border ${
                    latestReading.vibration.status === "offline"
                      ? "text-red-500 border-red-500/30 bg-red-500/10"
                      : latestReading.vibration.status === "degraded"
                      ? "text-amber-500 border-amber-500/30 bg-amber-500/10"
                      : "text-emerald-500 border-emerald-500/30 bg-emerald-500/10"
                  }`}
                >
                  {latestReading.vibration.status}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-200 dark:border-slate-800/80 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Tamper Status</div>
                  <div
                    className={`font-bold mt-1 ${
                      latestReading.vibration.tamperingDetected
                        ? "text-red-500"
                        : "text-emerald-500"
                    }`}
                  >
                    {latestReading.vibration.tamperingDetected ? "Tamper Yes" : "Clear"}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Intensity</div>
                  <div className="font-mono tabular-nums font-black text-xl text-slate-900 dark:text-white mt-1">
                    {latestReading.vibration.intensity}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Reliability</div>
                  <div className="font-mono tabular-nums font-bold text-purple-600 dark:text-purple-400 mt-1">
                    {Math.round(latestReading.vibration.reliability * 100)}%
                  </div>
                </div>
              </div>

              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="vibGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="time" stroke="#64748B" fontSize={10} />
                    <YAxis stroke="#64748B" fontSize={10} domain={[0, 100]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "rgba(7, 13, 27, 0.95)",
                        borderColor: "rgba(139, 92, 246, 0.3)",
                        borderRadius: "10px",
                        fontSize: "12px",
                        color: "#F1F5F9",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="vibration"
                      name="Vibration (%)"
                      stroke="#8B5CF6"
                      strokeWidth={2}
                      fill="url(#vibGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Tilt3DCard>
        </section>
      )}

      {/* Persisted Sensor History Table */}
      <section className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
        <div className="px-6 py-4.5 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Activity className="h-4.5 w-4.5 text-cyan-500" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Persisted Sensor Telemetry Log ({history.length})
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-400">Live Ingestion Stream</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800/80 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#040813]/70">
                <th className="py-3.5 px-5 font-mono">Timestamp</th>
                <th className="py-3.5 px-5 font-mono">Device Node</th>
                <th className="py-3.5 px-5 font-mono">Source</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5 font-mono text-right">PIR Motion</th>
                <th className="py-3.5 px-5 font-mono text-right">Acoustic dB</th>
                <th className="py-3.5 px-5 font-mono text-right">Piezo Vibration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60 text-xs">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    {EMPTY_STATE_MESSAGE}
                  </td>
                </tr>
              ) : (
                [...history]
                  .reverse()
                  .slice(0, 15)
                  .map((r, idx) => (
                    <tr
                      key={r.id || r._id || `${r.deviceId}-${r.timestamp}-${idx}`}
                      className="hover:bg-cyan-500/5 dark:hover:bg-cyan-500/10 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {new Date(r.timestamp).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-5 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {r.deviceId}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-cyan-600 dark:text-cyan-400">
                        {r.source}
                      </td>
                      <td className="py-3.5 px-5">
                        <SeverityIndicator classification={r.overallStatus ?? "Normal"} compact />
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-right font-bold text-cyan-600 dark:text-cyan-400">
                        {r.pir.intensity}% ({r.pir.motionDetected ? "Motion" : "Clear"})
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-right font-bold text-blue-600 dark:text-blue-400">
                        {r.acoustic.decibels} dB ({r.acoustic.classification})
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-right font-bold text-purple-600 dark:text-purple-400">
                        {r.vibration.intensity}% ({r.vibration.tamperingDetected ? "Tamper" : "Clear"})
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

export { LiveSensorsPage };
