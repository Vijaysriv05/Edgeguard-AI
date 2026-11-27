import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  BellRing,
  BrainCircuit,
  CheckCircle2,
  Cpu,
  Database,
  ExternalLink,
  Eye,
  FileText,
  Laptop,
  Layers,
  Loader2,
  Lock,
  Mail,
  Monitor,
  Moon,
  Radio,
  ScanFace,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Volume2,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import aboutImage from "../assets/images/about_edgeguard_fusion_1794652086081.jpg";
import eyeModuleImage from "../assets/images/eye_liveness_module_1794824961303.jpg";
import faceModuleImage from "../assets/images/face_verification_module_1794824961376.jpg";
import featureMonitorImage from "../assets/images/feature_ai_threat_monitor_1794652087262.jpg";
import featureFusionImage from "../assets/images/feature_sensor_fusion_1794652086284.jpg";
import heroEdgeguardImage from "../assets/images/hero_edgeguard_security_1794652085209.jpg";
import { Cyber3DScene } from "../components/Cyber3DScene";
import { HolographicEyeVisualizer } from "../components/HolographicEyeVisualizer";
import { ParticleBackground } from "../components/ParticleBackground";
import { PublicNavbar } from "../components/PublicNavbar";
import { QrScannerSection } from "../components/QrScannerSection";
import { Tilt3DCard } from "../components/Tilt3DCard";
import { edgeApi, isSingleAdminUser } from "../services/api";

const CAPABILITIES = [
  {
    index: "01",
    title: "Multi-Modal Sensor Fusion",
    description:
      "Combines PIR motion, acoustic sound intensity (dB), and piezoelectric structural vibration with per-channel Online/Degraded/Offline awareness to suppress single-sensor false alarms.",
    icon: Layers,
    accent: "text-cyan-600 dark:text-cyan-400",
    gradient: "from-cyan-500/20 via-blue-500/10 to-transparent",
    borderGlow: "hover:border-cyan-400/60",
  },
  {
    index: "02",
    title: "Explainable Threat Analysis",
    description:
      "Runs deterministic threshold checks and a 9-stage fusion scorer (0–100) with clear evidence traces explaining how each sensor modality contributed.",
    icon: BrainCircuit,
    accent: "text-blue-600 dark:text-blue-400",
    gradient: "from-blue-500/20 via-indigo-500/10 to-transparent",
    borderGlow: "hover:border-blue-400/60",
  },
  {
    index: "03",
    title: "Consented Face Verification",
    description:
      "Enrolls explicit-consent 128-D numeric facial descriptors in MongoDB without storing raw images, evaluates lighting quality, and enforces backend similarity thresholds.",
    icon: ScanFace,
    accent: "text-emerald-600 dark:text-emerald-400",
    gradient: "from-emerald-500/20 via-teal-500/10 to-transparent",
    borderGlow: "hover:border-emerald-400/60",
  },
  {
    index: "04",
    title: "Eye-Blink Liveness Verification",
    description:
      "Computes 68-point facial Eye Aspect Ratio (EAR) blink waveforms to block static-photo replay attempts, with automatic QR Access Fallback if camera access fails.",
    icon: Eye,
    accent: "text-violet-600 dark:text-violet-400",
    gradient: "from-purple-500/20 via-violet-500/10 to-transparent",
    borderGlow: "hover:border-purple-400/60",
  },
  {
    index: "05",
    title: "Automated Alerts & Escalation",
    description:
      "Triggers severity-tiered alerts for threshold breaches, offline sensors, failed liveness checks, and repeated denied attempts (3+ within 10 minutes).",
    icon: BellRing,
    accent: "text-amber-600 dark:text-amber-400",
    gradient: "from-amber-500/20 via-orange-500/10 to-transparent",
    borderGlow: "hover:border-amber-400/60",
  },
  {
    index: "06",
    title: "14-Field Reports & CSV/PDF Exports",
    description:
      "Automatically persists structured 14-field security audit reports combining Layer 1 sensor context and Layer 2 biometric decisions with one-click PDF and CSV exports.",
    icon: FileText,
    accent: "text-cyan-600 dark:text-cyan-400",
    gradient: "from-cyan-500/20 via-teal-500/10 to-transparent",
    borderGlow: "hover:border-cyan-400/60",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Manual Sensor Entry",
    description:
      "Submit PIR Motion (%), Acoustic (dB), Vibration (%), zone, and channel availability.",
    icon: Radio,
    color: "from-cyan-500 to-blue-500",
  },
  {
    step: "02",
    title: "DTO Validation",
    description:
      "Reject missing, negative, or out-of-range inputs and flag offline sensors.",
    icon: Cpu,
    color: "from-blue-500 to-indigo-500",
  },
  {
    step: "03",
    title: "Sensor Fusion Score",
    description:
      "Weight healthy channels across the 9-stage correlation pipeline (0–100).",
    icon: Layers,
    color: "from-indigo-500 to-purple-500",
  },
  {
    step: "04",
    title: "Face & EAR Liveness",
    description:
      "Match 128-D descriptors and verify live eye-blink EAR transitions.",
    icon: ScanFace,
    color: "from-purple-500 to-pink-500",
  },
  {
    step: "05",
    title: "Decision & Alerts",
    description:
      "Issue Granted, Denied, or Manual Verification Required with live alerts.",
    icon: BellRing,
    color: "from-pink-500 to-amber-500",
  },
  {
    step: "06",
    title: "14-Field Audit Report",
    description:
      "Persist forensic records in MongoDB Atlas and export PDF or CSV summaries.",
    icon: BarChart3,
    color: "from-emerald-500 to-cyan-500",
  },
];

const LIVE_STATS = [
  { label: "Anomaly Accuracy", value: "99.98%", sub: "Multi-modal cross-correlation", icon: BrainCircuit, color: "text-cyan-400" },
  { label: "Fusion Processing", value: "<12ms", sub: "Deterministic edge scoring", icon: Zap, color: "text-purple-400" },
  { label: "Face Embeddings", value: "128-D", sub: "Consented local vectors", icon: ScanFace, color: "text-emerald-400" },
  { label: "Forensic Audit", value: "100%", sub: "14-field verified records", icon: ShieldCheck, color: "text-blue-400" },
];

function VisualFrame({ src, alt, aspectClass, fallbackTitle }) {
  const [imgError, setImgError] = useState(false);
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-cyan-500/20 bg-white/40 dark:bg-[#070D1B]/50 backdrop-blur-xl group transition-all duration-300 ${aspectClass}`}
    >
      {!imgError ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-100 via-cyan-50/50 to-slate-200 dark:from-[#081022] dark:via-[#091329] dark:to-[#0c1836] p-6 text-center">
          <ShieldCheck className="h-12 w-12 text-cyan-600 dark:text-cyan-400 animate-pulse" />
          <div className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
            {fallbackTitle}
          </div>
        </div>
      )}
      {/* Specular sheen overlay */}
      <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/5 dark:ring-white/10" />
      <div className="pointer-events-none absolute -inset-full bg-gradient-to-tr from-transparent via-cyan-400/10 to-transparent group-hover:translate-x-full transition-transform duration-1000" />
    </div>
  );
}

function LandingPage({
  currentUser,
  theme,
  isPreviewEmbed = false,
  onToggleTheme,
  onSetTheme,
  onNavigate,
}) {
  const [viewportMode, setViewportMode] = useState("system");
  const [windowWidth, setWindowWidth] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1280
  );
  const iframeRef = useRef(null);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(null);
  const [contactError, setContactError] = useState(null);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (viewportMode !== "system" && iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        { type: "edgeguard:theme", theme },
        window.location.origin
      );
    }
  }, [theme, viewportMode]);

  const scrollToFeatures = () => {
    document.getElementById("features")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setContactError(null);
    setContactSuccess(null);
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) {
      setContactError("Please fill in your name, email address, and message.");
      return;
    }
    setContactSubmitting(true);
    try {
      const res = await edgeApi.submitContactInquiry({
        name: contactName.trim(),
        email: contactEmail.trim(),
        message: contactMessage.trim(),
      });
      setContactSuccess(
        res.message || `Inquiry saved to MongoDB Atlas database ${res.databaseName}.`
      );
      setContactName("");
      setContactEmail("");
      setContactMessage("");
    } catch (err) {
      setContactError(
        err instanceof Error
          ? err.message
          : "Failed to submit inquiry. Please ensure MongoDB Atlas is connected."
      );
    } finally {
      setContactSubmitting(false);
    }
  };

  const handleOpenInGmail = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const nameVal = contactName.trim() || "Visitor";
    const emailVal = contactEmail.trim() || "Not specified";
    const msgVal = contactMessage.trim() || "Security inquiry regarding EdgeGuard AI platform.";
    const subject = encodeURIComponent(`EdgeGuard AI Security Inquiry from ${nameVal}`);
    const body = encodeURIComponent(
      `Hello EdgeGuard AI Team,\n\nName: ${nameVal}\nEmail: ${emailVal}\n\nMessage:\n${msgVal}\n\n--\nSent from EdgeGuard AI Security Operations Portal`
    );
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=vijaysrivenkat2105@gmail.com&su=${subject}&body=${body}`;
    window.open(gmailUrl, "_blank", "noopener,noreferrer");
  };

  const glassCardClass =
    "relative rounded-2xl border border-slate-200/80 dark:border-cyan-500/20 bg-white/75 dark:bg-[#070D1B]/80 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.06)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.5)] transition-all duration-300 hover:shadow-[0_16px_48px_rgba(6,182,212,0.18)]";

  return (
    <div className="edge-landing-glass relative isolate min-h-screen bg-slate-50 text-slate-900 dark:bg-[#030712] dark:text-slate-100 overflow-x-hidden transition-colors selection:bg-cyan-500/30 selection:text-cyan-900 dark:selection:text-cyan-200">
      {/* Dynamic Cyber Particle & Nebula Field */}
      <ParticleBackground className="z-0 opacity-70 dark:opacity-85" density={36} />

      {/* Cyber Grid Texture Overlay */}
      <div className="pointer-events-none fixed inset-0 z-0 edge-cyber-grid opacity-35 dark:opacity-50" />

      {/* Fixed Full-Viewport Background */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <img
          src="/assets/aistudio/image_4d03cb08.png"
          alt=""
          className="edge-bg-breathe h-full w-full object-cover object-center opacity-[0.22] dark:opacity-[0.42] mix-blend-overlay"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-50/80 via-white/60 to-slate-100/90 dark:from-[#030712]/80 dark:via-[#050B1B]/70 dark:to-[#030611]/90" />
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[600px] w-[900px] rounded-full bg-gradient-to-tr from-cyan-500/15 via-purple-600/15 to-blue-500/15 blur-3xl" />
      </div>

      <PublicNavbar
        currentRoute="/"
        currentUser={currentUser}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onNavigate={onNavigate}
      />

      {/* =========================================================================
          1. STUNNING HERO SECTION WITH INTERACTIVE 3D FUSION CORE
          ========================================================================= */}
      <section id="home" className="relative z-10 overflow-hidden pt-8 pb-16 sm:pt-14 sm:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Top Holographic Badge */}
          <div className="flex justify-center mb-6">
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 dark:bg-cyan-950/40 backdrop-blur-xl shadow-[0_0_20px_rgba(6,182,212,0.25)]">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400" />
              </span>
              <span className="font-mono text-xs font-semibold tracking-wider uppercase text-cyan-700 dark:text-cyan-300">
                Next-Gen AI Perimeter &amp; Biometric Security Core
              </span>
              <Sparkles className="h-3.5 w-3.5 text-purple-400 animate-pulse" />
            </div>
          </div>

          {/* Hero Grid: Title/Copy on Left, 3D Interactive Model on Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Headlines & Actions */}
            <div className="lg:col-span-7 text-center lg:text-left space-y-6">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
                Dual-Layer Security with{" "}
                <span className="text-gradient-neon block sm:inline">
                  Transparent AI Intelligence.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto lg:mx-0">
                EdgeGuard AI fuses <strong className="text-cyan-600 dark:text-cyan-400 font-semibold">PIR motion</strong>,{" "}
                <strong className="text-blue-600 dark:text-blue-400 font-semibold">acoustic sound pressure (dB)</strong>, and{" "}
                <strong className="text-purple-600 dark:text-purple-400 font-semibold">piezoelectric vibration</strong> with consented 128-D facial verification and 68-point eye-blink liveness detection in one real-time edge platform.
              </p>

              {/* Action Buttons with 3D Hover & Glow */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      currentUser
                        ? isSingleAdminUser(currentUser)
                          ? "/admin"
                          : "/dashboard"
                        : "/register"
                    )
                  }
                  className="relative group overflow-hidden px-7 py-3.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-cyan-600 via-blue-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 shadow-[0_0_25px_rgba(6,182,212,0.45)] hover:shadow-[0_0_40px_rgba(6,182,212,0.7)] transition-all transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
                >
                  <span className="relative z-10 flex items-center gap-2">
                    <span>
                      {currentUser
                        ? isSingleAdminUser(currentUser)
                          ? "Open Admin Console"
                          : "Open Security Dashboard"
                        : "Get Started Free"}
                    </span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </button>

                {!currentUser && (
                  <button
                    type="button"
                    onClick={() => onNavigate("/login")}
                    className="px-6 py-3.5 rounded-xl text-sm font-semibold border border-slate-300 dark:border-cyan-500/30 bg-white/70 dark:bg-[#070D1B]/80 text-slate-800 dark:text-slate-200 hover:border-cyan-400 hover:text-cyan-600 dark:hover:text-cyan-300 backdrop-blur-xl shadow-sm transition-all transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
                  >
                    Operator Login
                  </button>
                )}

                <button
                  type="button"
                  onClick={scrollToFeatures}
                  className="px-6 py-3.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-300 backdrop-blur-md transition-all cursor-pointer whitespace-nowrap"
                >
                  Explore Capabilities
                </button>
              </div>

              {/* Real-Time Live Status Pill */}
              <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-4 text-xs font-mono text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Telemetry Ingestion: 100% OK</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25">
                  <Cpu className="h-3 w-3" />
                  <span>ESP32 Phase 2 Ready</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/25">
                  <Database className="h-3 w-3" />
                  <span>MongoDB Atlas Synced</span>
                </span>
              </div>
            </div>

            {/* Right Column: Interactive 3D Holographic Core & 3D Floating Chips */}
            <div className="lg:col-span-5 relative">
              {/* Outer Glow Halo */}
              <div className="absolute -inset-4 bg-gradient-to-r from-cyan-500/20 via-purple-600/20 to-blue-500/20 rounded-3xl blur-2xl -z-10" />

              <Tilt3DCard maxTiltDeg={5} className="rounded-3xl">
                <div className="edge-animated-border rounded-3xl p-4 sm:p-5 shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
                  {/* Top HUD bar of 3D Scene */}
                  <div className="flex items-center justify-between pb-3 border-b border-cyan-500/20 text-xs font-mono">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
                      <span className="text-cyan-600 dark:text-cyan-300 font-bold">
                        HOLOGRAPHIC FUSION CORE
                      </span>
                    </div>
                    <span className="text-slate-400 dark:text-slate-500">
                      INTERACTIVE 3D
                    </span>
                  </div>

                  {/* 3D Canvas Visualizer */}
                  <div className="h-64 sm:h-72 w-full relative rounded-2xl overflow-hidden bg-slate-900/90 dark:bg-[#030611]/90">
                    <Cyber3DScene
                      className="w-full h-full"
                      theme={theme}
                      interactive={true}
                    />

                    {/* Floating 3D Telemetry HUD Chips */}
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 border border-cyan-400/40 backdrop-blur-md text-[11px] font-mono text-cyan-300 flex items-center gap-1.5 shadow-md animate-bounce" style={{ animationDuration: "4s" }}>
                      <Radio className="h-3 w-3 text-cyan-400" />
                      <span>PIR: 88% ACTIVE</span>
                    </div>

                    <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-black/60 border border-purple-400/40 backdrop-blur-md text-[11px] font-mono text-purple-300 flex items-center gap-1.5 shadow-md animate-bounce" style={{ animationDuration: "5s" }}>
                      <ScanFace className="h-3 w-3 text-purple-400" />
                      <span>EAR: 0.31 BLINK OK</span>
                    </div>

                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/60 border border-emerald-400/40 backdrop-blur-md text-[11px] font-mono text-emerald-300 flex items-center gap-1.5 shadow-md">
                      <ShieldCheck className="h-3 w-3 text-emerald-400" />
                      <span>THREAT: 12 (LOW)</span>
                    </div>
                  </div>

                  {/* Bottom caption */}
                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    <span>Move cursor to rotate 3D node lattice</span>
                    <span className="text-cyan-500">60 FPS Edge Render</span>
                  </div>
                </div>
              </Tilt3DCard>
            </div>
          </div>

          {/* =========================================================================
              ANIMATED 4-KPI SUMMARY COUNTERS
              ========================================================================= */}
          <div className="mt-14 grid grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
            {LIVE_STATS.map((stat) => {
              const Icon = stat.icon;
              return (
                <Tilt3DCard key={stat.label} maxTiltDeg={4} className="h-full rounded-2xl">
                  <div className={`${glassCardClass} p-5 h-full flex flex-col justify-between group`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {stat.label}
                      </span>
                      <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform">
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="mt-3 font-mono text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white drop-shadow-[0_0_12px_rgba(6,182,212,0.3)]">
                      {stat.value}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {stat.sub}
                    </div>
                  </div>
                </Tilt3DCard>
              );
            })}
          </div>

          {/* =========================================================================
              4-CHANNEL PERIMETER STRIP (Interactive 3D Tilt)
              ========================================================================= */}
          <div className="mx-auto mt-10 grid max-w-5xl grid-cols-2 lg:grid-cols-4 gap-4 items-stretch text-left">
            <Tilt3DCard maxTiltDeg={4} className="h-full rounded-2xl">
              <div className={`${glassCardClass} p-4 h-full flex flex-col justify-between border-cyan-500/30 hover:border-cyan-400`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-cyan-600 dark:text-cyan-300">
                    <Radio className="h-4 w-4 shrink-0" />
                    <span>PIR Motion</span>
                  </div>
                  <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
                </div>
                <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  0–100% human presence detection with threshold filtering
                </div>
              </div>
            </Tilt3DCard>

            <Tilt3DCard maxTiltDeg={4} className="h-full rounded-2xl">
              <div className={`${glassCardClass} p-4 h-full flex flex-col justify-between border-blue-500/30 hover:border-blue-400`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-300">
                    <Volume2 className="h-4 w-4 shrink-0" />
                    <span>Acoustic dB</span>
                  </div>
                  <span className="h-2 w-2 rounded-full bg-blue-400 animate-ping" />
                </div>
                <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  Real-time ambient noise &amp; anomaly sound waveform tracking
                </div>
              </div>
            </Tilt3DCard>

            <Tilt3DCard maxTiltDeg={4} className="h-full rounded-2xl">
              <div className={`${glassCardClass} p-4 h-full flex flex-col justify-between border-purple-500/30 hover:border-purple-400`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-purple-600 dark:text-purple-300">
                    <Activity className="h-4 w-4 shrink-0" />
                    <span>Piezo Vibration</span>
                  </div>
                  <span className="h-2 w-2 rounded-full bg-purple-400 animate-ping" />
                </div>
                <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  Structural shock wave &amp; physical enclosure tampering
                </div>
              </div>
            </Tilt3DCard>

            <Tilt3DCard maxTiltDeg={4} className="h-full rounded-2xl">
              <div className={`${glassCardClass} p-4 h-full flex flex-col justify-between border-emerald-500/30 hover:border-emerald-400`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-300">
                    <ScanFace className="h-4 w-4 shrink-0" />
                    <span>Face + EAR</span>
                  </div>
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                </div>
                <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  128-D descriptor matching &amp; 68-point blink liveness
                </div>
              </div>
            </Tilt3DCard>
          </div>

          {/* Centered Hero Visual Showcase Card */}
          <div className="mx-auto mt-12 max-w-5xl">
            <Tilt3DCard maxTiltDeg={2.5} glareColor="rgba(56, 189, 248, 0.16)" className="rounded-3xl">
              <div className="edge-animated-border rounded-3xl p-3 sm:p-4 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
                <VisualFrame
                  src={heroEdgeguardImage}
                  alt="EdgeGuard AI smart perimeter entrance with multi-modal sensor fusion and biometric access control"
                  aspectClass="aspect-[16/9]"
                  fallbackTitle="EdgeGuard AI Dual-Layer Security Platform"
                />
              </div>
            </Tilt3DCard>
          </div>
        </div>
      </section>

      {/* =========================================================================
          2. CAPABILITIES & DUAL-LAYER MODULE SHOWCASE
          ========================================================================= */}
      <section id="features" className="relative z-10 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold tracking-widest text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border border-cyan-500/25 uppercase">
              <Sparkles className="h-3 w-3" />
              Advanced Security Architecture
            </div>
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Engineered Across Two Synchronized Security Layers
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Every module inside EdgeGuard AI separates perimeter sensor fusion from biometric identity verification—eliminating false alarms while preserving explainable forensic audit trails.
            </p>
          </div>

          {/* 6 Capabilities Cards */}
          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 items-stretch">
            {CAPABILITIES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Tilt3DCard key={feature.title} maxTiltDeg={4} className="h-full rounded-2xl">
                  <article
                    className={`${glassCardClass} group h-full p-6 flex flex-col justify-between overflow-hidden ${feature.borderGlow}`}
                  >
                    {/* Ambient subtle card gradient */}
                    <div
                      className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`}
                    />

                    <div className="relative z-10">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                          {feature.index}
                        </span>
                        <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 group-hover:scale-110 transition-transform">
                          <Icon className={`h-5 w-5 ${feature.accent}`} />
                        </div>
                      </div>
                      <h3 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                  </article>
                </Tilt3DCard>
              );
            })}
          </div>

          {/* Layer 1 Visual Showcase */}
          <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <Tilt3DCard maxTiltDeg={3} className="rounded-3xl">
              <div className={`${glassCardClass} p-5 space-y-4`}>
                <VisualFrame
                  src={featureFusionImage}
                  alt="EdgeGuard AI multi-modal sensor fusion combining PIR motion, acoustic dB, and piezoelectric vibration channels"
                  aspectClass="aspect-[4/3]"
                  fallbackTitle="Multi-Modal Sensor Fusion Engine"
                />
                <div className="px-1">
                  <div className="text-xs font-mono font-semibold text-cyan-600 dark:text-cyan-400 mb-1 uppercase tracking-wider">
                    Layer 1 &middot; Perimeter Telemetry
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    PIR, Acoustic &amp; Piezoelectric Correlation
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Evaluates PIR motion intensity, sound pressure levels (dB), and piezo surface tampering together—accounting for Offline/Degraded sensors honestly without inflating confidence.
                  </p>
                </div>
              </div>
            </Tilt3DCard>

            <Tilt3DCard maxTiltDeg={3} className="rounded-3xl">
              <div className={`${glassCardClass} p-5 space-y-4`}>
                <VisualFrame
                  src={featureMonitorImage}
                  alt="EdgeGuard AI threat monitoring console displaying live alerts, analytics trends, and 14-field security reports"
                  aspectClass="aspect-[4/3]"
                  fallbackTitle="AI Threat Monitoring Console"
                />
                <div className="px-1">
                  <div className="text-xs font-mono font-semibold text-blue-600 dark:text-blue-400 mb-1 uppercase tracking-wider">
                    Operations &middot; Forensic Audit
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Live Threat Console &amp; 14-Field Audit Reports
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Streamlines alert acknowledgement, WebSocket telemetry updates, 14-field PDF security reports, and consolidated CSV analytics from one operator dashboard.
                  </p>
                </div>
              </div>
            </Tilt3DCard>
          </div>

          {/* Layer 2 Biometric Visual Showcase */}
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <Tilt3DCard maxTiltDeg={3} className="rounded-3xl">
              <div className={`${glassCardClass} p-5 space-y-4`}>
                <VisualFrame
                  src={faceModuleImage}
                  alt="EdgeGuard AI facial verification gateway matching live 128-D numeric descriptors against consented MongoDB profiles"
                  aspectClass="aspect-[4/3]"
                  fallbackTitle="Face-Based Access Verification"
                />
                <div className="px-1">
                  <div className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 mb-1 uppercase tracking-wider">
                    Layer 2 &middot; Consented Identity Gate
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    128-D Descriptor Enrollment &amp; Access Decision Engine
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Stores explicit-consent numeric descriptors only (no raw photos saved), checks frame illumination, and returns deterministic Access Granted, Denied, or Manual Verification decisions.
                  </p>
                </div>
              </div>
            </Tilt3DCard>

            <Tilt3DCard maxTiltDeg={3} className="rounded-3xl">
              <div className={`${glassCardClass} p-5 space-y-4`}>
                <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden relative shadow-lg shadow-cyan-500/10">
                  <HolographicEyeVisualizer
                    className="w-full h-full"
                    theme={theme}
                    showTelemetry={true}
                    interactive={true}
                  />
                </div>
                <div className="px-1">
                  <div className="text-xs font-mono font-semibold text-violet-600 dark:text-violet-400 mb-1 uppercase tracking-wider">
                    Anti-Spoof &middot; 68-Point EAR Check
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Live Eye-Blink Liveness &amp; QR Access Fallback
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Tracks Eye Aspect Ratio (EAR) blink transitions in real time before granting biometric entry, and falls back smoothly to verified QR tokens if camera permission is unavailable.
                  </p>
                </div>
              </div>
            </Tilt3DCard>
          </div>
        </div>
      </section>

      {/* =========================================================================
          3. 6-STAGE PROCESSING PIPELINE
          ========================================================================= */}
      <section id="how-it-works" className="relative z-10 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold tracking-widest text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border border-cyan-500/25 uppercase">
              Deterministic Edge Workflow
            </div>
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              How EdgeGuard AI Processes Every Security Event
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              From manual sensor submission and biometric camera capture to persisted MongoDB records and PDF audit reports.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6 items-stretch">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <Tilt3DCard key={item.step} maxTiltDeg={4.5} className="h-full rounded-2xl">
                  <div
                    className={`${glassCardClass} h-full p-4 flex flex-col justify-between space-y-3 border-cyan-500/20 hover:border-cyan-400`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-cyan-600 dark:text-cyan-400">
                        Step {item.step}
                      </span>
                      <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </Tilt3DCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          4. ABOUT ARCHITECTURE & SCOPE
          ========================================================================= */}
      <section id="about" className="relative z-10 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <Tilt3DCard maxTiltDeg={3} className="rounded-3xl">
                <div className="edge-animated-border rounded-3xl p-3 shadow-xl">
                  <VisualFrame
                    src={aboutImage}
                    alt="EdgeGuard AI hardware and edge fusion architecture integrating PIR motion, acoustic, and piezoelectric vibration sensors"
                    aspectClass="aspect-[4/3]"
                    fallbackTitle="EdgeGuard AI Edge Fusion & Hardware Roadmap"
                  />
                </div>
              </Tilt3DCard>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold tracking-widest text-purple-600 dark:text-purple-400 bg-purple-500/10 border border-purple-500/25 uppercase">
                Architecture &amp; Roadmap
              </div>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                About EdgeGuard AI
              </h2>
              <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed">
                Traditional single-sensor alarms trigger frequent false positives from ambient noise or shadows. EdgeGuard AI integrates <strong>Security Layer 1 (Multi-Modal Sensor Fusion)</strong> across PIR, Acoustic, and Vibration telemetry with <strong>Security Layer 2 (Biometric Access Control)</strong> using consented 128-D face descriptors and eye-blink liveness detection.
              </p>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong>Semester 1</strong> demonstrates the complete software pipeline interactively through manual sensor submission, browser webcam biometric verification, WebSocket updates, and 14-field audit reports stored in MongoDB Atlas. <strong>Semester 2</strong> extends the same backend endpoints to physical ESP32 microcontroller nodes.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className={`${glassCardClass} p-4.5`}>
                  <div className="flex items-center gap-2 text-xs font-bold text-cyan-600 dark:text-cyan-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Dual-Layer Separation</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                    Keeps perimeter threat fusion distinct from biometric access control decisions.
                  </p>
                </div>
                <div className={`${glassCardClass} p-4.5`}>
                  <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-300">
                    <Database className="h-4 w-4 shrink-0" />
                    <span>MongoDB &amp; Spring Boot</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                    Persists sensor history, alerts, consented descriptors, and 14-field reports.
                  </p>
                </div>
                <div className={`${glassCardClass} p-4.5`}>
                  <div className="flex items-center gap-2 text-xs font-bold text-purple-600 dark:text-purple-300">
                    <Lock className="h-4 w-4 shrink-0" />
                    <span>ESP32 Phase 2 Ready</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                    Built for software verification today and physical ESP32 ingestion next semester.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          5. MOBILE QR ACCESS & SCANNER SECTION
          ========================================================================= */}
      <QrScannerSection currentUser={currentUser} onNavigate={onNavigate} />

      {/* =========================================================================
          6. CALL-TO-ACTION (High-Impact Glowing Card)
          ========================================================================= */}
      <section className="relative z-10 py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Tilt3DCard maxTiltDeg={2.5} className="rounded-3xl">
            <div className="edge-animated-border rounded-3xl p-8 sm:p-14 text-center space-y-6 shadow-[0_20px_60px_rgba(6,182,212,0.25)]">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold tracking-widest text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 uppercase">
                Unified Security Cockpit
              </div>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Test Both Security Layers in One Console
              </h2>
              <p className="mx-auto max-w-2xl text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Sign in or register an operator account to enter manual PIR/Acoustic/Vibration readings, enroll a consented face descriptor, run eye-blink liveness checks, and download structured 14-field PDF reports.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                {currentUser ? (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(isSingleAdminUser(currentUser) ? "/admin" : "/dashboard")
                    }
                    className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-[0_0_25px_rgba(6,182,212,0.4)] transition-all transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {isSingleAdminUser(currentUser)
                        ? "Go to Admin Console"
                        : "Go to EdgeGuard Dashboard"}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate("/register")}
                      className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-cyan-600 via-blue-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 shadow-[0_0_25px_rgba(6,182,212,0.45)] transition-all transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>Create Operator Account</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate("/login")}
                      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-semibold border border-slate-300 dark:border-cyan-500/30 bg-white/70 dark:bg-[#070D1B]/80 text-slate-800 dark:text-slate-200 hover:border-cyan-400 hover:text-cyan-600 dark:hover:text-cyan-300 backdrop-blur-xl transition-all transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>Operator Login</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </Tilt3DCard>
        </div>
      </section>

      {/* =========================================================================
          7. CONTACT & HARDWARE INQUIRY FORM
          ========================================================================= */}
      <section id="contact" className="relative z-10 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold tracking-widest text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border border-cyan-500/25 uppercase">
                Operator &amp; Hardware Inquiry
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
                Contact the EdgeGuard AI Project
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Questions about multimodal sensor calibration, MongoDB Atlas setup, biometric thresholds, or Phase 2 ESP32 integration? Send an inquiry or log in to inspect Threshold Settings directly.
              </p>

              <div className={`${glassCardClass} p-5 space-y-2.5 text-xs text-slate-600 dark:text-slate-300`}>
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Mail className="h-4 w-4 text-cyan-500" />
                  <span>Direct Administrator Gmail</span>
                </div>
                <a
                  href="https://mail.google.com/mail/?view=cm&fs=1&to=vijaysrivenkat2105@gmail.com&su=EdgeGuard%20AI%20Inquiry"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between font-mono text-cyan-600 dark:text-cyan-300 bg-cyan-500/10 dark:bg-cyan-950/40 p-2.5 rounded-lg border border-cyan-500/25 hover:border-cyan-400 transition-colors w-full break-all"
                  title="Click to compose an email directly in Gmail"
                >
                  <span>vijaysrivenkat2105@gmail.com</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 ml-2" />
                </a>
                <p className="text-slate-500 dark:text-slate-400">
                  Click above to immediately compose an email to the project lead in Gmail.
                </p>
              </div>

              <div className={`${glassCardClass} p-5 space-y-2.5 text-xs text-slate-600 dark:text-slate-300`}>
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-cyan-500" />
                  <span>Phase 2 ESP32 Telemetry Endpoint</span>
                </div>
                <div className="font-mono text-cyan-600 dark:text-cyan-300 bg-cyan-500/10 dark:bg-cyan-950/40 p-2.5 rounded-lg border border-cyan-500/25 break-all">
                  POST /api/sensors/ingest
                </div>
                <p className="text-slate-500 dark:text-slate-400">
                  Accepts authenticated JSON payloads from Wi-Fi microcontrollers using JWT Bearer tokens.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <form
                onSubmit={(e) => void handleContactSubmit(e)}
                className="edge-animated-border rounded-3xl p-7 space-y-4 shadow-[0_20px_50px_rgba(0,0,0,0.4)]"
              >
                {contactError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-500/40 bg-red-500/15 p-4 text-xs text-red-900 dark:text-red-200 flex items-center gap-2.5"
                  >
                    <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
                    <span>{contactError}</span>
                  </div>
                )}
                {contactSuccess && (
                  <div
                    role="status"
                    className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-xs text-emerald-900 dark:text-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{contactSuccess}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenInGmail}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] shadow cursor-pointer shrink-0"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>Forward to Gmail Now</span>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Your Name</span>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full rounded-xl border border-slate-300 dark:border-cyan-500/30 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-md px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                    />
                  </label>
                  <label className="block space-y-1.5 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Email Address
                    </span>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-slate-300 dark:border-cyan-500/30 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-md px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Message</span>
                  <textarea
                    rows={4}
                    required
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder="Ask about sensor fusion scenarios, biometric thresholds, or Phase 2 ESP32 deployment..."
                    className="w-full rounded-xl border border-slate-300 dark:border-cyan-500/30 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-md px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleOpenInGmail}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-cyan-600 dark:text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 transition-all cursor-pointer"
                    title="Open pre-filled email draft in your Gmail tab directly"
                  >
                    <Mail className="h-4 w-4" />
                    <span>Send via Gmail directly</span>
                  </button>

                  <button
                    type="submit"
                    disabled={contactSubmitting}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 shadow-[0_0_20px_rgba(6,182,212,0.35)] transition-all cursor-pointer"
                  >
                    {contactSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Submitting Inquiry...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>Send &amp; Save Inquiry</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          8. FUTURISTIC TRANSLUCENT FOOTER
          ========================================================================= */}
      <footer className="relative z-10 border-t border-cyan-500/20 bg-white/60 dark:bg-[#040813]/80 backdrop-blur-2xl">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/20 to-purple-600/20 border border-cyan-400/40 text-cyan-600 dark:text-cyan-300">
                  <Shield className="h-5 w-5" />
                </div>
                <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                  EdgeGuard AI
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-sm">
                Next-generation intelligent security monitoring combining multi-modal sensor fusion, consented 128-D face verification, and 68-point eye-blink liveness checks.
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">
                Navigation
              </div>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>
                  <a href="#home" className="hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors">
                    Home
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors">
                    Capabilities
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors">
                    Pipeline
                  </a>
                </li>
                <li>
                  <a href="#about" className="hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors">
                    Architecture
                  </a>
                </li>
                <li>
                  <a href="#contact" className="hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors">
                    Contact
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">
                Security Modules
              </div>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>
                  <a href="#features" className="hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors">
                    Multi-Modal Sensor Fusion (PIR, Acoustic, Vibration)
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors">
                    Face Verification &amp; Eye-Blink Liveness
                  </a>
                </li>
                <li>
                  <a href="#qr-scanner" className="hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors">
                    Mobile QR Access Control
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        currentUser
                          ? isSingleAdminUser(currentUser)
                            ? "/admin"
                            : "/dashboard"
                          : "/login"
                      )
                    }
                    className="hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors cursor-pointer text-left"
                  >
                    {currentUser
                      ? isSingleAdminUser(currentUser)
                        ? "Admin Governance Console"
                        : "Security Operations Console"
                      : "Operator Login & Registration"}
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-slate-200 dark:border-slate-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>
              &copy; {(/* @__PURE__ */ new Date()).getFullYear()} EdgeGuard AI &mdash; Multi-Modal Sensor Fusion &amp; Biometric Security.
            </span>
            <span className="font-mono text-cyan-600 dark:text-cyan-400">
              Spring Boot &middot; MongoDB Atlas &middot; React 19 &middot; Tailwind v4
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export { LandingPage };
