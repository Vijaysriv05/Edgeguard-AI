import { BellRing, CheckCircle2, Loader2, Shield, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Layout } from "./components/Layout";
import { useTheme } from "./hooks/useTheme";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AlertsPage } from "./pages/AlertsPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DemoGuidePage } from "./pages/DemoGuidePage";
import { EventHistoryPage } from "./pages/EventHistoryPage";
import { EyeLivenessPage } from "./pages/EyeLivenessPage";
import { FaceVerificationPage } from "./pages/FaceVerificationPage";
import { LandingPage } from "./pages/LandingPage";
import { LiveSensorsPage } from "./pages/LiveSensorsPage";
import { LoginPage } from "./pages/LoginPage";
import { QrAccessPage } from "./pages/QrAccessPage";
import { RegisterPage } from "./pages/RegisterPage";
import { SecurityReportsPage } from "./pages/SecurityReportsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SimulatorPage } from "./pages/SimulatorPage";
import { ThreatAnalysisPage } from "./pages/ThreatAnalysisPage";
import {
  clearAuthSession,
  edgeApi,
  getAuthToken,
  getStoredUser,
  isSingleAdminUser,
  playSimulatedBuzzerPulse,
  setUnauthorizedHandler,
  updateAuthSession
} from "./services/api";
function parseRoute(pathname) {
  if (pathname === "/login") return "/login";
  if (pathname === "/register") return "/register";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "/admin";
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return "/dashboard";
  return "/";
}
function App() {
  const { theme, themePreference, setTheme, setThemePreference, toggleTheme } = useTheme();
  const isPreviewEmbed = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("previewEmbed") === "1";
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  const [currentUser, setCurrentUser] = useState(
    () => getAuthToken() ? getStoredUser() : null
  );
  const [authChecking, setAuthChecking] = useState(() => Boolean(getAuthToken()));
  const [authNotice, setAuthNotice] = useState(null);
  const [activeTab, setActiveTab] = useState(
    () => parseRoute(window.location.pathname) === "/admin" ? "admin" : "dashboard"
  );
  const [adminSection, setAdminSection] = useState("overview");
  const [summary, setSummary] = useState(null);
  const [sensorHistory, setSensorHistory] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [selectedFusionEvent, setSelectedFusionEvent] = useState(null);
  const [simulatedOutputs, setSimulatedOutputs] = useState({
    buzzerActive: false,
    warningLedActive: false,
    criticalAlarmActive: false
  });
  const [wsConnected, setWsConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState(null);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [adminAlertsCount, setAdminAlertsCount] = useState(0);
  const [liveNotification, setLiveNotification] = useState(null);
  const wsRef = useRef(null);
  const userRef = useRef(currentUser);
  useEffect(() => {
    userRef.current = currentUser;
  }, [currentUser]);
  const navigate = useCallback(
    (nextRoute, hash) => {
      setRoute(nextRoute);
      if (nextRoute !== "/login") {
        setAuthNotice(null);
      }
      const baseQuery = isPreviewEmbed && nextRoute === "/" ? "?previewEmbed=1" : "";
      const targetUrl = hash ? `${nextRoute}${baseQuery}#${hash}` : `${nextRoute}${baseQuery}`;
      if (window.location.pathname + window.location.search + window.location.hash !== targetUrl) {
        window.history.pushState({}, "", targetUrl);
      }
      if (hash) {
        setTimeout(() => {
          document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [isPreviewEmbed]
  );
  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCurrentUser(null);
      setWsConnected(false);
      wsRef.current?.close();
      setAuthNotice("Your session has expired or requires sign in. Please log in to continue.");
      setRoute("/login");
      if (window.location.pathname !== "/login") {
        window.history.replaceState({}, "", "/login");
      }
    });
    return () => setUnauthorizedHandler(null);
  }, []);
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    let cancelled = false;
    edgeApi.me().then((res) => {
      if (!cancelled) {
        setCurrentUser(res.user);
        updateAuthSession(null, res.user);
        if (!isPreviewEmbed && res.user.preferences?.theme) {
          setThemePreference(res.user.preferences.theme);
        }
      }
    }).catch((err) => {
      if (cancelled) return;
      if (err && typeof err === "object" && "status" in err && err.status === 401) {
        clearAuthSession();
        setCurrentUser(null);
      }
    }).finally(() => {
      if (!cancelled) {
        setAuthChecking(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (authChecking) return;
    if ((route === "/dashboard" || route === "/admin") && !currentUser) {
      setAuthNotice(
        route === "/admin" ? "Please sign in with the primary administrator account to access the Admin Dashboard." : "Please sign in to access the protected EdgeGuard AI dashboard."
      );
      setRoute("/login");
      window.history.replaceState({}, "", "/login");
    } else if ((route === "/login" || route === "/register") && currentUser) {
      if (isSingleAdminUser(currentUser)) {
        setActiveTab("admin");
        setAdminSection("overview");
        setRoute("/admin");
        window.history.replaceState({}, "", "/admin");
      } else {
        setActiveTab("dashboard");
        setRoute("/dashboard");
        window.history.replaceState({}, "", "/dashboard");
      }
    } else if (route === "/admin" && currentUser) {
      if (isSingleAdminUser(currentUser)) {
        setActiveTab("admin");
      } else {
        setActiveTab("dashboard");
        setRoute("/dashboard");
        window.history.replaceState({}, "", "/dashboard");
      }
    } else if (route === "/dashboard" && currentUser && isSingleAdminUser(currentUser)) {
      setActiveTab("admin");
      setAdminSection("overview");
      setRoute("/admin");
      window.history.replaceState({}, "", "/admin");
    }
  }, [authChecking, currentUser, route]);
  const loadAll = useCallback(async () => {
    if (!getAuthToken()) return;
    if (isSingleAdminUser(userRef.current)) {
      setBackendError(null);
      setLoading(false);
      setRefreshSignal((n) => n + 1);
      return;
    }
    try {
      const [dash, live, alertRes] = await Promise.all([
        edgeApi.getSensorDashboard(),
        edgeApi.getLiveSensors(30),
        edgeApi.getSensorAlerts()
      ]);
      setBackendError(null);
      setSummary(dash);
      setSimulatedOutputs(dash.simulatedOutputs);
      setSensorHistory(live.history);
      setAlerts(alertRes.alerts);
      setRefreshSignal((n) => n + 1);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to reach EdgeGuard backend API";
      setBackendError(msg);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (!authChecking && currentUser && (route === "/dashboard" || route === "/admin")) {
      if (isSingleAdminUser(currentUser)) {
        setLoading(false);
        return;
      }
      setLoading(true);
      void loadAll();
    }
  }, [authChecking, currentUser, route, loadAll]);
  useEffect(() => {
    if (authChecking || !currentUser || route !== "/dashboard" && route !== "/admin") {
      wsRef.current?.close();
      wsRef.current = null;
      setWsConnected(false);
      return;
    }
    const token = getAuthToken();
    if (!token) return;
    let closedByUnmount = false;
    let reconnectTimer = null;
    const connectWs = () => {
      const activeToken = getAuthToken();
      if (!activeToken || closedByUnmount) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(
        `${proto}//${window.location.host}/ws?token=${encodeURIComponent(activeToken)}`
      );
      wsRef.current = ws;
      ws.onopen = () => {
        setWsConnected(true);
      };
      ws.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(msg.data);
          if (isSingleAdminUser(userRef.current)) {
            setRefreshSignal((n) => n + 1);
            return;
          }
          const notifPrefs2 = userRef.current?.preferences?.notifications;
          const securityEnabled = notifPrefs2?.securityNotifications !== false;
          const alertsEnabled = securityEnabled && notifPrefs2?.alertNotifications !== false;
          const accessEnabled = securityEnabled && notifPrefs2?.accessNotifications !== false;
          if (parsed.type === "event:created") {
            const event = parsed.payload.event;
            const alert = parsed.payload.alert;
            const outputs = parsed.payload.simulatedOutputs;
            if (outputs) {
              setSimulatedOutputs(outputs);
              if (outputs.buzzerActive && alertsEnabled) {
                playSimulatedBuzzerPulse();
              }
            }
            if (event) {
              setSelectedFusionEvent(event);
            }
            if (alert) {
              setAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)]);
              if (alertsEnabled) {
                setLiveNotification({
                  id: alert.id,
                  title: alert.title,
                  detail: alert.message,
                  kind: "alert"
                });
              }
            }
            void loadAll();
          } else if (parsed.type === "alert:created") {
            const alertPayload = parsed.payload?.alert ?? parsed.payload;
            if (alertsEnabled && alertPayload?.title) {
              setLiveNotification({
                id: alertPayload.id || String(Date.now()),
                title: alertPayload.title,
                detail: alertPayload.message || "New security alert recorded.",
                kind: "alert"
              });
            }
            void loadAll();
          } else if (parsed.type === "access:recorded") {
            const attempt = parsed.payload;
            if (accessEnabled && attempt?.accessDecision) {
              setLiveNotification({
                id: attempt.id || String(Date.now()),
                title: `${attempt.accessDecision} (${attempt.attemptCode || "Access"})`,
                detail: `Zone: ${attempt.securityZone || "Perimeter Gate"}`,
                kind: "access"
              });
            }
            void loadAll();
          } else if (parsed.type === "alert:updated" || parsed.type === "outputs:silenced" || parsed.type === "settings:updated" || parsed.type === "preferences:updated" || parsed.type === "db:status" || parsed.type === "liveness:recorded" || parsed.type === "admin:devices:updated") {
            void loadAll();
          }
        } catch {
        }
      };
      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByUnmount && getAuthToken()) {
          reconnectTimer = setTimeout(connectWs, 2500);
        }
      };
    };
    connectWs();
    return () => {
      closedByUnmount = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [authChecking, currentUser, route, loadAll]);
  const handleAuthSuccess = (user) => {
    setAuthNotice(null);
    setCurrentUser(user);
    if (user.preferences?.theme) {
      setThemePreference(user.preferences.theme);
    }
    if (isSingleAdminUser(user)) {
      setActiveTab("admin");
      setAdminSection("overview");
      navigate("/admin");
    } else {
      setActiveTab("dashboard");
      navigate("/dashboard");
    }
  };
  const handleToggleThemeWithPersist = useCallback(() => {
    const nextMode = theme === "dark" ? "light" : "dark";
    toggleTheme();
    if (currentUser && getAuthToken()) {
      void edgeApi.updateUserPreferences({ theme: nextMode }).then((res) => {
        setCurrentUser(res.user);
        updateAuthSession(null, res.user);
      }).catch(() => {
      });
    }
  }, [theme, toggleTheme, currentUser]);
  const handleLogout = () => {
    if (getAuthToken()) {
      void edgeApi.logout().catch(() => {
      });
    }
    clearAuthSession();
    setCurrentUser(null);
    setSummary(null);
    setLiveNotification(null);
    setActiveTab("dashboard");
    setAdminSection("overview");
    setWsConnected(false);
    wsRef.current?.close();
    navigate("/");
  };
  const handleSilenceOutputs = async () => {
    const res = await edgeApi.silenceOutputs();
    setSimulatedOutputs(res.simulatedOutputs);
  };
  if (authChecking && (route === "/dashboard" || route === "/admin")) {
    return <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#070B14] dark:text-slate-100 flex flex-col items-center justify-center gap-4 px-4 transition-colors">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-600 dark:text-cyan-400">
          <Shield className="h-6 w-6" />
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin text-cyan-600 dark:text-cyan-400" />
          <span>Verifying operator session...</span>
        </div>
      </div>;
  }
  if (route === "/") {
    return <LandingPage
      currentUser={currentUser}
      theme={theme}
      isPreviewEmbed={isPreviewEmbed}
      onToggleTheme={toggleTheme}
      onSetTheme={setTheme}
      onNavigate={navigate}
    />;
  }
  if (route === "/login") {
    return <LoginPage
      currentUser={currentUser}
      authNotice={authNotice}
      theme={theme}
      onToggleTheme={toggleTheme}
      onNavigate={navigate}
      onAuthSuccess={handleAuthSuccess}
    />;
  }
  if (route === "/register") {
    return <RegisterPage
      currentUser={currentUser}
      theme={theme}
      onToggleTheme={toggleTheme}
      onNavigate={navigate}
      onAuthSuccess={handleAuthSuccess}
    />;
  }
  if (!currentUser) {
    return <LoginPage
      currentUser={null}
      authNotice="Please sign in to access the EdgeGuard AI dashboard."
      theme={theme}
      onToggleTheme={toggleTheme}
      onNavigate={navigate}
      onAuthSuccess={handleAuthSuccess}
    />;
  }
  const notifPrefs = currentUser.preferences?.notifications;
  const isAdminSession = isSingleAdminUser(currentUser);
  const alertsAllowed = notifPrefs?.securityNotifications !== false && notifPrefs?.alertNotifications !== false;
  const activeAlertsCount = isAdminSession ? adminAlertsCount : alerts.filter((a) => !a.resolved).length;
  const criticalActive = !isAdminSession && alertsAllowed && alerts.some((a) => a.severity === "Critical" && !a.resolved);
  const fusionEventToShow = selectedFusionEvent ?? summary?.latestEvent ?? null;
  return <Layout
    activeTab={isAdminSession ? "admin" : activeTab}
    onSelectTab={setActiveTab}
    adminSection={adminSection}
    onSelectAdminSection={setAdminSection}
    theme={theme}
    onToggleTheme={handleToggleThemeWithPersist}
    wsConnected={wsConnected}
    activeAlertsCount={activeAlertsCount}
    criticalActive={criticalActive}
    simulatedOutputs={simulatedOutputs}
    dbStatus={summary?.dbStatus ?? null}
    systemName={summary?.settings.systemName ?? "EdgeGuard AI"}
    currentUser={currentUser}
    onSilenceOutputs={() => void handleSilenceOutputs()}
    onGoHome={() => navigate("/")}
    onLogout={handleLogout}
  >
      {liveNotification && <div
    role="status"
    className="no-print mb-5 rounded-xl border border-cyan-500/35 bg-white dark:bg-[#0D1322] px-4 py-3 shadow-md flex items-center justify-between gap-3 text-xs"
  >
          <div className="flex items-center gap-2.5 min-w-0">
            {liveNotification.kind === "alert" ? <BellRing className="h-4 w-4 text-amber-500 shrink-0" /> : <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />}
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 dark:text-white truncate">
                {liveNotification.title}
              </div>
              <div className="text-slate-500 dark:text-slate-400 truncate">
                {liveNotification.detail}
              </div>
            </div>
          </div>
          <button
    type="button"
    onClick={() => setLiveNotification(null)}
    aria-label="Dismiss notification"
    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
  >
            <X className="h-4 w-4" />
          </button>
        </div>}

      {backendError && <div className="mb-6 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-500/35 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <span>{backendError}</span>
          <button
    type="button"
    onClick={() => void loadAll()}
    className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400 cursor-pointer whitespace-nowrap"
  >
            Retry Connection
          </button>
        </div>}

      {activeTab === "dashboard" && <DashboardPage
    summary={summary}
    loading={loading}
    region={currentUser.preferences?.region}
    onNavigate={setActiveTab}
    onSelectEvent={(ev) => {
      setSelectedFusionEvent(ev);
      setActiveTab("fusion");
    }}
  />}

      {activeTab === "sensors" && <LiveSensorsPage
    wsConnected={wsConnected}
    latestReading={summary?.latestReading ?? sensorHistory[sensorHistory.length - 1] ?? null}
    history={sensorHistory}
    onNavigate={setActiveTab}
  />}

      {activeTab === "simulator" && <SimulatorPage
    latestEvent={summary?.latestEvent ?? null}
    thresholds={summary?.settings.sensorThresholds ?? null}
    wsConnected={wsConnected}
    onEventGenerated={() => void loadAll()}
  />}

      {activeTab === "fusion" && <ThreatAnalysisPage
    event={fusionEventToShow}
    recentHistory={sensorHistory}
    onRefresh={() => void loadAll()}
  />}

      {activeTab === "face" && <FaceVerificationPage
    biometrics={summary?.settings.biometrics}
    defaultZone={summary?.settings.locationLabel}
    onNavigate={setActiveTab}
    onAccessRecorded={() => void loadAll()}
  />}

      {activeTab === "liveness" && <EyeLivenessPage
    biometrics={summary?.settings.biometrics}
    defaultZone={summary?.settings.locationLabel}
    onNavigate={setActiveTab}
    onLivenessRecorded={() => void loadAll()}
  />}

      {activeTab === "qr" && <QrAccessPage
    currentUser={currentUser}
    onNavigateRoute={navigate}
    onNavigateTab={setActiveTab}
    onAccessRecorded={() => void loadAll()}
  />}

      {activeTab === "alerts" && <AlertsPage
    alerts={alerts}
    simulatedOutputs={simulatedOutputs}
    onRefresh={() => void loadAll()}
  />}

      {activeTab === "reports" && <SecurityReportsPage />}

      {activeTab === "history" && <EventHistoryPage
    refreshSignal={refreshSignal}
    onInspectInFusion={(ev) => {
      setSelectedFusionEvent(ev);
      setActiveTab("fusion");
    }}
  />}

      {activeTab === "analytics" && <AnalyticsPage refreshSignal={refreshSignal} />}

      {activeTab === "settings" && <SettingsPage
    currentUser={currentUser}
    themePreference={themePreference}
    onSelectThemePreference={setThemePreference}
    onUserUpdated={(updated) => setCurrentUser(updated)}
    onLogout={handleLogout}
  />}

      {activeTab === "demo" && <DemoGuidePage onNavigate={setActiveTab} />}

      {activeTab === "admin" && isSingleAdminUser(currentUser) && <AdminDashboardPage
    currentUser={currentUser}
    adminSection={adminSection}
    onSelectAdminSection={setAdminSection}
    wsConnected={wsConnected}
    refreshSignal={refreshSignal}
    themePreference={themePreference}
    onSelectThemePreference={setThemePreference}
    onUserUpdated={(updated) => setCurrentUser(updated)}
    onAlertsCountChange={setAdminAlertsCount}
    onLogout={handleLogout}
    onNavigateTab={setActiveTab}
    onGlobalRefresh={() => void loadAll()}
  />}
    </Layout>;
}
export {
  App as default
};
