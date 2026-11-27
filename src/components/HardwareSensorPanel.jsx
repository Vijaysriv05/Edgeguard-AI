import {
  Check,
  Code2,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  Loader2,
  Plug,
  PlugZap,
  RefreshCw,
  Send,
  Terminal,
  Wifi
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { PHYSICAL_LOCATIONS, SECURITY_ZONES } from "../constants/zones";
import { ApiError, edgeApi } from "../services/api";

function parseHardwarePacket(rawLine) {
  const trimmed = String(rawLine || "").trim();
  if (!trimmed) return null;

  // 1. JSON payload
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const obj = JSON.parse(trimmed);
      const pir = Number(obj.pirIntensity ?? obj.pir ?? obj.pirMotion);
      const acoustic = Number(obj.acousticDb ?? obj.acoustic ?? obj.soundDb ?? obj.sound ?? obj.db);
      const vibration = Number(obj.vibrationIntensity ?? obj.vibration ?? obj.piezo);
      if (Number.isFinite(pir) && Number.isFinite(acoustic) && Number.isFinite(vibration)) {
        return {
          pirIntensity: pir,
          acousticDb: acoustic,
          vibrationIntensity: vibration,
          deviceId: typeof obj.deviceId === "string" && obj.deviceId.trim() ? obj.deviceId.trim() : undefined,
          zone: typeof obj.zone === "string" && obj.zone.trim() ? obj.zone.trim() : undefined,
          location: typeof obj.location === "string" && obj.location.trim() ? obj.location.trim() : undefined,
          pirMotionDetected: typeof obj.pirMotionDetected === "boolean" ? obj.pirMotionDetected : typeof obj.motion === "boolean" ? obj.motion : undefined,
          acousticUnusualSound: typeof obj.acousticUnusualSound === "boolean" ? obj.acousticUnusualSound : undefined,
          vibrationTamperingDetected: typeof obj.vibrationTamperingDetected === "boolean" ? obj.vibrationTamperingDetected : typeof obj.tampering === "boolean" ? obj.tampering : undefined,
          raw: trimmed
        };
      }
    } catch {
      return null;
    }
  }

  // 2. Key-value pairs: PIR:65,ACOUSTIC:74.2,VIBRATION:48 or pir=65 sound=74.2 vib=48
  const kvPir = trimmed.match(/(?:pir|motion)\s*[:=]\s*(-?\d+(?:\.\d+)?)/i);
  const kvAc = trimmed.match(/(?:acoustic|sound|db|mic)\s*[:=]\s*(-?\d+(?:\.\d+)?)/i);
  const kvVib = trimmed.match(/(?:vib(?:ration)?|piezo)\s*[:=]\s*(-?\d+(?:\.\d+)?)/i);
  if (kvPir && kvAc && kvVib) {
    return {
      pirIntensity: Number(kvPir[1]),
      acousticDb: Number(kvAc[1]),
      vibrationIntensity: Number(kvVib[1]),
      raw: trimmed
    };
  }

  // 3. Plain CSV triplet: 65,74.2,48
  const csv = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (csv) {
    return {
      pirIntensity: Number(csv[1]),
      acousticDb: Number(csv[2]),
      vibrationIntensity: Number(csv[3]),
      raw: trimmed
    };
  }

  return null;
}

function HardwareSensorPanel({
  deviceId,
  zone,
  location,
  thresholds,
  wsConnected,
  onChangeDeviceId,
  onChangeZone,
  onChangeLocation,
  onAnalysisComplete,
  onError,
  onSuccess
}) {
  const [channel, setChannel] = useState("usb");
  const [baudRate, setBaudRate] = useState(115200);
  const [serialConnected, setSerialConnected] = useState(false);
  const [serialConnecting, setSerialConnecting] = useState(false);
  const [autoAnalyze, setAutoAnalyze] = useState(true);
  const [cooldownSec, setCooldownSec] = useState(3);
  const [latestPacket, setLatestPacket] = useState(null);
  const [serialLines, setSerialLines] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);

  // Wi-Fi / HTTP config state
  const [hwConfig, setHwConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [rotatingToken, setRotatingToken] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);
  const [showFirmware, setShowFirmware] = useState(false);
  const [rawFrameInput, setRawFrameInput] = useState("");
  const [checkingLatest, setCheckingLatest] = useState(false);

  const serialSupported = typeof navigator !== "undefined" && "serial" in navigator;
  const portRef = useRef(null);
  const readerRef = useRef(null);
  const keepReadingRef = useRef(false);
  const lastAnalyzeMsRef = useRef(0);
  const autoAnalyzeRef = useRef(autoAnalyze);
  const cooldownSecRef = useRef(cooldownSec);
  const contextRef = useRef({ deviceId, zone, location });

  useEffect(() => {
    autoAnalyzeRef.current = autoAnalyze;
  }, [autoAnalyze]);

  useEffect(() => {
    cooldownSecRef.current = cooldownSec;
  }, [cooldownSec]);

  useEffect(() => {
    contextRef.current = { deviceId, zone, location };
  }, [deviceId, zone, location]);

  const loadHardwareConfig = useCallback(async () => {
    setLoadingConfig(true);
    try {
      const cfg = await edgeApi.getHardwareConfig();
      setHwConfig(cfg);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to load hardware ingestion settings.");
    } finally {
      setLoadingConfig(false);
    }
  }, [onError]);

  useEffect(() => {
    void loadHardwareConfig();
  }, [loadHardwareConfig]);

  const submitHardwarePacket = useCallback(
    async (packet, sourceLabel = "HARDWARE") => {
      if (!packet) return;
      setAnalyzing(true);
      onError(null);
      try {
        const ctx = contextRef.current;
        const res = await edgeApi.submitHardwareReading({
          deviceId: packet.deviceId || ctx.deviceId.trim() || "EDGE-NODE-01",
          zone: packet.zone || ctx.zone.trim() || "Perimeter Entry Zone A",
          location: packet.location || ctx.location.trim() || undefined,
          pirIntensity: packet.pirIntensity,
          pirMotionDetected: packet.pirMotionDetected,
          acousticDb: packet.acousticDb,
          acousticUnusualSound: packet.acousticUnusualSound,
          vibrationIntensity: packet.vibrationIntensity,
          vibrationTamperingDetected: packet.vibrationTamperingDetected,
          source: sourceLabel,
          notes: `Hardware reading captured (${sourceLabel})`
        });
        onAnalysisComplete(res);
        onSuccess(
          `Hardware reading analyzed (${res.event.eventCode}) — Overall Status: ${res.event.analysis.overallStatus ?? "Normal"}, Threat Score: ${res.event.analysis.threatScore}/100.`
        );
      } catch (err) {
        if (err instanceof ApiError) {
          onError(err.message);
        } else {
          onError(err instanceof Error ? err.message : "Failed to analyze hardware reading.");
        }
      } finally {
        setAnalyzing(false);
      }
    },
    [onAnalysisComplete, onError, onSuccess]
  );

  const disconnectSerial = useCallback(async () => {
    keepReadingRef.current = false;
    try {
      if (readerRef.current) {
        await readerRef.current.cancel();
        readerRef.current.releaseLock();
        readerRef.current = null;
      }
    } catch {
      readerRef.current = null;
    }
    try {
      if (portRef.current) {
        await portRef.current.close();
        portRef.current = null;
      }
    } catch {
      portRef.current = null;
    }
    setSerialConnected(false);
    setSerialConnecting(false);
  }, []);

  useEffect(() => {
    return () => {
      void disconnectSerial();
    };
  }, [disconnectSerial]);

  const connectSerial = async () => {
    if (!serialSupported) {
      onError("Web Serial is not supported in this browser. Use Chrome/Edge for USB Serial or switch to Wi-Fi / HTTP Push.");
      return;
    }
    setSerialConnecting(true);
    onError(null);
    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: Number(baudRate) || 115200 });
      portRef.current = port;
      keepReadingRef.current = true;
      setSerialConnected(true);
      setSerialConnecting(false);
      onSuccess(`Connected to hardware serial port at ${baudRate} baud. Listening for sensor frames...`);

      const decoder = new TextDecoder();
      let buffer = "";
      const reader = port.readable.getReader();
      readerRef.current = reader;

      while (keepReadingRef.current) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value) continue;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split(/\r?\n/);
        buffer = parts.pop() || "";

        for (const rawLine of parts) {
          const line = rawLine.trim();
          if (!line) continue;
          const nowStr = new Date().toLocaleTimeString();
          setSerialLines((prev) => [{ time: nowStr, text: line }, ...prev].slice(0, 8));

          const parsed = parseHardwarePacket(line);
          if (parsed) {
            const stamped = { ...parsed, receivedAt: new Date().toISOString() };
            setLatestPacket(stamped);

            if (autoAnalyzeRef.current) {
              const nowMs = Date.now();
              if (nowMs - lastAnalyzeMsRef.current >= cooldownSecRef.current * 1000) {
                lastAnalyzeMsRef.current = nowMs;
                void submitHardwarePacket(stamped, "esp32_hardware");
              }
            }
          }
        }
      }
    } catch (err) {
      if (err && typeof err === "object" && err.name === "NotFoundError") {
        // User canceled port selection dialog
      } else {
        onError(err instanceof Error ? err.message : "Unable to open hardware USB serial connection.");
      }
      await disconnectSerial();
    } finally {
      setSerialConnecting(false);
    }
  };

  const handleCopy = async (key, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onError("Clipboard copy failed. Please copy the value manually.");
    }
  };

  const handleRotateToken = async () => {
    setRotatingToken(true);
    onError(null);
    try {
      const res = await edgeApi.rotateHardwareToken();
      setHwConfig((prev) => ({ ...(prev || {}), deviceToken: res.deviceToken }));
      onSuccess(res.message || "Hardware pairing token rotated.");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to rotate hardware pairing token.");
    } finally {
      setRotatingToken(false);
    }
  };

  const handleAnalyzeRawFrame = async (e) => {
    e.preventDefault();
    const parsed = parseHardwarePacket(rawFrameInput);
    if (!parsed) {
      onError('Could not parse hardware frame. Use JSON like {"pir":72,"acoustic":84.5,"vibration":68} or CSV like 72,84.5,68.');
      return;
    }
    const stamped = { ...parsed, receivedAt: new Date().toISOString() };
    setLatestPacket(stamped);
    await submitHardwarePacket(stamped, "HARDWARE");
  };

  const handleCheckLatestHardware = async () => {
    setCheckingLatest(true);
    onError(null);
    try {
      const res = await edgeApi.getLatestReading();
      if (res?.latestEvent) {
        onAnalysisComplete({ event: res.latestEvent, alert: null });
        onSuccess(`Loaded latest recorded reading (${res.latestEvent.eventCode} · ${res.latestEvent.source}).`);
      } else {
        onError("No hardware readings have been received yet.");
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to check latest hardware reading.");
    } finally {
      setCheckingLatest(false);
    }
  };

  const endpointUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${hwConfig?.endpointPath || "/api/sensors/hardware"}`
      : "/api/sensors/hardware";

  const maskedToken = hwConfig?.deviceToken
    ? showToken
      ? hwConfig.deviceToken
      : `${hwConfig.deviceToken.slice(0, 9)}${"•".repeat(20)}${hwConfig.deviceToken.slice(-4)}`
    : "Loading...";

  const esp32Snippet = `// ESP32 Arduino Wi-Fi Sensor Push
#include <WiFi.h>
#include <HTTPClient.h>

const char* ENDPOINT = "${endpointUrl}";
const char* DEVICE_TOKEN = "${hwConfig?.deviceToken || "YOUR_PAIRING_TOKEN"}";

void sendReading(int pirPct, float soundDb, int vibPct) {
  HTTPClient http;
  http.begin(ENDPOINT);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Hardware-Token", DEVICE_TOKEN);
  String body = "{\\"deviceId\\":\\"${deviceId.trim() || "EDGE-NODE-01"}\\",\\"pirIntensity\\":" + String(pirPct) +
                ",\\"acousticDb\\":" + String(soundDb, 1) +
                ",\\"vibrationIntensity\\":" + String(vibPct) + "}";
  int code = http.POST(body);
  String response = http.getString(); // Contains threatScore, overallStatus & actuatorCommands
  http.end();
}`;

  const curlSnippet = `curl -X POST "${endpointUrl}" \\
  -H "Content-Type: application/json" \\
  -H "X-Hardware-Token: ${hwConfig?.deviceToken || "YOUR_PAIRING_TOKEN"}" \\
  -d '{"deviceId":"${deviceId.trim() || "EDGE-NODE-01"}","zone":"${zone.trim() || "Perimeter Entry Zone A"}","pir":72,"acoustic":84.5,"vibration":68}'`;

  return (
    <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800/80 p-5 space-y-5 shadow-xs dark:shadow-none">
      {/* Header + Channel Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800/80">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Hardware Sensor Input
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Receive real PIR, Acoustic (dB), and Piezo Vibration readings from ESP32, Arduino, or Raspberry Pi.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Hardware connection transport"
          className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] p-1 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={channel === "usb"}
            onClick={() => setChannel("usb")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              channel === "usb"
                ? "bg-cyan-600 text-white"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Plug className="h-3.5 w-3.5" />
            <span>USB Serial</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={channel === "http"}
            onClick={() => setChannel("http")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              channel === "http"
                ? "bg-cyan-600 text-white"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Wifi className="h-3.5 w-3.5" />
            <span>Wi-Fi / HTTP</span>
          </button>
        </div>
      </div>

      {/* Shared Hardware Node Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <label className="block space-y-1">
          <span className="font-medium text-slate-700 dark:text-slate-300">Device ID</span>
          <input
            type="text"
            value={deviceId}
            onChange={(e) => onChangeDeviceId(e.target.value)}
            placeholder="EDGE-NODE-01"
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-medium text-slate-700 dark:text-slate-300">Security Zone</span>
          <select
            value={zone}
            onChange={(e) => onChangeZone(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
          >
            {SECURITY_ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="font-medium text-slate-700 dark:text-slate-300">Location</span>
          <select
            value={location}
            onChange={(e) => onChangeLocation(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#090E1A] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
          >
            {PHYSICAL_LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* CHANNEL 1: USB SERIAL */}
      {channel === "usb" && (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/80 p-4 space-y-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Direct USB Serial Connection (Web Serial API)
                </span>
              </div>
              <span
                className={`font-mono text-[11px] font-semibold ${
                  serialConnected
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {serialConnected ? `Connected (${baudRate} baud)` : "Not Connected"}
              </span>
            </div>

            {!serialSupported && (
              <div className="rounded-lg border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-amber-900 dark:text-amber-200">
                Web Serial requires desktop Chrome or Edge. Switch to the <strong>Wi-Fi / HTTP</strong> tab above to connect hardware over your network from any browser.
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Serial baud rate"
                disabled={serialConnected || serialConnecting}
                value={baudRate}
                onChange={(e) => setBaudRate(Number(e.target.value))}
                className="px-3 py-2 rounded-lg bg-white dark:bg-[#0D1322] border border-slate-300 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-slate-100"
              >
                <option value={9600}>9600 baud</option>
                <option value={57600}>57600 baud</option>
                <option value={115200}>115200 baud</option>
              </select>

              {!serialConnected ? (
                <button
                  type="button"
                  disabled={serialConnecting || !serialSupported}
                  onClick={() => void connectSerial()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {serialConnecting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <PlugZap className="h-3.5 w-3.5" />
                  )}
                  <span>{serialConnecting ? "Connecting..." : "Connect Hardware (USB)"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void disconnectSerial()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-300 dark:border-red-500/40 text-red-700 dark:text-red-300 font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer whitespace-nowrap"
                >
                  <Plug className="h-3.5 w-3.5" />
                  <span>Disconnect USB</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800/70">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoAnalyze}
                  aria-label="Auto-analyze incoming hardware readings"
                  onClick={() => setAutoAnalyze((prev) => !prev)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                    autoAnalyze
                      ? "bg-cyan-600 border-cyan-600"
                      : "bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      autoAnalyze ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </button>
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  Auto-analyze incoming hardware packets
                </span>
              </div>

              <select
                aria-label="Auto-analyze interval"
                value={cooldownSec}
                onChange={(e) => setCooldownSec(Number(e.target.value))}
                disabled={!autoAnalyze}
                className="px-2.5 py-1 rounded-md bg-white dark:bg-[#0D1322] border border-slate-300 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 disabled:opacity-50"
              >
                <option value={0}>Every Packet</option>
                <option value={3}>Every 3s</option>
                <option value={5}>Every 5s</option>
              </select>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Accepted serial lines per newline: <code className="font-mono">{'{"pir":65,"acoustic":74.2,"vibration":48}'}</code>, <code className="font-mono">PIR:65,ACOUSTIC:74.2,VIBRATION:48</code>, or <code className="font-mono">65,74.2,48</code>.
            </p>
          </div>

          {/* Live Captured Hardware Readings Strip */}
          <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/80 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Latest Captured Hardware Packet
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                {latestPacket ? new Date(latestPacket.receivedAt).toLocaleTimeString() : "Awaiting signal"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">PIR Motion</div>
                <div className="mt-1 font-mono tabular-nums text-base font-bold text-cyan-700 dark:text-cyan-300">
                  {latestPacket ? `${latestPacket.pirIntensity}%` : "—"}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Warn ≥{thresholds.pirWarningMin}%
                </div>
              </div>
              <div className="rounded-lg bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Acoustic</div>
                <div className="mt-1 font-mono tabular-nums text-base font-bold text-blue-700 dark:text-blue-300">
                  {latestPacket ? `${latestPacket.acousticDb} dB` : "—"}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Warn ≥{thresholds.acousticWarningMin} dB
                </div>
              </div>
              <div className="rounded-lg bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Vibration</div>
                <div className="mt-1 font-mono tabular-nums text-base font-bold text-violet-700 dark:text-violet-300">
                  {latestPacket ? `${latestPacket.vibrationIntensity}%` : "—"}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Warn ≥{thresholds.vibrationWarningMin}%
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={!latestPacket || analyzing}
              onClick={() => void submitHardwarePacket(latestPacket, "esp32_hardware")}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-700 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span>{analyzing ? "Analyzing Hardware Reading..." : "Analyze Captured Hardware Reading"}</span>
            </button>
          </div>

          {/* Serial Monitor Stream */}
          <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                <Terminal className="h-3.5 w-3.5 text-cyan-500" />
                <span>Serial Stream Output</span>
              </span>
              {serialLines.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSerialLines([])}
                  className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="h-28 overflow-y-auto rounded-lg bg-white dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 p-2.5 font-mono text-[11px] space-y-1">
              {serialLines.length === 0 ? (
                <div className="text-slate-400">
                  Connect an ESP32 or Arduino over USB to view incoming sensor lines here.
                </div>
              ) : (
                serialLines.map((entry, idx) => (
                  <div key={`${entry.time}-${idx}`} className="text-slate-700 dark:text-slate-300 break-all">
                    <span className="text-slate-400 mr-2">[{entry.time}]</span>
                    <span>{entry.text}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* CHANNEL 2: WI-FI / HTTP PUSH */}
      {channel === "http" && (
        <div className="space-y-4 text-xs">
          <div className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wifi className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Wi-Fi / HTTP Live Hardware Endpoint
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold ${
                  wsConnected
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    wsConnected ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                <span>{wsConnected ? "Live Push Sync Ready" : "Sync Reconnecting"}</span>
              </span>
            </div>

            <p className="text-slate-600 dark:text-slate-400">
              Send POST requests from your ESP32, Raspberry Pi, or edge gateway. Results analyze immediately and appear on the right panel in real time.
            </p>

            {/* Endpoint URL */}
            <div className="space-y-1">
              <div className="font-medium text-slate-700 dark:text-slate-300">Hardware Endpoint URL</div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={endpointUrl}
                  className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => void handleCopy("url", endpointUrl)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap"
                >
                  {copiedKey === "url" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === "url" ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>

            {/* Device Pairing Token */}
            <div className="space-y-1">
              <div className="font-medium text-slate-700 dark:text-slate-300">
                Device Pairing Token (<code className="font-mono">X-Hardware-Token</code>)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={loadingConfig ? "Loading..." : maskedToken}
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  title={showToken ? "Hide token" : "Reveal token"}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] text-slate-600 dark:text-slate-300 hover:border-cyan-500 cursor-pointer"
                >
                  {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  disabled={!hwConfig?.deviceToken}
                  onClick={() => void handleCopy("token", hwConfig.deviceToken)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {copiedKey === "token" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === "token" ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  disabled={rotatingToken}
                  onClick={() => void handleRotateToken()}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-500/35 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${rotatingToken ? "animate-spin" : ""}`} />
                  <span>Rotate</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/70">
              <button
                type="button"
                onClick={() => setShowFirmware((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-cyan-700 dark:text-cyan-400 font-medium hover:underline cursor-pointer"
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>{showFirmware ? "Hide ESP32 / cURL Code" : "View ESP32 Arduino & cURL Example"}</span>
              </button>
              <button
                type="button"
                disabled={checkingLatest}
                onClick={() => void handleCheckLatestHardware()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] text-slate-700 dark:text-slate-200 hover:border-cyan-500 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checkingLatest ? "animate-spin" : ""}`} />
                <span>Refresh Latest Reading</span>
              </button>
            </div>

            {showFirmware && (
              <div className="space-y-3 pt-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    <span>cURL / Raspberry Pi Command</span>
                    <button
                      type="button"
                      onClick={() => void handleCopy("curl", curlSnippet)}
                      className="text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                    >
                      {copiedKey === "curl" ? "Copied" : "Copy cURL"}
                    </button>
                  </div>
                  <pre className="p-3 rounded-lg bg-white dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 overflow-x-auto font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {curlSnippet}
                  </pre>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    <span>ESP32 Arduino HTTPClient Snippet</span>
                    <button
                      type="button"
                      onClick={() => void handleCopy("esp32", esp32Snippet)}
                      className="text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                    >
                      {copiedKey === "esp32" ? "Copied" : "Copy Sketch"}
                    </button>
                  </div>
                  <pre className="p-3 rounded-lg bg-white dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 overflow-x-auto font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {esp32Snippet}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Direct Hardware Frame / Raw Serial Payload Analyzer */}
      <form
        onSubmit={(e) => void handleAnalyzeRawFrame(e)}
        className="rounded-xl bg-slate-50 dark:bg-[#090E1A] border border-slate-200 dark:border-slate-800/80 p-4 space-y-2.5 text-xs"
      >
        <label htmlFor="raw-hw-frame" className="block font-semibold text-slate-800 dark:text-slate-200">
          Direct Hardware Frame Input (JSON / Serial Line)
        </label>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Paste a raw reading frame captured from your hardware device to parse and analyze immediately.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="raw-hw-frame"
            type="text"
            value={rawFrameInput}
            onChange={(e) => setRawFrameInput(e.target.value)}
            placeholder='{"pir":72,"acoustic":84.5,"vibration":68} or 72,84.5,68'
            className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#0D1322] border border-slate-300 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            disabled={analyzing || !rawFrameInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>Analyze Frame</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export { HardwareSensorPanel };
