import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Eye,
  Loader2,
  QrCode,
  RotateCcw,
  ScanFace,
  ShieldAlert
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import eyeModuleImg from "../assets/images/eye_liveness_module_1794824961303.jpg";
import { HolographicEyeVisualizer } from "../components/HolographicEyeVisualizer";
import { SeverityIndicator } from "../components/SeverityBadge";
import { DEFAULT_SECURITY_ZONE, SECURITY_ZONES, resolveSecurityZone } from "../constants/zones";
import { edgeApi } from "../services/api";
import {
  analyzeVideoFrame,
  createBlinkTracker,
  drawFaceOverlay,
  ensureFaceModelsLoaded,
  stepBlinkTracker
} from "../utils/faceVision";
function EyeLivenessPage({
  biometrics,
  defaultZone = DEFAULT_SECURITY_ZONE,
  onNavigate,
  onLivenessRecorded
}) {
  const requiredBlinks = biometrics?.requiredBlinks ?? 2;
  const [zone, setZone] = useState(() => resolveSecurityZone(defaultZone));
  const [modelsLoading, setModelsLoading] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [liveAnalysis, setLiveAnalysis] = useState(null);
  const [earSeries, setEarSeries] = useState([]);
  const trackerRef = useRef(createBlinkTracker());
  const sampleIdxRef = useRef(0);
  const [blinkCount, setBlinkCount] = useState(0);
  const [avgEarOpen, setAvgEarOpen] = useState(0.29);
  const [minEarObserved, setMinEarObserved] = useState(0.5);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const loopTimerRef = useRef(null);
  const loadHistory = useCallback(async () => {
    try {
      const res = await edgeApi.getLivenessHistory(20);
      setHistory(res.items);
    } catch {
    }
  }, []);
  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);
  const stopCamera = useCallback(() => {
    if (loopTimerRef.current) {
      clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setLiveAnalysis(null);
  }, []);
  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);
  const startCamera = async () => {
    setFeedback(null);
    setCameraError(null);
    setModelsLoading(true);
    try {
      await ensureFaceModelsLoaded();
    } catch (err) {
      setModelsLoading(false);
      setCameraError(
        err instanceof Error ? `Failed to load local eye landmark models: ${err.message}` : "Model load error"
      );
      return;
    }
    setModelsLoading(false);
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      setCameraError('Browser camera access is unavailable. Record "Unable to determine" or switch to QR Access.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false
      });
      streamRef.current = stream;
      trackerRef.current = createBlinkTracker();
      sampleIdxRef.current = 0;
      setBlinkCount(0);
      setEarSeries([]);
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setCameraError("Camera permission denied or device busy. Liveness state is Unable to determine; use QR Access fallback.");
    }
  };
  useEffect(() => {
    if (!cameraActive) return;
    let cancelled = false;
    const tick = async () => {
      if (cancelled || !videoRef.current) return;
      try {
        const res = await analyzeVideoFrame(videoRef.current, { includeDescriptor: false });
        if (cancelled) return;
        setLiveAnalysis(res);
        drawFaceOverlay(canvasRef.current, videoRef.current, res);
        const step = stepBlinkTracker(trackerRef.current, res);
        setBlinkCount(step.snapshot.blinkCount);
        setAvgEarOpen(Number(step.snapshot.openBaselineEar.toFixed(3)));
        setMinEarObserved(Number(step.snapshot.minEarObserved.toFixed(3)));
        if (res.faceDetected && res.eyeRegionDetected) {
          sampleIdxRef.current += 1;
          setEarSeries((prev) => [
            ...prev.slice(-29),
            { sample: sampleIdxRef.current, ear: Number(res.avgEar.toFixed(3)) }
          ]);
        }
      } catch {
      }
      if (!cancelled) {
        loopTimerRef.current = setTimeout(() => {
          void tick();
        }, 45);
      }
    };
    loopTimerRef.current = setTimeout(() => {
      void tick();
    }, 200);
    return () => {
      cancelled = true;
      if (loopTimerRef.current) clearTimeout(loopTimerRef.current);
    };
  }, [cameraActive]);
  const resetChallenge = () => {
    trackerRef.current = createBlinkTracker();
    setBlinkCount(0);
    setEarSeries([]);
    setFeedback(null);
  };
  const handleRecordStatus = async (status) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await edgeApi.recordLivenessCheck({
        securityZone: zone,
        faceDetected: Boolean(liveAnalysis?.faceDetected),
        eyeRegionDetected: Boolean(liveAnalysis?.eyeRegionDetected),
        blinkCount,
        avgEarOpen,
        minEarBlink: minEarObserved > 0.45 ? 0 : minEarObserved,
        lightingScore: liveAnalysis?.lightingScore ?? 0,
        livenessStatus: status
      });
      setFeedback({
        type: status === "Passed" ? "ok" : "err",
        text: `Recorded ${res.record.checkCode}: ${res.record.livenessStatus} (${res.record.explanation})`
      });
      await loadHistory();
      onLivenessRecorded();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to record liveness check."
      });
    } finally {
      setBusy(false);
    }
  };
  const challengeCompleted = blinkCount >= requiredBlinks;
  return <div className="space-y-6">
      {
    /* Header */
  }
      <section className="relative rounded-2xl border border-blue-500/25 bg-gradient-to-r from-slate-900/90 via-[#0D1322]/95 to-slate-900/90 backdrop-blur-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center shadow-lg shadow-blue-950/20 overflow-hidden">
        <div className="absolute -top-24 -left-24 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="lg:col-span-8 space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            <Eye className="h-4 w-4" />
            <span>Eye-Blink Liveness Verification</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Eye-Region &amp; Blink Liveness Challenge
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            Detects eye landmarks using 68-point facial landmark geometry and measures Eye Aspect Ratio (EAR) blink transitions. Requires <strong>{requiredBlinks} natural blink(s)</strong> to reach <strong>Passed</strong> status.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
    type="button"
    onClick={() => onNavigate("face")}
    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-400 hover:to-blue-500 shadow-md shadow-cyan-500/20 cursor-pointer transition-all"
  >
              <ScanFace className="h-3.5 w-3.5" />
              <span>Proceed to Face Access Gate</span>
            </button>
            <button
    type="button"
    onClick={() => onNavigate("qr")}
    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-500 cursor-pointer"
  >
              <QrCode className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
              <span>Fallback: QR Access Control</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-4">
          <div className="overflow-hidden rounded-xl border border-cyan-500/30 dark:border-cyan-500/30 aspect-[16/9] bg-slate-900 dark:bg-[#030712] shadow-lg shadow-cyan-500/10">
            <HolographicEyeVisualizer
              className="w-full h-full"
              showTelemetry={true}
              interactive={true}
            />
          </div>
        </div>
      </section>

      {
    /* Honest Scientific Limitations Banner */
  }
      <div className="rounded-xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-950/25 px-4 py-3 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-semibold">Honest Liveness Capabilities &amp; Boundaries</div>
          <p className="leading-relaxed">
            This module verifies eye-region Eye Aspect Ratio (EAR) blink transitions in live video. It <strong>does not block all sophisticated spoofing attacks</strong> (such as pre-recorded video replay or 3D masks), <strong>does not prove user identity by itself</strong>, and <strong>does not infer emotions, fatigue, or human intentions</strong>.
          </p>
        </div>
      </div>

      {feedback && <div
    className={`rounded-xl border px-4 py-3 text-xs flex items-start gap-2.5 ${feedback.type === "ok" ? "border-emerald-300 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200" : "border-red-300 dark:border-red-500/35 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200"}`}
  >
          {feedback.type === "ok" ? <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" /> : <ShieldAlert className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />}
          <span>{feedback.text}</span>
        </div>}

      {
    /* Live Video + EAR Chart */
  }
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-5 space-y-4 shadow-xs dark:shadow-none flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Live Eye Landmark Capture
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Start camera explicitly and blink slowly {requiredBlinks} time(s).
              </p>
            </div>
            <div className="flex items-center gap-2">
              {cameraActive && <button
    type="button"
    onClick={resetChallenge}
    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
  >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>}
              {cameraActive ? <button
    type="button"
    onClick={stopCamera}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-700 border border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30 cursor-pointer"
  >
                  <CameraOff className="h-3.5 w-3.5" />
                  <span>Stop Camera</span>
                </button> : <button
    type="button"
    disabled={modelsLoading}
    onClick={() => void startCamera()}
    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-400 hover:to-blue-500 shadow-md shadow-cyan-500/20 cursor-pointer transition-all"
  >
                  {modelsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                  <span>{modelsLoading ? "Loading Models..." : "Start Camera"}</span>
                </button>}
            </div>
          </div>

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-300 dark:border-cyan-500/40 bg-slate-950 shadow-inner group">
            {/* HUD Corner Brackets */}
            <div className="absolute top-2.5 left-2.5 w-5 h-5 border-t-2 border-l-2 border-cyan-400 pointer-events-none z-20" />
            <div className="absolute top-2.5 right-2.5 w-5 h-5 border-t-2 border-r-2 border-cyan-400 pointer-events-none z-20" />
            <div className="absolute bottom-2.5 left-2.5 w-5 h-5 border-b-2 border-l-2 border-cyan-400 pointer-events-none z-20" />
            <div className="absolute bottom-2.5 right-2.5 w-5 h-5 border-b-2 border-r-2 border-cyan-400 pointer-events-none z-20" />
            <video
    ref={videoRef}
    playsInline
    muted
    className={`h-full w-full object-cover ${cameraActive ? "block" : "hidden"}`}
  />
            <canvas
    ref={canvasRef}
    className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${cameraActive ? "block" : "hidden"} z-10`}
  />
            {cameraActive && (
              <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
                <div className="hologram-scanline" />
                <div className="absolute inset-0 bg-gradient-to-b from-blue-500/5 via-transparent to-cyan-500/5" />
                <div className="absolute top-3 left-10 right-10 flex items-center justify-between text-[10px] font-mono text-cyan-300 drop-shadow-[0_0_6px_rgba(6,182,212,0.8)] pointer-events-none">
                  <span className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" />
                    EAR EYE-LANDMARK OPTICAL TRACKER
                  </span>
                  <span>68-LANDMARKS · 30 FPS</span>
                </div>
              </div>
            )}
            {!cameraActive && <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center space-y-3 bg-slate-100 dark:bg-[#070B14]">
                <Eye className="h-10 w-10 text-blue-600 dark:text-blue-400" />
                <div className="text-xs text-slate-600 dark:text-slate-400 max-w-sm">
                  {cameraError || "Click Start Camera to inspect Eye Aspect Ratio (EAR) landmarks locally."}
                </div>
              </div>}
          </div>
        </div>

        {
    /* Right: Challenge Progress, EAR Telemetry & Record Controls */
  }
        <div className="lg:col-span-6 rounded-2xl edge-animated-border-subtle p-5 space-y-4 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Real-Time EAR Waveform &amp; Verdict
            </h3>
            <SeverityIndicator
    classification={challengeCompleted ? "Passed" : cameraActive && liveAnalysis?.eyeRegionDetected ? "Unable to determine" : "Unable to determine"}
  />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Eye Region</div>
              <div
    className={`font-mono font-bold mt-0.5 ${liveAnalysis?.eyeRegionDetected ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500"}`}
  >
                {liveAnalysis?.eyeRegionDetected ? "Locked" : "Missing"}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Live Avg EAR</div>
              <div className="font-mono font-bold text-blue-700 dark:text-blue-400 mt-0.5">
                {liveAnalysis?.avgEar ? liveAnalysis.avgEar.toFixed(3) : "0.000"}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Blinks Count</div>
              <div
    className={`font-mono font-bold mt-0.5 ${challengeCompleted ? "text-emerald-600 dark:text-emerald-400" : "text-cyan-700 dark:text-cyan-400"}`}
  >
                {blinkCount} / {requiredBlinks}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Min Blink EAR</div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {minEarObserved > 0.45 ? "—" : minEarObserved.toFixed(3)}
              </div>
            </div>
          </div>

          <div className="h-44 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-2">
            {earSeries.length === 0 ? <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                Start camera to view real-time Eye Aspect Ratio (EAR) dip transitions during blinks.
              </div> : <ResponsiveContainer width="100%" height="100%">
                <LineChart data={earSeries} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="sample" stroke="#64748B" fontSize={10} />
                  <YAxis stroke="#64748B" fontSize={10} domain={[0.1, 0.45]} />
                  <Tooltip />
                  <ReferenceLine y={0.22} stroke="#F59E0B" strokeDasharray="3 3" />
                  <Line type="monotone" dataKey="ear" name="Avg EAR" stroke="#06B6D4" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>}
          </div>

          <div className="space-y-2 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Security Zone</span>
              <select
    value={zone}
    onChange={(e) => setZone(e.target.value)}
    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
  >
                {SECURITY_ZONES.map((z) => <option key={z} value={z}>
                    {z}
                  </option>)}
              </select>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
    type="button"
    disabled={busy || !challengeCompleted}
    onClick={() => void handleRecordStatus("Passed")}
    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-45 cursor-pointer"
  >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Log Passed</span>
              </button>
              <button
    type="button"
    disabled={busy}
    onClick={() => void handleRecordStatus("Failed")}
    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
  >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>Log Failed (Alert)</span>
              </button>
              <button
    type="button"
    disabled={busy}
    onClick={() => void handleRecordStatus("Unable to determine")}
    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
  >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Unable to Determine</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {
    /* Persisted Liveness Check History */
  }
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] overflow-hidden shadow-xs dark:shadow-none">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recent Liveness Verification Records ({history.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0B101D] text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Check ID</th>
                <th className="py-2.5 px-4 font-medium">Timestamp</th>
                <th className="py-2.5 px-4 font-medium">Zone</th>
                <th className="py-2.5 px-4 font-medium text-right">Blinks</th>
                <th className="py-2.5 px-4 font-medium text-right">Lighting</th>
                <th className="py-2.5 px-4 font-medium">Result</th>
                <th className="py-2.5 px-4 font-medium">Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
              {history.length === 0 ? <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No liveness verification checks logged yet.
                  </td>
                </tr> : history.map((item) => <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/25">
                    <td className="py-2.5 px-4 font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                      {item.checkCode}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {new Date(item.timestamp).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">{item.securityZone}</td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-800 dark:text-slate-200">
                      {item.blinkCount} / {item.requiredBlinks}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-right text-slate-600 dark:text-slate-300">
                      {item.lightingScore}/100
                    </td>
                    <td className="py-2.5 px-4">
                      <SeverityIndicator classification={item.livenessStatus} compact />
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 max-w-md truncate">
                      {item.explanation}
                    </td>
                  </tr>)}
            </tbody>
          </table>
        </div>
      </section>
    </div>;
}
export {
  EyeLivenessPage
};
