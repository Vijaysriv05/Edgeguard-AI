import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Info,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone
} from "lucide-react";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import { edgeApi } from "../services/api";
const NODE_OPTIONS = [
  { code: "EDGE-NODE-01", label: "EDGE-NODE-01 · Main Entry Lab" },
  { code: "EDGE-NODE-02", label: "EDGE-NODE-02 · Perimeter Gate" },
  { code: "EDGE-NODE-03", label: "EDGE-NODE-03 · Server Room" }
];
function QrScannerSection({ currentUser, onNavigate }) {
  const [selectedNode, setSelectedNode] = useState(NODE_OPTIONS[0].code);
  const [session, setSession] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [generating, setGenerating] = useState(false);
  const [baseOrigin, setBaseOrigin] = useState(() => {
    if (typeof window === "undefined") return "";
    if (window.location.hostname.startsWith("ais-dev-")) {
      return window.location.origin.replace("://ais-dev-", "://ais-pre-");
    }
    return window.location.origin;
  });
  const [lanUrls, setLanUrls] = useState([]);
  const [showUrlEditor, setShowUrlEditor] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const isLocalhost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
  const isDevPreviewHost = typeof window !== "undefined" && window.location.hostname.startsWith("ais-dev-");
  const [verification, setVerification] = useState(null);
  const [historyLogs, setHistoryLogs] = useState([]);
  const [dbStats, setDbStats] = useState(null);
  const [backendNotice, setBackendNotice] = useState(null);
  const [verifyingMobile, setVerifyingMobile] = useState(false);
  const autoInitializedRef = useRef(false);
  const autoScannedRef = useRef(false);
  const userEditedOriginRef = useRef(false);
  const getDeviceInfo = () => {
    const ua = navigator.userAgent || "Mobile Device";
    if (/iPhone|iPad|iPod/i.test(ua)) return "iOS Mobile Browser";
    if (/Android/i.test(ua)) return "Android Mobile Browser";
    if (/Mobile/i.test(ua)) return "Mobile Browser";
    return "Desktop / Laptop Browser";
  };
  const fetchHistory = useCallback(async () => {
    try {
      const res = await edgeApi.getQrHistory(5);
      setHistoryLogs(res.logs);
      setDbStats({
        totalSessions: res.totalSessions,
        totalScans: res.totalScans,
        databaseName: res.databaseName
      });
    } catch {
    }
  }, []);
  const generateQrSession = useCallback(
    async (nodeCode) => {
      setGenerating(true);
      setBackendNotice(null);
      try {
        const res = await edgeApi.generateQr({
          nodeCode,
          purpose: "MOBILE_QR_ACCESS"
        });
        setSession(res.session);
        await fetchHistory();
      } catch (err) {
        setSession(null);
        setBackendNotice(
          err instanceof Error ? err.message : "Backend session endpoint unreachable. QR code opens the mobile app directly."
        );
      } finally {
        setGenerating(false);
      }
    },
    [fetchHistory]
  );
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get("qrToken");
    if (urlToken && urlToken.trim() && !autoScannedRef.current) {
      autoScannedRef.current = true;
      setVerifyingMobile(true);
      setBackendNotice(null);
      edgeApi.scanQr({
        rawPayload: urlToken.trim(),
        scanSource: "MOBILE_QR_SCAN",
        deviceInfo: getDeviceInfo()
      }).then((res) => {
        setVerification(res);
        setSession(res.session);
        void fetchHistory();
      }).catch((err) => {
        setBackendNotice(
          err instanceof Error ? err.message : "Could not verify scanned QR token with backend."
        );
        void fetchHistory();
      }).finally(() => {
        setVerifyingMobile(false);
        setTimeout(() => {
          document.getElementById("qr-scanner")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 150);
      });
      return;
    }
    if (!autoInitializedRef.current) {
      autoInitializedRef.current = true;
      void generateQrSession(selectedNode);
    }
  }, [fetchHistory, generateQrSession, selectedNode]);
  useEffect(() => {
    const frontendPort = Number(window.location.port) || 3e3;
    edgeApi.getNetworkInfo(frontendPort).then((info) => {
      setLanUrls(info.lanUrls || []);
      if (!userEditedOriginRef.current && info.recommendedOrigin) {
        if (isLocalhost || /^https?:\/\//i.test(info.recommendedOrigin) && !/^https?:\/\/\d+\.\d+\.\d+\.\d+/i.test(info.recommendedOrigin)) {
          setBaseOrigin(info.recommendedOrigin);
        }
      }
    }).catch(() => {
    });
  }, [isLocalhost]);
  const cleanBase = baseOrigin.trim().replace(/\/+$/, "") || (typeof window !== "undefined" ? window.location.origin : "");
  const activeScanUrl = session ? `${cleanBase}/?qrToken=${encodeURIComponent(session.token)}` : `${cleanBase}/`;
  const qrPointsToLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(cleanBase);
  const qrPointsToPrivateDev = /^https?:\/\/ais-dev-/i.test(cleanBase);
  useEffect(() => {
    QRCode.toDataURL(activeScanUrl, {
      width: 260,
      margin: 2,
      color: {
        dark: "#0B101D",
        light: "#FFFFFF"
      }
    }).then((url) => setQrDataUrl(url)).catch(() => setQrDataUrl(""));
  }, [activeScanUrl]);
  useEffect(() => {
    if (!session || session.status !== "PENDING") return;
    const timer = setInterval(() => {
      edgeApi.getQrStatus(session.token).then((res) => {
        setSession(res.session);
        if (res.session.status === "VERIFIED") {
          void fetchHistory();
        }
      }).catch(() => {
      });
    }, 2500);
    return () => clearInterval(timer);
  }, [session, fetchHistory]);
  return <section
    id="qr-scanner"
    className="bg-transparent"
  >
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-widest text-cyan-700 dark:text-cyan-400">
            <QrCode className="h-4 w-4 shrink-0" />
            <span>Mobile QR Access</span>
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Scan QR Code on Your Mobile
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Scan this QR code with your phone camera to open EdgeGuard AI on mobile, verify the session, and record the check-in in MongoDB Atlas.
          </p>
        </div>

        {
    /* Mobile Verification Result Banner */
  }
        {verifyingMobile && <div className="rounded-2xl border border-cyan-500/35 bg-cyan-50 dark:bg-cyan-950/30 p-5 flex items-center justify-center gap-3 text-sm text-cyan-900 dark:text-cyan-200">
            <Loader2 className="h-5 w-5 animate-spin text-cyan-600 dark:text-cyan-400" />
            <span>Verifying mobile QR scan with EdgeGuard &amp; MongoDB...</span>
          </div>}

        {verification && <div
    role="status"
    className="rounded-2xl border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
  >
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-display text-base font-bold text-emerald-900 dark:text-emerald-200">
                  Mobile QR Verified & Saved to MongoDB
                </div>
                <p className="text-xs text-emerald-800 dark:text-emerald-300">
                  Node <strong>{verification.session.nodeCode}</strong> ({verification.session.token}) verified at{" "}
                  {new Date(verification.scanLog.scannedAt).toLocaleTimeString()} · Threat Score:{" "}
                  <strong>{verification.latestThreatScore}/100</strong> ({verification.latestClassification})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {currentUser ? <button
    type="button"
    onClick={() => onNavigate("/dashboard")}
    className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 cursor-pointer whitespace-nowrap"
  >
                  Open Dashboard
                </button> : <>
                  <button
    type="button"
    onClick={() => onNavigate("/login")}
    className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 cursor-pointer whitespace-nowrap"
  >
                    Login to Use App
                  </button>
                  <button
    type="button"
    onClick={() => onNavigate("/register")}
    className="px-4 py-2 rounded-xl text-xs font-semibold border border-emerald-600/40 bg-white dark:bg-[#0D1322] text-emerald-800 dark:text-emerald-200 cursor-pointer whitespace-nowrap"
  >
                    Register
                  </button>
                </>}
            </div>
          </div>}

        {
    /* Clean Centered Glass QR Card */
  }
        <div className="rounded-2xl border border-slate-900/10 dark:border-white/12 bg-white/40 dark:bg-white/[0.045] backdrop-blur-xl p-6 sm:p-8 shadow-sm dark:shadow-none">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {
    /* Left: Scannable QR Code (Always rendered!) */
  }
            <div className="md:col-span-5 flex flex-col items-center text-center space-y-4">
              <div className="rounded-2xl bg-white p-4 border-2 border-slate-200 dark:border-slate-700 shadow-md">
                {qrDataUrl ? <img
    src={qrDataUrl}
    alt={`EdgeGuard AI Mobile QR Code ${session?.token ?? ""}`}
    className="h-52 w-52 object-contain"
  /> : <div className="h-52 w-52 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="h-7 w-7 animate-spin text-cyan-600" />
                    <span>Preparing QR Code...</span>
                  </div>}
              </div>

              <div className="space-y-1.5 max-w-xs">
                {session ? <>
                    <div className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                      {session.token}
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-mono">
                      {session.status === "VERIFIED" ? <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Mobile Scanned & Verified ({session.scanCount})</span>
                        </span> : <span className="inline-flex items-center gap-1.5 text-cyan-700 dark:text-cyan-400">
                          <Smartphone className="h-3.5 w-3.5" />
                          <span>Ready — scan with mobile camera</span>
                        </span>}
                    </div>
                  </> : <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <Smartphone className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>Direct Mobile App QR Ready</span>
                  </div>}

                <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <span className="truncate max-w-[210px]" title={activeScanUrl}>
                    {activeScanUrl}
                  </span>
                  <button
    type="button"
    onClick={() => {
      void navigator.clipboard?.writeText(activeScanUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    }}
    title="Copy QR URL"
    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
  >
                    {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {
    /* Right: Node Controls, Honest Backend Status, & MongoDB Scan Logs */
  }
            <div className="md:col-span-7 space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex-1 min-w-[200px] block space-y-1.5 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Security Node
                  </span>
                  <select
    value={selectedNode}
    onChange={(e) => {
      const nextNode = e.target.value;
      setSelectedNode(nextNode);
      void generateQrSession(nextNode);
    }}
    className="w-full rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 dark:focus:border-cyan-500 focus:outline-none"
  >
                    {NODE_OPTIONS.map((n) => <option key={n.code} value={n.code}>
                        {n.label}
                      </option>)}
                  </select>
                </label>

                <button
    type="button"
    disabled={generating}
    onClick={() => void generateQrSession(selectedNode)}
    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-400 hover:to-blue-500 shadow-md shadow-cyan-500/25 disabled:opacity-50 transition-all cursor-pointer whitespace-nowrap"
  >
                  <RefreshCw className={`h-3.5 w-3.5 ${generating ? "animate-spin" : ""}`} />
                  <span>{session ? "Refresh QR" : "Retry Backend Sync"}</span>
                </button>
              </div>

              {qrPointsToLocalhost && <div className="rounded-xl border border-red-500/40 bg-red-50 dark:bg-red-950/30 p-3.5 text-xs text-red-900 dark:text-red-200 flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold">
                      QR points to &ldquo;localhost&rdquo; — phones cannot reach localhost
                    </div>
                    <p className="text-red-800 dark:text-red-300/90 leading-relaxed">
                      Pick a Wi-Fi LAN IP below (or run <code className="font-mono">ipconfig</code> on Windows and enter <code className="font-mono">http://&lt;your-wifi-ip&gt;:3000</code>) with your phone on the same Wi-Fi.
                    </p>
                  </div>
                </div>}

              {(isDevPreviewHost || qrPointsToPrivateDev) && <div
    className={`rounded-xl border p-3.5 text-xs flex items-start gap-2.5 ${qrPointsToPrivateDev ? "border-red-500/40 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200" : "border-cyan-500/35 bg-cyan-50 dark:bg-cyan-950/25 text-cyan-900 dark:text-cyan-200"}`}
  >
                  <Info
    className={`h-4 w-4 shrink-0 mt-0.5 ${qrPointsToPrivateDev ? "text-red-600 dark:text-red-400" : "text-cyan-600 dark:text-cyan-400"}`}
  />
                  <div className="space-y-1">
                    <div className="font-semibold">
                      {qrPointsToPrivateDev ? "Warning: Private ais-dev-* URL causes Google 403 on other devices" : "QR Switched to Shared App URL (ais-pre-*)"}
                    </div>
                    <p className="leading-relaxed opacity-90">
                      Private <code className="font-mono">ais-dev-*</code> URLs show <strong>Google 403 (&ldquo;do not have access&rdquo;)</strong> on phones. To open on any device (including 4G/5G), click <strong>Share</strong> in the top-right of AI Studio and make sure the Shared URL (<code className="font-mono">ais-pre-*</code>) is published, or run locally with a public tunnel (<code className="font-mono">ngrok</code> / <code className="font-mono">cloudflared</code>).
                    </p>
                  </div>
                </div>}

              {backendNotice && <div className="rounded-xl border border-red-500/40 bg-red-50 dark:bg-red-950/30 p-3.5 text-xs text-red-900 dark:text-red-200 flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold">
                      MongoDB Atlas Session Sync Unavailable
                    </div>
                    <p className="text-red-800 dark:text-red-300/90 leading-relaxed">
                      {backendNotice} Verified QR session persistence requires active MongoDB Atlas connectivity (`edgeguard`).
                    </p>
                  </div>
                </div>}

              {isLocalhost || showUrlEditor || isDevPreviewHost ? <div className="space-y-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Mobile Scan Base URL {isLocalhost ? "(Auto-detected Wi-Fi / LAN)" : ""}
                    </span>
                    {!isLocalhost && <button
    type="button"
    onClick={() => setShowUrlEditor(false)}
    className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
  >
                        Hide
                      </button>}
                  </div>

                  {lanUrls.length > 0 && <div className="flex flex-wrap items-center gap-1.5">
                      {lanUrls.map((url) => {
    const active = cleanBase === url;
    return <button
      key={url}
      type="button"
      onClick={() => {
        userEditedOriginRef.current = true;
        setBaseOrigin(url);
      }}
      className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border transition-colors cursor-pointer ${active ? "bg-cyan-600 text-white border-cyan-600 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-500 font-semibold" : "bg-white dark:bg-[#0D1322] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-cyan-500"}`}
    >
                            {url}
                          </button>;
  })}
                    </div>}

                  {isDevPreviewHost && <div className="flex flex-wrap items-center gap-1.5">
                      <button
    type="button"
    onClick={() => {
      userEditedOriginRef.current = true;
      setBaseOrigin(window.location.origin.replace("://ais-dev-", "://ais-pre-"));
    }}
    className="px-2.5 py-1 rounded-lg font-mono text-[11px] border bg-white dark:bg-[#0D1322] text-cyan-700 dark:text-cyan-300 border-cyan-500/40 hover:border-cyan-500 cursor-pointer"
  >
                        Use Shared App URL (ais-pre-*)
                      </button>
                    </div>}

                  <input
    type="text"
    value={baseOrigin}
    onChange={(e) => {
      userEditedOriginRef.current = true;
      setBaseOrigin(e.target.value);
    }}
    placeholder="http://192.168.1.25:3000"
    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1322] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
  />
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Your phone and PC must be on the same Wi-Fi (or use a public Shared/HTTPS URL). On Windows, if the phone still times out, allow TCP port <code className="font-mono">3000</code> in Windows Defender Firewall.
                  </span>
                </div> : <div className="flex justify-end">
                  <button
    type="button"
    onClick={() => setShowUrlEditor(true)}
    className="text-[11px] font-medium text-cyan-700 dark:text-cyan-400 hover:underline cursor-pointer"
  >
                    Change Mobile Scan URL
                  </button>
                </div>}

              {
    /* MongoDB Persistence Summary & Recent Mobile Scans */
  }
              <div className="rounded-xl border border-slate-900/10 dark:border-white/12 bg-white/35 dark:bg-white/[0.04] backdrop-blur-md p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                    <Database className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      Recent Mobile Scans ({dbStats ? `${dbStats.databaseName}.qr_scan_logs` : "MongoDB"})
                    </span>
                  </span>
                  {dbStats && <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {dbStats.totalScans} total scans
                    </span>}
                </div>

                {historyLogs.length === 0 ? <p className="text-xs text-slate-500 dark:text-slate-400">
                    {backendNotice ? "Backend service unavailable. Retry or check MongoDB connectivity to view QR scan logs." : "Waiting for mobile scan. Once scanned, verification details appear here automatically."}
                  </p> : <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {historyLogs.map((log) => <div
    key={log.id}
    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs"
  >
                        <div className="flex items-center gap-2">
                          <span
    className={`font-mono font-semibold ${log.verificationStatus === "VERIFIED" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
  >
                            {log.verificationStatus}
                          </span>
                          <span className="font-mono text-slate-800 dark:text-slate-200">
                            {log.token}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {log.deviceInfo}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {new Date(log.scannedAt).toLocaleTimeString()}
                        </span>
                      </div>)}
                  </div>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>;
}
export {
  QrScannerSection
};
