import {
  AlertCircle,
  CheckCircle2,
  ClipboardEdit,
  Cpu,
  Eraser,
  FileText,
  RefreshCw,
  Send,
  ShieldAlert
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import acousticImg from "../assets/images/sensor_acoustic_sound_1794824960380.jpg";
import vibImg from "../assets/images/sensor_piezo_vibration_1794824961550.jpg";
import pirImg from "../assets/images/sensor_pir_motion_1794824960358.jpg";
import { EmptyState } from "../components/EmptyState";
import { HardwareSensorPanel } from "../components/HardwareSensorPanel";
import { SeverityIndicator, scoreColorClass } from "../components/SeverityBadge";
import {
  DEFAULT_LOCATION_BY_ZONE,
  DEFAULT_PHYSICAL_LOCATION,
  DEFAULT_SECURITY_ZONE,
  PHYSICAL_LOCATIONS,
  SECURITY_ZONES
} from "../constants/zones";
import { ApiError, edgeApi } from "../services/api";
import { exportSingleEventPdf } from "../utils/pdfReports";
const DEFAULT_THRESHOLDS = {
  pirWarningMin: 30,
  pirCriticalMin: 70,
  acousticWarningMin: 55,
  acousticCriticalMin: 80,
  vibrationWarningMin: 30,
  vibrationCriticalMin: 70
};
function createSubmissionId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `manual-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
function toLocalDateTimeInput(date = /* @__PURE__ */ new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}
function SimulatorPage({
  latestEvent,
  thresholds,
  wsConnected = false,
  onEventGenerated
}) {
  const activeThresholds = thresholds ?? DEFAULT_THRESHOLDS;
  const [inputMode, setInputMode] = useState("manual");
  const [deviceId, setDeviceId] = useState("EDGE-NODE-01");
  const [zone, setZone] = useState(DEFAULT_SECURITY_ZONE);
  const [location, setLocation] = useState(DEFAULT_PHYSICAL_LOCATION);
  const [eventTimestamp, setEventTimestamp] = useState(() => toLocalDateTimeInput());
  const [pirInput, setPirInput] = useState("");
  const [pirMotionDetected, setPirMotionDetected] = useState(false);
  const [pirStatus, setPirStatus] = useState("online");
  const [acousticInput, setAcousticInput] = useState("");
  const [acousticUnusualSound, setAcousticUnusualSound] = useState(false);
  const [acousticCategory, setAcousticCategory] = useState("Ambient");
  const [acStatus, setAcStatus] = useState("online");
  const [vibrationInput, setVibrationInput] = useState("");
  const [vibrationTamperingDetected, setVibrationTamperingDetected] = useState(false);
  const [vibStatus, setVibStatus] = useState("online");
  const [notes, setNotes] = useState("");
  const [submissionId, setSubmissionId] = useState(() => createSubmissionId());
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [successNotice, setSuccessNotice] = useState(null);
  const [duplicateNotice, setDuplicateNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lastSubmittedEvent, setLastSubmittedEvent] = useState(
    latestEvent
  );
  const [lastRunAlert, setLastRunAlert] = useState(null);
  const formTopRef = useRef(null);
  const resultPanelRef = useRef(null);
  const displayEvent = lastSubmittedEvent ?? latestEvent;
  useEffect(() => {
    if (!latestEvent) return;
    setLastSubmittedEvent((prev) => {
      if (!prev) return latestEvent;
      if (latestEvent.id === prev.id) return prev;
      const prevTs = Date.parse(prev.timestamp || "") || 0;
      const nextTs = Date.parse(latestEvent.timestamp || "") || 0;
      return nextTs >= prevTs ? latestEvent : prev;
    });
  }, [latestEvent]);
  const handleHardwareAnalysisComplete = useCallback((res) => {
    if (res?.event) {
      setLastSubmittedEvent(res.event);
    }
    setLastRunAlert(res?.alert ?? null);
    setDuplicateNotice(null);
    onEventGenerated();
    setTimeout(() => {
      resultPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
  }, [onEventGenerated]);
  const markFormDirty = () => {
    setSubmissionId(createSubmissionId());
    setDuplicateNotice(null);
    setSuccessNotice(null);
    setError(null);
  };
  const validateNumericField = (raw, label, min, max, unit, status) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (status === "offline") {
        return { valid: true, value: 0 };
      }
      return { valid: false, error: `${label} is required.` };
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      return { valid: false, error: `${label} must be a valid number.` };
    }
    if (parsed < 0) {
      return { valid: false, error: `${label} cannot be negative.` };
    }
    if (parsed < min || parsed > max) {
      return {
        valid: false,
        error: `${label} must be between ${min} and ${max} ${unit}.`
      };
    }
    return { valid: true, value: parsed };
  };
  const handleSubmit = async (forceNewSubmissionId = false) => {
    const nextErrors = {};
    if (!deviceId.trim()) {
      nextErrors.deviceId = "Device / Node ID is required.";
    }
    const pirCheck = validateNumericField(pirInput, "PIR Motion Intensity", 0, 100, "%", pirStatus);
    if (!pirCheck.valid && pirCheck.error) nextErrors.pirIntensity = pirCheck.error;
    const acCheck = validateNumericField(acousticInput, "Acoustic Sound Level", 0, 140, "dB", acStatus);
    if (!acCheck.valid && acCheck.error) nextErrors.acousticDb = acCheck.error;
    const vibCheck = validateNumericField(
      vibrationInput,
      "Piezo Vibration Intensity",
      0,
      100,
      "%",
      vibStatus
    );
    if (!vibCheck.valid && vibCheck.error) nextErrors.vibrationIntensity = vibCheck.error;
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setSuccessNotice(null);
      setError(
        `Please enter all required sensor values (${Object.values(nextErrors).join(" ")})`
      );
      formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }
    setFieldErrors({});
    setError(null);
    setSuccessNotice(null);
    setDuplicateNotice(null);
    setBusy(true);
    const activeSubmissionId = forceNewSubmissionId ? createSubmissionId() : submissionId;
    if (forceNewSubmissionId) {
      setSubmissionId(activeSubmissionId);
    }
    try {
      let isoTimestamp;
      if (eventTimestamp) {
        const parsedDate = new Date(eventTimestamp);
        if (!Number.isNaN(parsedDate.getTime())) {
          isoTimestamp = parsedDate.toISOString();
        }
      }
      const res = await edgeApi.submitSensorReading({
        submissionId: activeSubmissionId,
        deviceId: deviceId.trim(),
        zone: zone.trim() || "Perimeter Entry Zone A",
        location: location.trim() || void 0,
        eventTimestamp: isoTimestamp,
        notes: notes.trim() || void 0,
        pirIntensity: pirCheck.value,
        pirMotionDetected,
        pirStatus,
        acousticDb: acCheck.value,
        acousticUnusualSound,
        acousticCategory,
        acousticStatus: acStatus,
        vibrationIntensity: vibCheck.value,
        vibrationTamperingDetected,
        vibrationStatus: vibStatus,
        source: "MANUAL"
      });
      setLastSubmittedEvent(res.event);
      setLastRunAlert(res.alert);
      if (res.duplicate) {
        setDuplicateNotice(
          res.message || 'Duplicate submission prevented: these exact values were already saved. Edit a value or click "Re-submit Explicitly" to log another identical reading.'
        );
      } else {
        setSuccessNotice(
          `Analyzed & saved (${res.event.eventCode}) — Overall Status: ${res.event.analysis.overallStatus ?? "Normal"}, Threat Score: ${res.event.analysis.threatScore}/100.`
        );
        onEventGenerated();
        setTimeout(() => {
          resultPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 80);
      }
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setError(err instanceof Error ? err.message : "Failed to submit manual sensor reading.");
    } finally {
      setBusy(false);
    }
  };
  const handleClear = () => {
    setPirInput("");
    setPirMotionDetected(false);
    setAcousticInput("");
    setAcousticUnusualSound(false);
    setAcousticCategory("Ambient");
    setVibrationInput("");
    setVibrationTamperingDetected(false);
    setPirStatus("online");
    setAcStatus("online");
    setVibStatus("online");
    setNotes("");
    setEventTimestamp(toLocalDateTimeInput());
    setFieldErrors({});
    setError(null);
    setSuccessNotice(null);
    setDuplicateNotice(null);
    setSubmissionId(createSubmissionId());
  };
  return <div className="space-y-6">
      {
    /* Header Banner */
  }
      <section className="relative rounded-2xl bg-gradient-to-r from-slate-900/90 via-[#0D1322]/95 to-slate-900/90 border border-cyan-500/25 p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg shadow-cyan-950/20 backdrop-blur-xl">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {inputMode === "hardware" ? (
              <Cpu className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
            ) : (
              <ClipboardEdit className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
            )}
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {inputMode === "hardware"
                ? "Hardware Sensor Input & Multi-Modal Analyzer"
                : "Manual Sensor Input & Multi-Modal Analyzer"}
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {inputMode === "hardware"
              ? "Connect physical ESP32, Arduino, or Raspberry Pi hardware via USB Serial or Wi-Fi HTTP. Live readings are analyzed by the fusion engine and persisted to MongoDB Atlas."
              : "Enter PIR Motion (%), Acoustic Sound (dB), and Piezo Vibration (%) readings. Values are analyzed by the fusion engine and persisted to MongoDB Atlas."}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Sensor input mode"
          className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-1 text-xs shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={inputMode === "manual"}
            onClick={() => {
              setInputMode("manual");
              setError(null);
              setSuccessNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              inputMode === "manual"
                ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <ClipboardEdit className="h-3.5 w-3.5" />
            <span>Manual Input</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inputMode === "hardware"}
            onClick={() => {
              setInputMode("hardware");
              setError(null);
              setSuccessNotice(null);
              setDuplicateNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              inputMode === "hardware"
                ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>Hardware Input</span>
          </button>
        </div>
      </section>

      <div ref={formTopRef} />

      {error && <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-500/35 px-4 py-3 text-xs text-red-900 dark:text-red-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>}

      {successNotice && <div role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-500/35 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <span>{successNotice}</span>
        </div>}

      {duplicateNotice && <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-500/35 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3">
          <span>{duplicateNotice}</span>
          <button
    type="button"
    disabled={busy}
    onClick={() => void handleSubmit(true)}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400 cursor-pointer whitespace-nowrap"
  >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Re-submit Explicitly</span>
          </button>
        </div>}

      {
    /* Split Layout */
  }
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {inputMode === "hardware" ? (
          <HardwareSensorPanel
            deviceId={deviceId}
            zone={zone}
            location={location}
            thresholds={activeThresholds}
            wsConnected={wsConnected}
            onChangeDeviceId={setDeviceId}
            onChangeZone={(nextZone) => {
              setZone(nextZone);
              if (DEFAULT_LOCATION_BY_ZONE[nextZone]) {
                setLocation(DEFAULT_LOCATION_BY_ZONE[nextZone]);
              }
            }}
            onChangeLocation={setLocation}
            onAnalysisComplete={handleHardwareAnalysisComplete}
            onError={setError}
            onSuccess={setSuccessNotice}
          />
        ) : (
        <form
    onSubmit={(e) => {
      e.preventDefault();
      void handleSubmit(false);
    }}
    noValidate
    className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 p-5 space-y-5 shadow-xs dark:shadow-none"
  >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800/80">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Enter Multi-Modal Sensor Readings
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                All numeric readings are validated against range limits (negative values rejected).
              </p>
            </div>
            <button
    type="button"
    onClick={handleClear}
    disabled={busy}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#090E1A] text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:border-cyan-500 cursor-pointer"
  >
              <Eraser className="h-3.5 w-3.5" />
              <span>Clear Form</span>
            </button>
          </div>

          {
    /* Context Fields: Device, Zone, Location, Timestamp */
  }
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Device / Node ID *</span>
              <input
    type="text"
    value={deviceId}
    onChange={(e) => {
      setDeviceId(e.target.value);
      markFormDirty();
    }}
    placeholder="e.g. EDGE-NODE-01"
    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
  />
              {fieldErrors.deviceId && <p className="text-[11px] text-red-600 dark:text-red-400">{fieldErrors.deviceId}</p>}
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Security Zone</span>
              <select
    value={zone}
    onChange={(e) => {
      const nextZone = e.target.value;
      setZone(nextZone);
      if (DEFAULT_LOCATION_BY_ZONE[nextZone]) {
        setLocation(DEFAULT_LOCATION_BY_ZONE[nextZone]);
      }
      markFormDirty();
    }}
    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
  >
                {SECURITY_ZONES.map((z) => <option key={z} value={z}>
                    {z}
                  </option>)}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Location</span>
              <select
    value={location}
    onChange={(e) => {
      setLocation(e.target.value);
      markFormDirty();
    }}
    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
  >
                {PHYSICAL_LOCATIONS.map((loc) => <option key={loc} value={loc}>
                    {loc}
                  </option>)}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Event Timestamp</span>
              <input
    type="datetime-local"
    value={eventTimestamp}
    onChange={(e) => {
      setEventTimestamp(e.target.value);
      markFormDirty();
    }}
    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
  />
            </label>
          </div>

          {
    /* 3 Modality Cards with Domain Artwork */
  }
          <div className="space-y-4">
            {
    /* PIR Motion */
  }
            <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/80 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <img
    src={pirImg}
    alt="PIR Motion Sensor"
    className="h-14 w-20 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
  />
                <div className="flex-1 min-w-0 flex flex-wrap items-start justify-between gap-2 text-xs">
                  <div>
                    <label htmlFor="pir-input" className="font-semibold text-cyan-700 dark:text-cyan-300">
                      1. PIR Motion Sensor Intensity (%) *
                    </label>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      0–100% · Normal &lt;{activeThresholds.pirWarningMin}% · Warn {activeThresholds.pirWarningMin}–{activeThresholds.pirCriticalMin - 1}% · Crit ≥{activeThresholds.pirCriticalMin}%
                    </div>
                  </div>
                  <select
    aria-label="PIR Sensor Availability"
    value={pirStatus}
    onChange={(e) => {
      setPirStatus(e.target.value);
      markFormDirty();
    }}
    className="bg-white dark:bg-[#0D1322] border border-slate-300 dark:border-slate-700 rounded-md px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
  >
                    <option value="online">Online</option>
                    <option value="degraded">Degraded</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div className="sm:col-span-7 relative">
                  <input
    id="pir-input"
    type="number"
    step="any"
    inputMode="decimal"
    value={pirInput}
    onChange={(e) => {
      const v = e.target.value;
      setPirInput(v);
      const num = Number(v);
      if (Number.isFinite(num) && num >= activeThresholds.pirWarningMin) {
        setPirMotionDetected(true);
      }
      markFormDirty();
    }}
    placeholder="Enter PIR intensity (0 - 100)"
    className="w-full px-3 py-2 pr-10 rounded-lg bg-white dark:bg-[#0D1322] border border-slate-300 dark:border-slate-700 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                    %
                  </span>
                </div>

                <label className="sm:col-span-5 flex items-center justify-between px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] text-xs cursor-pointer">
                  <span className="text-slate-700 dark:text-slate-300">Motion Detected</span>
                  <select
    aria-label="PIR Motion Detected"
    value={pirMotionDetected ? "yes" : "no"}
    onChange={(e) => {
      setPirMotionDetected(e.target.value === "yes");
      markFormDirty();
    }}
    className="font-mono font-semibold bg-transparent text-cyan-700 dark:text-cyan-300 focus:outline-none"
  >
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </select>
                </label>
              </div>
              {fieldErrors.pirIntensity && <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.pirIntensity}</p>}
            </div>

            {
    /* Acoustic */
  }
            <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/80 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <img
    src={acousticImg}
    alt="Acoustic Sound Sensor"
    className="h-14 w-20 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
  />
                <div className="flex-1 min-w-0 flex flex-wrap items-start justify-between gap-2 text-xs">
                  <div>
                    <label htmlFor="acoustic-input" className="font-semibold text-blue-700 dark:text-blue-300">
                      2. Acoustic Sound Sensor (dB) *
                    </label>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      0–140 dB · Normal &lt;{activeThresholds.acousticWarningMin} dB · Warn {activeThresholds.acousticWarningMin}–{activeThresholds.acousticCriticalMin - 1} dB · Crit ≥{activeThresholds.acousticCriticalMin} dB
                    </div>
                  </div>
                  <select
    aria-label="Acoustic Sensor Availability"
    value={acStatus}
    onChange={(e) => {
      setAcStatus(e.target.value);
      markFormDirty();
    }}
    className="bg-white dark:bg-[#0D1322] border border-slate-300 dark:border-slate-700 rounded-md px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
  >
                    <option value="online">Online</option>
                    <option value="degraded">Degraded</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div className="sm:col-span-5 relative">
                  <input
    id="acoustic-input"
    type="number"
    step="any"
    inputMode="decimal"
    value={acousticInput}
    onChange={(e) => {
      const v = e.target.value;
      setAcousticInput(v);
      const num = Number(v);
      if (Number.isFinite(num) && num >= activeThresholds.acousticWarningMin) {
        setAcousticUnusualSound(true);
        setAcousticCategory(
          num >= activeThresholds.acousticCriticalMin ? "Impulsive" : "Elevated"
        );
      }
      markFormDirty();
    }}
    placeholder="0 - 140 dB"
    className="w-full px-3 py-2 pr-10 rounded-lg bg-white dark:bg-[#0D1322] border border-slate-300 dark:border-slate-700 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                    dB
                  </span>
                </div>

                <label className="sm:col-span-3 flex items-center justify-between px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] text-xs cursor-pointer">
                  <span className="text-slate-700 dark:text-slate-300">Unusual</span>
                  <select
    aria-label="Unusual Sound Detected"
    value={acousticUnusualSound ? "yes" : "no"}
    onChange={(e) => {
      setAcousticUnusualSound(e.target.value === "yes");
      markFormDirty();
    }}
    className="font-mono font-semibold bg-transparent text-blue-700 dark:text-blue-300 focus:outline-none"
  >
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </select>
                </label>

                <select
    aria-label="Sound Category"
    value={acousticCategory}
    onChange={(e) => {
      setAcousticCategory(
        e.target.value
      );
      markFormDirty();
    }}
    className="sm:col-span-4 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] text-xs text-slate-800 dark:text-slate-200"
  >
                  <option value="Ambient">Cat: Ambient</option>
                  <option value="Elevated">Cat: Elevated</option>
                  <option value="Impulsive">Cat: Impulsive</option>
                  <option value="Sustained Anomaly">Cat: Sustained Anomaly</option>
                </select>
              </div>
              {fieldErrors.acousticDb && <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.acousticDb}</p>}
            </div>

            {
    /* Piezo Vibration */
  }
            <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/80 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <img
    src={vibImg}
    alt="Piezo Vibration Sensor"
    className="h-14 w-20 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
  />
                <div className="flex-1 min-w-0 flex flex-wrap items-start justify-between gap-2 text-xs">
                  <div>
                    <label htmlFor="vibration-input" className="font-semibold text-violet-700 dark:text-violet-300">
                      3. Piezo Vibration Sensor (%) *
                    </label>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      0–100% · Normal &lt;{activeThresholds.vibrationWarningMin}% · Warn {activeThresholds.vibrationWarningMin}–{activeThresholds.vibrationCriticalMin - 1}% · Crit ≥{activeThresholds.vibrationCriticalMin}%
                    </div>
                  </div>
                  <select
    aria-label="Vibration Sensor Availability"
    value={vibStatus}
    onChange={(e) => {
      setVibStatus(e.target.value);
      markFormDirty();
    }}
    className="bg-white dark:bg-[#0D1322] border border-slate-300 dark:border-slate-700 rounded-md px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
  >
                    <option value="online">Online</option>
                    <option value="degraded">Degraded</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div className="sm:col-span-7 relative">
                  <input
    id="vibration-input"
    type="number"
    step="any"
    inputMode="decimal"
    value={vibrationInput}
    onChange={(e) => {
      const v = e.target.value;
      setVibrationInput(v);
      const num = Number(v);
      if (Number.isFinite(num) && num >= activeThresholds.vibrationWarningMin) {
        setVibrationTamperingDetected(true);
      }
      markFormDirty();
    }}
    placeholder="Enter vibration intensity (0 - 100)"
    className="w-full px-3 py-2 pr-10 rounded-lg bg-white dark:bg-[#0D1322] border border-slate-300 dark:border-slate-700 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                    %
                  </span>
                </div>

                <label className="sm:col-span-5 flex items-center justify-between px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] text-xs cursor-pointer">
                  <span className="text-slate-700 dark:text-slate-300">Tampering</span>
                  <select
    aria-label="Possible Tampering Detected"
    value={vibrationTamperingDetected ? "yes" : "no"}
    onChange={(e) => {
      setVibrationTamperingDetected(e.target.value === "yes");
      markFormDirty();
    }}
    className="font-mono font-semibold bg-transparent text-violet-700 dark:text-violet-300 focus:outline-none"
  >
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </select>
                </label>
              </div>
              {fieldErrors.vibrationIntensity && <p className="text-xs text-red-600 dark:text-red-400">
                  {fieldErrors.vibrationIntensity}
                </p>}
            </div>
          </div>

          {
    /* Optional Remarks */
  }
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Optional Operator Remarks
            </span>
            <input
    type="text"
    value={notes}
    onChange={(e) => {
      setNotes(e.target.value);
      markFormDirty();
    }}
    placeholder="e.g. Manual threshold verification test on main perimeter door"
    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
  />
          </label>

          {error && <div role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-500/35 px-3.5 py-2.5 text-xs text-red-900 dark:text-red-200 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>}

          {successNotice && <div role="status" className="rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-500/35 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{successNotice}</span>
            </div>}

          {duplicateNotice && <div className="rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-500/35 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
              <span>{duplicateNotice}</span>
              <button
    type="button"
    disabled={busy}
    onClick={() => void handleSubmit(true)}
    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400 cursor-pointer whitespace-nowrap"
  >
                <RefreshCw className="h-3 w-3" />
                <span>Re-submit Explicitly</span>
              </button>
            </div>}

          <button
    type="submit"
    disabled={busy}
    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-cyan-600 text-white hover:bg-cyan-700 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 disabled:opacity-50 transition-colors cursor-pointer"
  >
            <Send className="h-4 w-4" />
            <span>{busy ? "Submitting & Analyzing..." : "Submit & Analyze Sensor Reading"}</span>
          </button>
        </form>
        )}

        {
    /* Immediate Backend Analysis Result */
  }
        <div
    ref={resultPanelRef}
    className="lg:col-span-6 rounded-2xl edge-animated-border-subtle p-5 flex flex-col justify-between space-y-4"
  >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Backend Sensor Analysis Result
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Deterministic threshold evaluation &amp; multimodal fusion output returned from the API
              </p>
            </div>
            {displayEvent && <div className="flex flex-wrap items-center gap-2">
                <SeverityIndicator
    classification={displayEvent.analysis.overallStatus ?? "Normal"}
  />
                <SeverityIndicator classification={displayEvent.analysis.classification} />
                <button
    type="button"
    onClick={() => exportSingleEventPdf(displayEvent)}
    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/35 hover:bg-cyan-50 cursor-pointer whitespace-nowrap"
  >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Download Event PDF</span>
                </button>
              </div>}
          </div>

          {displayEvent ? <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/80 rounded-lg px-3 py-2">
                <span className="text-cyan-700 dark:text-cyan-300 font-semibold">
                  {displayEvent.eventCode}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {displayEvent.source === "MANUAL" ? "Manual Input" : "Hardware Input"}
                </span>
                <span aria-hidden="true">·</span>
                <span>{displayEvent.reading.deviceId}</span>
                <span aria-hidden="true">·</span>
                <span>{displayEvent.reading.zone || "Perimeter"}</span>
                {displayEvent.reading.location && <>
                    <span aria-hidden="true">·</span>
                    <span>{displayEvent.reading.location}</span>
                  </>}
                <span aria-hidden="true">·</span>
                <span>{new Date(displayEvent.timestamp).toLocaleString()}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/70 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Overall Status</div>
                  <div className="mt-1.5">
                    <SeverityIndicator
    classification={displayEvent.analysis.overallStatus ?? "Normal"}
    compact
  />
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/70 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Threat Score</div>
                  <div
    className={`font-mono tabular-nums text-xl font-bold mt-1 ${scoreColorClass(
      displayEvent.analysis.threatScore
    )}`}
  >
                    {displayEvent.analysis.threatScore}/100
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/70 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Confidence</div>
                  <div className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {displayEvent.analysis.confidence}%
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/70 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">False-Alarm Damped</div>
                  <div className="font-mono text-sm font-semibold text-slate-800 dark:text-slate-200 mt-2">
                    {displayEvent.analysis.falseAlarmDamped ? "Yes" : "No"}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Per-Sensor Threshold Analysis
                </div>
                {(displayEvent.analysis.sensorEvaluations ?? []).map((ev) => <div
    key={ev.sensorKey}
    className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/70 p-3.5 space-y-1.5 text-xs"
  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {ev.sensorName}
                        </span>
                        <span className="font-mono font-bold text-cyan-700 dark:text-cyan-300">
                          {ev.enteredValue} {ev.unit}
                        </span>
                      </div>
                      <SeverityIndicator classification={ev.status} compact />
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{ev.analysis}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800/70">
                      <span>Action: {ev.recommendedAction}</span>
                      <span className="font-mono">
                        Warn ≥ {ev.warningThreshold}
                        {ev.unit} · Crit ≥ {ev.criticalThreshold}
                        {ev.unit}
                      </span>
                    </div>
                  </div>)}
              </div>

              <div className="rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/70 p-3.5 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                  <span>Multimodal Fusion Decision</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {displayEvent.analysis.explanation}
                </p>
                {displayEvent.analysis.confidenceNote && <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                    {displayEvent.analysis.confidenceNote}
                  </p>}
                <p className="text-cyan-700 dark:text-cyan-300 pt-1">
                  <strong>Recommended Action:</strong> {displayEvent.analysis.recommendedAction}
                </p>
              </div>

              {lastRunAlert && <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-500/30 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <strong>Alert Persisted:</strong> {lastRunAlert.title} ({lastRunAlert.severity})
                  </div>
                </div>}
            </div> : <div className="my-auto py-8">
              <EmptyState
    icon={ClipboardEdit}
    title="No records available yet"
    description="No sensor readings available. Fill in PIR Motion (%), Acoustic (dB), and Piezo Vibration (%) on the left and click Submit & Analyze."
  />
            </div>}
        </div>
      </section>
    </div>;
}
export {
  SimulatorPage
};
