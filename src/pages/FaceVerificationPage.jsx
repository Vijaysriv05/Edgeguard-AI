import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Eye,
  FileCheck2,
  Loader2,
  QrCode,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserCheck,
  UserPlus
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import faceModuleImg from "../assets/images/face_verification_module_1794824961376.jpg";
import { EmptyState } from "../components/EmptyState";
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
function FaceVerificationPage({
  biometrics,
  defaultZone = DEFAULT_SECURITY_ZONE,
  onNavigate,
  onAccessRecorded
}) {
  const requiredBlinks = biometrics?.requiredBlinks ?? 2;
  const similarityThreshold = biometrics?.faceSimilarityThreshold ?? 55;
  const [mode, setMode] = useState("verify");
  const [zone, setZone] = useState(() => resolveSecurityZone(defaultZone));
  const [modelsReady, setModelsReady] = useState(false);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [cameraPermission, setCameraPermission] = useState("GRANTED");
  const [liveAnalysis, setLiveAnalysis] = useState(null);
  const blinkTrackerRef = useRef(createBlinkTracker());
  const latestDescriptorRef = useRef(null);
  const frameCounterRef = useRef(0);
  const [blinkCount, setBlinkCount] = useState(0);
  const [manualLivenessOverride, setManualLivenessOverride] = useState("AUTO");
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const loopTimerRef = useRef(null);
  const [userId, setUserId] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("Authorized User");
  const [department, setDepartment] = useState("Security Operations");
  const [authorized, setAuthorized] = useState(true);
  const [consentGiven, setConsentGiven] = useState(false);
  const [profiles, setProfiles] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [latestAttempt, setLatestAttempt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const loadData = useCallback(async () => {
    try {
      const [profRes, attRes] = await Promise.all([
        edgeApi.getFaceProfiles(),
        edgeApi.getAccessAttempts(20)
      ]);
      setProfiles(profRes.profiles);
      setAttempts(attRes.attempts);
      if (attRes.attempts.length > 0 && !latestAttempt) {
        setLatestAttempt(attRes.attempts[0]);
      }
    } catch {
    }
  }, [latestAttempt]);
  useEffect(() => {
    void loadData();
  }, [loadData]);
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
    latestDescriptorRef.current = null;
  }, []);
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);
  const startCamera = async () => {
    setFeedback(null);
    setCameraError(null);
    setModelsLoading(true);
    try {
      await ensureFaceModelsLoaded();
      setModelsReady(true);
    } catch (err) {
      setModelsLoading(false);
      setCameraError(
        err instanceof Error ? `Could not load local vision weights: ${err.message}` : "Failed to load local vision weights."
      );
      return;
    }
    setModelsLoading(false);
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      setCameraPermission("DENIED");
      setCameraError("Browser camera API is unavailable in this context. Use QR Access Control or log Manual Verification Required.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false
      });
      streamRef.current = stream;
      setCameraPermission("GRANTED");
      blinkTrackerRef.current = createBlinkTracker();
      latestDescriptorRef.current = null;
      frameCounterRef.current = 0;
      setBlinkCount(0);
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err) {
      setCameraPermission("DENIED");
      setCameraActive(false);
      setCameraError(
        err instanceof Error && err.name === "NotAllowedError" ? "Camera permission was denied. EdgeGuard enforces Manual Verification Required or QR Access fallback." : "Camera hardware could not be accessed. Log Manual Verification Required or switch to QR Access Control."
      );
    }
  };
  useEffect(() => {
    if (!cameraActive) return;
    let cancelled = false;
    const tick = async () => {
      if (cancelled || !videoRef.current) return;
      try {
        const computeDescriptor = frameCounterRef.current % 15 === 0 || !latestDescriptorRef.current;
        frameCounterRef.current += 1;
        const res = await analyzeVideoFrame(videoRef.current, { includeDescriptor: computeDescriptor });
        if (cancelled) return;
        if (res.descriptor) {
          latestDescriptorRef.current = res.descriptor;
        } else if (!res.faceDetected) {
          latestDescriptorRef.current = null;
        }
        setLiveAnalysis({
          ...res,
          descriptor: res.descriptor || latestDescriptorRef.current
        });
        drawFaceOverlay(canvasRef.current, videoRef.current, res);
        const blinkStep = stepBlinkTracker(blinkTrackerRef.current, res);
        setBlinkCount(blinkStep.snapshot.blinkCount);
      } catch {
      }
      if (!cancelled) {
        loopTimerRef.current = setTimeout(() => {
          void tick();
        }, 20);
      }
    };
    loopTimerRef.current = setTimeout(() => {
      void tick();
    }, 100);
    return () => {
      cancelled = true;
      if (loopTimerRef.current) clearTimeout(loopTimerRef.current);
    };
  }, [cameraActive]);
  const effectiveLivenessStatus = manualLivenessOverride !== "AUTO" ? manualLivenessOverride : cameraPermission === "DENIED" ? "Unable to determine" : blinkCount >= requiredBlinks ? "Passed" : liveAnalysis?.faceDetected && !liveAnalysis.eyeRegionDetected ? "Unable to determine" : "Failed";
  const handleEnrollFace = async () => {
    setFeedback(null);
    if (!userId.trim() || !fullName.trim()) {
      setFeedback({ type: "err", text: "User ID and Full Name are required for enrollment." });
      return;
    }
    if (!consentGiven) {
      setFeedback({
        type: "err",
        text: "Explicit biometric consent must be checked before enrolling a 128-D face descriptor."
      });
      return;
    }
    if (!cameraActive || !liveAnalysis?.faceDetected || !liveAnalysis.descriptor) {
      setFeedback({
        type: "err",
        text: "Start the camera and center a single face clearly inside the guide before enrolling."
      });
      return;
    }
    if (liveAnalysis.imageQuality !== "GOOD") {
      setFeedback({
        type: "err",
        text: `Cannot enroll yet: ${liveAnalysis.guidanceMessage}`
      });
      return;
    }
    setBusy(true);
    try {
      const res = await edgeApi.enrollFaceProfile({
        userId: userId.trim(),
        fullName: fullName.trim(),
        role,
        department: department.trim(),
        authorized,
        consentGiven,
        descriptor: liveAnalysis.descriptor
      });
      setFeedback({
        type: "ok",
        text: res.message || `Enrolled ${fullName.trim()} (128-D descriptor only; zero raw photos stored).`
      });
      setUserId("");
      setFullName("");
      setConsentGiven(false);
      await loadData();
      onAccessRecorded();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Face enrollment failed."
      });
    } finally {
      setBusy(false);
    }
  };
  const handleVerifyAccess = async (forceDeniedCamera = false) => {
    setFeedback(null);
    setBusy(true);
    const perm = forceDeniedCamera || cameraPermission === "DENIED" || !cameraActive ? "DENIED" : "GRANTED";
    try {
      let frameAnalysis = liveAnalysis;
      if (perm === "GRANTED" && videoRef.current && (!frameAnalysis?.descriptor || !frameAnalysis?.faceDetected)) {
        const fresh = await analyzeVideoFrame(videoRef.current, { includeDescriptor: true });
        if (fresh.descriptor) latestDescriptorRef.current = fresh.descriptor;
        frameAnalysis = { ...fresh, descriptor: fresh.descriptor || latestDescriptorRef.current };
      }
      const res = await edgeApi.verifyAccess({
        securityZone: zone,
        cameraPermission: perm,
        faceDetected: perm === "GRANTED" ? Boolean(frameAnalysis?.faceDetected) : false,
        faceCount: perm === "GRANTED" ? frameAnalysis?.faceCount ?? 0 : 0,
        imageQuality: perm === "GRANTED" ? frameAnalysis?.imageQuality ?? "UNAVAILABLE" : "UNAVAILABLE",
        lightingScore: perm === "GRANTED" ? frameAnalysis?.lightingScore ?? 0 : 0,
        eyeRegionDetected: perm === "GRANTED" ? Boolean(frameAnalysis?.eyeRegionDetected) : false,
        blinkCount: perm === "GRANTED" ? blinkCount : 0,
        requiredBlinks,
        livenessStatus: perm === "DENIED" ? "Unable to determine" : effectiveLivenessStatus,
        descriptor: perm === "GRANTED" ? frameAnalysis?.descriptor ?? latestDescriptorRef.current ?? null : null
      });
      setLatestAttempt(res.attempt);
      setFeedback({
        type: res.attempt.accessDecision === "Access Granted" ? "ok" : "err",
        text: `${res.attempt.accessDecision}: ${res.attempt.explanation}`
      });
      await loadData();
      onAccessRecorded();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Access verification failed."
      });
    } finally {
      setBusy(false);
    }
  };
  const handleToggleAuthorize = async (prof) => {
    setBusy(true);
    try {
      await edgeApi.updateFaceProfile(prof.id, { authorized: !prof.authorized });
      await loadData();
    } finally {
      setBusy(false);
    }
  };
  const handleDeleteProfile = async (prof) => {
    setBusy(true);
    try {
      await edgeApi.deleteFaceProfile(prof.id);
      await loadData();
      onAccessRecorded();
    } finally {
      setBusy(false);
    }
  };
  return <div className="space-y-6">
      {/* Visual Module Header */}
      <section className="relative rounded-2xl border border-cyan-500/20 bg-gradient-to-r from-slate-900/90 via-[#0D1322]/95 to-slate-900/90 backdrop-blur-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center shadow-lg shadow-cyan-950/20 overflow-hidden">
        <div className="absolute -top-24 -left-24 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="lg:col-span-8 space-y-2 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-semibold uppercase tracking-wider bg-cyan-500/10 text-cyan-400 border border-cyan-500/25">
            <ScanFace className="h-3.5 w-3.5" />
            <span>Security Layer 2 · Biometric Access Control</span>
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" />
          </div>
          <h2 className="font-display text-lg sm:text-2xl font-bold text-white tracking-tight">
            Face Enrollment, Recognition &amp; Access Verification
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
            Enrolls authorized users with explicit consent as 128-D numeric descriptors only (no raw photos stored) and verifies access against both similarity threshold ({similarityThreshold}%) and Eye-Liveness check ({requiredBlinks} blinks). Face detection alone never grants access.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMode("verify")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all duration-300 ${
                mode === "verify"
                  ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/30 scale-[1.02]"
                  : "bg-slate-800/60 hover:bg-slate-800 text-slate-300 border border-slate-700/60 hover:border-cyan-500/40"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Live Access Verification</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("enroll")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all duration-300 ${
                mode === "enroll"
                  ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/30 scale-[1.02]"
                  : "bg-slate-800/60 hover:bg-slate-800 text-slate-300 border border-slate-700/60 hover:border-cyan-500/40"
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Authorized Face Enrollment</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("liveness")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium border border-slate-700/70 text-slate-300 hover:border-cyan-400 hover:text-cyan-300 bg-slate-800/30 transition-all cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-cyan-400" />
              <span>Open Standalone Liveness Module</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 relative z-10">
          <div className="overflow-hidden rounded-xl border border-cyan-500/30 aspect-[16/9] bg-slate-950 relative shadow-inner group">
            <img
              src={faceModuleImg}
              alt="EdgeGuard AI Facial Access Verification Unit"
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] font-mono text-cyan-300/80 px-2 py-0.5 rounded bg-slate-950/70 backdrop-blur-xs border border-cyan-500/20">
              <span>FACIAL GATE ENGINE</span>
              <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> ACTIVE</span>
            </div>
          </div>
        </div>
      </section>

      {
    /* Probabilistic Limitation Callout */
  }
      <div className="rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-950/25 px-4 py-3 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <span>
          <strong>Biometric Accuracy Notice:</strong> Facial descriptor similarity depends on lighting, camera angle, and occlusion and is <strong>not 100% accurate</strong>. Access Granted requires verified identity match, Passed eye-blink liveness, and sufficient image quality; otherwise EdgeGuard enforces <strong>Access Denied</strong> or <strong>Manual Verification Required</strong>.
        </span>
      </div>

      {feedback && <div
    className={`rounded-xl border px-4 py-3 text-xs flex items-start gap-2.5 ${feedback.type === "ok" ? "border-emerald-300 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200" : "border-red-300 dark:border-red-500/35 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200"}`}
  >
          {feedback.type === "ok" ? <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" /> : <ShieldAlert className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />}
          <span>{feedback.text}</span>
        </div>}

      {
    /* Main Split Workspace */
  }
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {
    /* Left: Live Camera & Guidance */
  }
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-5 space-y-4 shadow-xs dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Camera Feed &amp; Quality Inspector
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Explicit camera permission required — stream never auto-starts without your click.
              </p>
            </div>
            {cameraActive ? <button
    type="button"
    onClick={stopCamera}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30 cursor-pointer"
  >
                <CameraOff className="h-3.5 w-3.5" />
                <span>Stop Camera</span>
              </button> : <button
    type="button"
    disabled={modelsLoading}
    onClick={() => void startCamera()}
    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-700 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
  >
                {modelsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                <span>{modelsLoading ? "Loading Vision Models..." : "Start Camera"}</span>
              </button>}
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
            {/* Futuristic Hologram Laser Scanline Overlay */}
            {cameraActive && (
              <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
                <div className="hologram-scanline" />
                <div className="absolute inset-0 bg-gradient-to-b from-cyan-500/5 via-transparent to-blue-500/5" />
                <div className="absolute top-3 left-10 right-10 flex items-center justify-between text-[10px] font-mono text-cyan-300 drop-shadow-[0_0_6px_rgba(6,182,212,0.8)] pointer-events-none">
                  <span className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" />
                    HUD 128-D DESCRIPTOR ENGINE
                  </span>
                  <span>FPS: 30 · 640x480</span>
                </div>
              </div>
            )}
            {!cameraActive && <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center space-y-3 bg-slate-100 dark:bg-[#070B14]">
                <div className="h-12 w-12 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                  <Camera className="h-6 w-6" />
                </div>
                <div className="space-y-1 max-w-sm">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Camera Standby
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click <strong>Start Camera</strong> to enable local face detection, quality inspection, and eye-blink checks. No video is ever uploaded or saved.
                  </p>
                </div>
                {cameraError && <div className="rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 max-w-md">
                    {cameraError}
                  </div>}
              </div>}
          </div>

          {
    /* Live Telemetry Quality Bar */
  }
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Face Lock</div>
              <div
    className={`font-mono font-bold mt-0.5 ${liveAnalysis?.faceDetected ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"}`}
  >
                {liveAnalysis?.faceDetected ? `${liveAnalysis.faceCount} Detected` : "None"}
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Image Quality</div>
              <div
    className={`font-mono font-bold mt-0.5 ${liveAnalysis?.imageQuality === "GOOD" ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}
  >
                {liveAnalysis?.imageQuality ?? (cameraActive ? "Checking" : "Standby")}
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Lighting</div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {liveAnalysis ? `${liveAnalysis.lightingScore}/100` : "—"}
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800 p-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Live Blinks</div>
              <div className="flex items-baseline justify-between gap-1 mt-0.5">
                <span
    className={`font-mono font-bold ${blinkCount >= requiredBlinks ? "text-emerald-600 dark:text-emerald-400" : "text-cyan-700 dark:text-cyan-400"}`}
  >
                  {blinkCount} / {requiredBlinks}
                </span>
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  {liveAnalysis?.faceDetected ? `EAR ${liveAnalysis.avgEar.toFixed(2)}` : ""}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
            <span>
              {liveAnalysis?.guidanceMessage || (modelsReady ? "Center your face clearly inside the guide frame." : "Vision models load locally from /models on demand.")}
            </span>
            {cameraActive && <button
    type="button"
    onClick={() => {
      blinkTrackerRef.current = createBlinkTracker();
      setBlinkCount(0);
    }}
    className="text-cyan-700 dark:text-cyan-400 font-semibold hover:underline cursor-pointer shrink-0"
  >
                Reset Blinks
              </button>}
          </div>
        </div>

        {
    /* Right: Verify Decision Form OR Consent Enrollment Form */
  }
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-5 space-y-5 shadow-xs dark:shadow-none">
          {mode === "verify" ? <>
              <div className="border-b border-slate-200 dark:border-slate-800/80 pb-3">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Access Decision Gate (Face + Eye-Liveness)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Backend verifies your 128-D face match against enrolled authorized users AND requires Passed blink liveness.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="block space-y-1.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Security Zone</span>
                  <select
    value={zone}
    onChange={(e) => setZone(e.target.value)}
    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
  >
                    {SECURITY_ZONES.map((z) => <option key={z} value={z}>
                        {z}
                      </option>)}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Liveness Status Input
                  </span>
                  <select
    value={manualLivenessOverride}
    onChange={(e) => setManualLivenessOverride(e.target.value)}
    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
  >
                    <option value="AUTO">Auto from Live Camera ({effectiveLivenessStatus})</option>
                    <option value="Passed">Simulate/Use Passed</option>
                    <option value="Failed">Simulate/Use Failed</option>
                    <option value="Unable to determine">Unable to determine</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
    type="button"
    disabled={busy}
    onClick={() => void handleVerifyAccess(false)}
    className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-700 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
  >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{busy ? "Evaluating Access..." : "Verify Access & Log Decision"}</span>
                </button>

                <button
    type="button"
    disabled={busy}
    onClick={() => void handleVerifyAccess(true)}
    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/25 text-amber-800 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
  >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Log Camera Unavailable</span>
                </button>

                <button
    type="button"
    onClick={() => onNavigate("qr")}
    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] text-slate-800 dark:text-slate-200 hover:border-cyan-500 cursor-pointer"
  >
                  <QrCode className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                  <span>QR Fallback</span>
                </button>
              </div>

              {
    /* Latest Decision Card */
  }
              {latestAttempt ? <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                      {latestAttempt.attemptCode} · {latestAttempt.securityZone}
                    </span>
                    <SeverityIndicator classification={latestAttempt.accessDecision} />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="rounded-lg bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800 p-2.5">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Face Outcome</div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                        {latestAttempt.faceOutcome}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800 p-2.5">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Similarity</div>
                      <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                        {latestAttempt.similarityScore}% (Min {latestAttempt.thresholdUsed}%)
                      </div>
                    </div>
                    <div className="rounded-lg bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800 p-2.5">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Eye-Liveness</div>
                      <div className="mt-0.5">
                        <SeverityIndicator classification={latestAttempt.livenessStatus} compact />
                      </div>
                    </div>
                  </div>

                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {latestAttempt.explanation}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-slate-600 dark:text-slate-400">
                      <strong>Action:</strong> {latestAttempt.recommendedAction}
                    </span>
                    <button
    type="button"
    onClick={() => onNavigate("reports")}
    className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-400 font-semibold hover:underline cursor-pointer"
  >
                      <FileCheck2 className="h-3.5 w-3.5" />
                      <span>Open Structured Report</span>
                    </button>
                  </div>
                </div> : <EmptyState
    compact
    icon={ScanFace}
    title="No activity recorded yet"
    description={`No access attempts recorded yet. Start camera, blink ${requiredBlinks} time(s), and click Verify Access.`}
  />}
            </> : <>
              <div className="border-b border-slate-200 dark:border-slate-800/80 pb-3">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Consent-Based Face Enrollment (128-D Descriptor Only)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Captures only a compact numeric biometric embedding vector — zero raw photos or video frames are transmitted or stored.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">User ID *</span>
                  <input
    type="text"
    value={userId}
    onChange={(e) => setUserId(e.target.value)}
    placeholder="e.g. ENG-001"
    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] font-mono text-slate-900 dark:text-slate-100"
  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Full Name *</span>
                  <input
    type="text"
    value={fullName}
    onChange={(e) => setFullName(e.target.value)}
    placeholder="e.g. Ananya Sharma"
    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Role</span>
                  <select
    value={role}
    onChange={(e) => setRole(e.target.value)}
    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
  >
                    <option value="Authorized User">Authorized User</option>
                    <option value="Operator">Operator</option>
                    <option value="Admin">Admin</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Department</span>
                  <input
    type="text"
    value={department}
    onChange={(e) => setDepartment(e.target.value)}
    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
  />
                </label>
              </div>

              <div className="space-y-2 text-xs">
                <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] cursor-pointer">
                  <span className="text-slate-800 dark:text-slate-200 font-medium">
                    Authorize user for Access Granted status
                  </span>
                  <input
    type="checkbox"
    checked={authorized}
    onChange={(e) => setAuthorized(e.target.checked)}
    className="h-4 w-4 accent-cyan-600"
  />
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-lg border border-cyan-200 dark:border-cyan-500/30 bg-cyan-50/70 dark:bg-cyan-950/20 cursor-pointer">
                  <input
    type="checkbox"
    checked={consentGiven}
    onChange={(e) => setConsentGiven(e.target.checked)}
    className="h-4 w-4 accent-cyan-600 mt-0.5 shrink-0"
  />
                  <span className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    <strong>Biometric Consent *:</strong> I confirm explicit user consent to extract and store a numeric 128-D face descriptor in MongoDB (<code className="font-mono">face_profiles</code>) solely for access verification. Raw photos and video are never stored.
                  </span>
                </label>
              </div>

              <button
    type="button"
    disabled={busy}
    onClick={() => void handleEnrollFace()}
    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-700 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
  >
                <UserPlus className="h-4 w-4" />
                <span>{busy ? "Enrolling Descriptor..." : "Capture 128-D Descriptor & Enroll"}</span>
              </button>
            </>}
        </div>
      </section>

      {
    /* Bottom Split: Enrolled Profiles Registry + Recent Access Decisions */
  }
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {
    /* Enrolled Profiles */
  }
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-[#0D1322]/95 backdrop-blur-md overflow-hidden shadow-sm dark:shadow-none hover:border-cyan-500/30 transition-all duration-300">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Enrolled Profiles ({profiles.length})
              </h3>
            </div>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              Descriptors only
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800/70 max-h-80 overflow-y-auto">
            {profiles.length === 0 ? <div className="p-5">
                <EmptyState
    compact
    icon={UserPlus}
    title="No records available yet"
    description="Switch to Authorized Face Enrollment above to enroll your first consented 128-D face profile."
  />
              </div> : profiles.map((p) => <div key={p.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {p.fullName}{" "}
                      <span className="font-mono text-[11px] text-cyan-700 dark:text-cyan-400">
                        ({p.userId})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {p.role} · {p.descriptorLength}-D vector · Consent {new Date(p.consentTimestamp).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
    type="button"
    disabled={busy}
    onClick={() => void handleToggleAuthorize(p)}
    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${p.authorized ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30" : "bg-red-50 text-red-700 border border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30"}`}
  >
                      {p.authorized ? "Authorized" : "Revoked"}
                    </button>
                    <button
    type="button"
    disabled={busy}
    onClick={() => void handleDeleteProfile(p)}
    title="Delete enrolled profile"
    className="p-1.5 rounded-md text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
  >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>)}
          </div>
        </div>

        {
    /* Recent Access Attempts Table */
  }
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-[#0D1322]/95 backdrop-blur-md overflow-hidden shadow-sm dark:shadow-none hover:border-cyan-500/30 transition-all duration-300">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldOff className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recent Access Decisions ({attempts.length})
              </h3>
            </div>
            <button
    type="button"
    onClick={() => onNavigate("reports")}
    className="text-xs font-medium text-cyan-700 dark:text-cyan-400 hover:underline cursor-pointer"
  >
              View 14-Field Reports
            </button>
          </div>

          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0B101D] text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3 font-medium">Attempt</th>
                  <th className="py-2.5 px-3 font-medium">Zone</th>
                  <th className="py-2.5 px-3 font-medium">Face Outcome</th>
                  <th className="py-2.5 px-3 font-medium">Liveness</th>
                  <th className="py-2.5 px-3 font-medium">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                {attempts.length === 0 ? <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      No access verification attempts recorded yet.
                    </td>
                  </tr> : attempts.map((a) => <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/25">
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                        <div className="font-semibold text-cyan-700 dark:text-cyan-300">
                          {a.attemptCode}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {new Date(a.timestamp).toLocaleTimeString()}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                        {a.securityZone}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200">
                        <div>{a.faceOutcome}</div>
                        {a.matchedUserName && <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {a.matchedUserName} ({a.similarityScore}%)
                          </div>}
                      </td>
                      <td className="py-2.5 px-3">
                        <SeverityIndicator classification={a.livenessStatus} compact />
                      </td>
                      <td className="py-2.5 px-3">
                        <SeverityIndicator classification={a.accessDecision} compact />
                      </td>
                    </tr>)}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>;
}
export {
  FaceVerificationPage
};
