import {
  Activity,
  CheckCircle2,
  Cpu,
  FileText,
  Info,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import acousticImg from "../assets/images/sensor_acoustic_sound_1794824960380.jpg";
import vibImg from "../assets/images/sensor_piezo_vibration_1794824961550.jpg";
import pirImg from "../assets/images/sensor_pir_motion_1794824960358.jpg";
import { EmptyState } from "../components/EmptyState";
import { SensorFusionDiagram } from "../components/SensorFusionDiagram";
import { SeverityIndicator, scoreColorClass } from "../components/SeverityBadge";
import { Tilt3DCard } from "../components/Tilt3DCard";
import { edgeApi } from "../services/api";
import { exportSingleEventPdf } from "../utils/pdfReports";

function ThreatAnalysisPage({
  event,
  recentHistory = [],
  onRefresh,
}) {
  const [aiBriefing, setAiBriefing] = useState(event?.aiBriefing ?? null);
  const [aiStatus, setAiStatus] = useState(null);
  const [loadingAi, setLoadingAi] = useState(false);

  if (!event) {
    return (
      <div className="space-y-6">
        <SensorFusionDiagram />
        <EmptyState
          icon={Cpu}
          title="No records available yet"
          description="No sensor readings available. Please enter sensor values manually in Manual Sensor Input to inspect the threshold & 9-stage fusion analysis."
        />
      </div>
    );
  }

  const { analysis, reading } = event;
  const contribData = analysis.contributions.map((c) => ({
    name: c.sensor,
    score: c.weightedScore,
    share: c.percentageShare,
    reliability: Math.round(c.reliabilityFactor * 100),
  }));

  const barColors = ["#06B6D4", "#3B82F6", "#8B5CF6"];
  const sensorImgMap = {
    pir: pirImg,
    acoustic: acousticImg,
    vibration: vibImg,
  };

  const handleGenerateAiBriefing = async () => {
    setLoadingAi(true);
    setAiStatus(null);
    try {
      const res = await edgeApi.explainWithAi(event.id);
      setAiBriefing(res.briefing);
      setAiStatus(
        res.available
          ? `Generated via optional ${res.modelUsed} natural-language helper.`
          : "Gemini API key not configured — deterministic threshold & fusion output shown above."
      );
      onRefresh();
    } catch (err) {
      setAiStatus(err instanceof Error ? err.message : "Unable to generate AI briefing");
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Visual Sensor Fusion Architecture Diagram */}
      <SensorFusionDiagram event={event} />

      {/* Top Analysis Summary Header */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-500/25 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
              <span className="font-bold text-cyan-600 dark:text-cyan-400">{event.eventCode}</span>
              <span aria-hidden="true">·</span>
              <span>{new Date(event.timestamp).toLocaleString()}</span>
              <span aria-hidden="true">·</span>
              <span>Source: {event.source}</span>
              <span aria-hidden="true">·</span>
              <span>Node: {reading.deviceId}</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              Multimodal Sensor-Fusion &amp; Threshold Decision Breakdown
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SeverityIndicator classification={analysis.overallStatus ?? "Normal"} />
            <SeverityIndicator classification={analysis.classification} />
            <button
              type="button"
              onClick={() => exportSingleEventPdf(event)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-[0_0_15px_rgba(6,182,212,0.3)] transition-all cursor-pointer whitespace-nowrap"
            >
              <FileText className="h-4 w-4" />
              <span>Download Forensic PDF</span>
            </button>
          </div>
        </div>

        {/* 4 3D KPI Metrics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 items-stretch">
          <Tilt3DCard maxTiltDeg={4} className="h-full rounded-2xl">
            <div className="h-full rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-4 flex flex-col justify-between">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Final Threat Score
              </div>
              <div
                className={`font-mono tabular-nums text-3xl font-black mt-1 ${scoreColorClass(
                  analysis.threatScore
                )}`}
              >
                {analysis.threatScore}
                <span className="text-xs text-slate-400 font-normal"> / 100</span>
              </div>
            </div>
          </Tilt3DCard>

          <Tilt3DCard maxTiltDeg={4} className="h-full rounded-2xl">
            <div className="h-full rounded-2xl border border-blue-500/30 bg-blue-500/5 p-4 flex flex-col justify-between">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Algorithmic Confidence
              </div>
              <div className="font-mono tabular-nums text-3xl font-black text-slate-900 dark:text-white mt-1">
                {analysis.confidence}%
              </div>
            </div>
          </Tilt3DCard>

          <Tilt3DCard maxTiltDeg={4} className="h-full rounded-2xl">
            <div className="h-full rounded-2xl border border-purple-500/30 bg-purple-500/5 p-4 flex flex-col justify-between">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Temporal Correlation
              </div>
              <div className="font-mono tabular-nums text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">
                {(analysis.temporalCorrelationFactor * 100).toFixed(0)}%
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {analysis.correlatedWithinWindow ? "Coincident in window" : "Uncorrelated"}
              </div>
            </div>
          </Tilt3DCard>

          <Tilt3DCard maxTiltDeg={4} className="h-full rounded-2xl">
            <div className="h-full rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 flex flex-col justify-between">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Active / Healthy Channels
              </div>
              <div className="font-mono tabular-nums text-2xl font-black text-slate-900 dark:text-white mt-1">
                {analysis.activeSensorCount} / {analysis.healthySensorCount}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {analysis.falseAlarmDamped ? "False-alarm damped" : "Direct fusion output"}
              </div>
            </div>
          </Tilt3DCard>
        </div>

        {/* Heuristic Confidence Note */}
        <div className="mt-5 rounded-2xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2.5 backdrop-blur-md">
          <Info className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
          <span>
            {analysis.confidenceNote ||
              "Algorithmic heuristic confidence reflects channel availability and multi-sensor agreement — not calibrated statistical ground-truth probability."}
          </span>
        </div>
      </section>

      {/* Per-Sensor Threshold Evaluation Cards */}
      {(analysis.sensorEvaluations ?? []).length > 0 && (
        <section className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 space-y-4 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Per-Sensor Threshold Evaluation
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
            {analysis.sensorEvaluations.map((ev) => (
              <Tilt3DCard key={ev.sensorKey} maxTiltDeg={3} className="h-full rounded-2xl">
                <div className="h-full rounded-2xl bg-white/70 dark:bg-[#050A18]/70 border border-slate-200 dark:border-slate-800 p-4.5 space-y-3 text-xs flex flex-col justify-between">
                  <div className="flex items-center gap-3">
                    <img
                      src={sensorImgMap[ev.sensorKey] || pirImg}
                      alt={ev.sensorName}
                      className="h-12 w-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="flex-1 flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {ev.sensorName}
                      </span>
                      <SeverityIndicator classification={ev.status} compact />
                    </div>
                  </div>
                  <div className="font-mono text-xl font-black text-cyan-600 dark:text-cyan-400">
                    {ev.enteredValue} {ev.unit}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{ev.analysis}</p>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
                    Action: {ev.recommendedAction}
                  </div>
                </div>
              </Tilt3DCard>
            ))}
          </div>
        </section>
      )}

      {/* 9-Stage Processing Pipeline Trace */}
      <section className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 space-y-4 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-2.5">
          <Layers className="h-5 w-5 text-cyan-500" />
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Explainable 9-Stage Sensor-Fusion Pipeline Trace
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {analysis.pipelineTrace.map((step) => (
            <div
              key={step.stage}
              className="rounded-2xl bg-white/60 dark:bg-[#050A18]/60 border border-slate-200 dark:border-slate-800 p-4 space-y-2 hover:border-cyan-500/40 transition-colors"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-cyan-600 dark:text-cyan-400 font-bold">
                  0{step.stage}. {step.name}
                </span>
                <span
                  className={`font-mono text-[11px] uppercase font-bold ${
                    step.status === "degraded"
                      ? "text-amber-500"
                      : "text-emerald-500"
                  }`}
                >
                  {step.status}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{step.summary}</p>
              <div className="pt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {Object.entries(step.metrics).map(([k, v]) => (
                  <span key={k}>
                    {k}: <span className="text-slate-900 dark:text-white font-semibold">{String(v)}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Sensor Contributions Chart & Evidence Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 space-y-4 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Sensor Contribution Matrix
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Weighted threat points contributed by each sensor modality
            </p>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={contribData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                <XAxis type="number" stroke="#64748B" fontSize={11} />
                <YAxis type="category" dataKey="name" stroke="#64748B" fontSize={11} width={100} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(7, 13, 27, 0.95)",
                    borderColor: "rgba(6, 182, 212, 0.3)",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "#F1F5F9",
                  }}
                />
                <Bar dataKey="score" name="Weighted Points" radius={[0, 6, 6, 0]}>
                  {contribData.map((_entry, idx) => (
                    <Cell key={idx} fill={barColors[idx % barColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {analysis.contributions.map((c) => (
              <div key={c.sensor} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{c.sensor}</div>
                  <div className="text-slate-500 dark:text-slate-400 font-mono">{c.rawReading}</div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-slate-900 dark:text-white font-extrabold">
                    {c.weightedScore} pts ({c.percentageShare}%)
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Reliability: {Math.round(c.reliabilityFactor * 100)}%
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-6">
          {/* Evidence Narrative */}
          <div className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 space-y-4 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
            <div className="flex items-center gap-2">
              <Cpu className="h-4.5 w-4.5 text-cyan-500" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Explainable Decision &amp; Evidence Summary
              </h3>
            </div>

            <div className="rounded-2xl bg-white/70 dark:bg-[#050A18]/70 border border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {analysis.explanation}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Supporting Evidence Traces
              </div>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {analysis.evidence.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-cyan-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-blue-500/10 border border-blue-500/30 p-4 text-xs space-y-1">
              <div className="flex items-center gap-2 font-bold text-blue-600 dark:text-blue-300">
                <ShieldCheck className="h-4 w-4" />
                <span>Recommended Security Action</span>
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                {analysis.recommendedAction}
              </p>
            </div>
          </div>

          {/* Natural-Language Incident Briefing */}
          <div className="rounded-3xl border border-purple-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 space-y-3.5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Natural-Language Incident Briefing
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Algorithmic transparency: scores above derive from deterministic fusion.
                </p>
              </div>
              <button
                type="button"
                disabled={loadingAi}
                onClick={() => void handleGenerateAiBriefing()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-purple-600 to-pink-600 text-white hover:from-purple-500 hover:to-pink-500 shadow-[0_0_15px_rgba(168,85,247,0.35)] transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{loadingAi ? "Generating..." : "Generate AI Briefing"}</span>
              </button>
            </div>

            {aiStatus && (
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {aiStatus}
              </div>
            )}

            {(aiBriefing || event.aiBriefing) && (
              <div className="rounded-2xl bg-white/70 dark:bg-[#050A18]/70 border border-purple-500/30 p-4 text-xs text-slate-800 dark:text-slate-200 leading-relaxed shadow-inner">
                {aiBriefing ?? event.aiBriefing}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Timeline of Recent Sensor Submissions */}
      <section className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-4">
          Recent Persisted Submissions
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {recentHistory.slice(-5).map((r) => (
            <div
              key={r.id}
              className={`rounded-2xl p-4 border text-xs transition-all ${
                r.id === reading.id
                  ? "bg-cyan-500/15 border-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.25)]"
                  : "bg-white/60 dark:bg-[#050A18]/60 border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="font-mono text-slate-500 dark:text-slate-400">
                {new Date(r.timestamp).toLocaleTimeString()} · {r.source}
              </div>
              <div className="mt-2 space-y-0.5 font-mono tabular-nums">
                <div className="text-cyan-600 dark:text-cyan-400 font-bold">
                  PIR: {r.pir.intensity}%
                </div>
                <div className="text-blue-600 dark:text-blue-400 font-bold">
                  Sound: {r.acoustic.decibels} dB
                </div>
                <div className="text-purple-600 dark:text-purple-400 font-bold">
                  Vib: {r.vibration.intensity}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export { ThreatAnalysisPage };
