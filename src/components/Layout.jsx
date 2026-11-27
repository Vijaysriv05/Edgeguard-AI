import {
  Activity,
  BarChart3,
  BellRing,
  BookOpen,
  ClipboardEdit,
  Cpu,
  Database,
  Eye,
  FileCheck2,
  History,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  QrCode,
  Radio,
  ScanFace,
  Settings,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  User,
  Users,
  VolumeX,
  Wifi,
  WifiOff,
  X,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { isSingleAdminUser } from "../services/api";

const NAV_ITEMS = [
  { id: "dashboard", label: "Main Dashboard", icon: LayoutDashboard, group: "Sensor Monitoring" },
  { id: "simulator", label: "Sensor Input", icon: ClipboardEdit, group: "Sensor Monitoring" },
  { id: "fusion", label: "Sensor Fusion", icon: Cpu, group: "Sensor Monitoring" },
  { id: "sensors", label: "Live Sensors", icon: Radio, group: "Sensor Monitoring" },
  { id: "face", label: "Face Verification", icon: ScanFace, group: "Biometric & Access" },
  { id: "liveness", label: "Eye-Liveness Check", icon: Eye, group: "Biometric & Access" },
  { id: "qr", label: "QR Access Control", icon: QrCode, group: "Biometric & Access" },
  { id: "reports", label: "Security Reports", icon: FileCheck2, group: "Reports & Forensics" },
  { id: "alerts", label: "Alerts & Incidents", icon: BellRing, group: "Reports & Forensics" },
  { id: "history", label: "Event History", icon: History, group: "Reports & Forensics" },
  { id: "analytics", label: "Analytics & Exports", icon: BarChart3, group: "Reports & Forensics" },
  { id: "settings", label: "System Settings", icon: Settings, group: "Configuration" },
  { id: "demo", label: "Threshold Reference", icon: BookOpen, group: "Configuration" },
];

const ADMIN_SIDEBAR_ITEMS = [
  { id: "overview", label: "Admin Overview", icon: LayoutDashboard },
  { id: "users", label: "User Management", icon: Users },
  { id: "devices", label: "Device Management", icon: Cpu },
  { id: "alerts", label: "Security Alerts", icon: BellRing },
  { id: "access", label: "Access Management", icon: KeyRound },
  { id: "reports", label: "Reports & Analytics", icon: BarChart3 },
  { id: "logs", label: "Activity Logs", icon: History },
  { id: "settings", label: "Admin Settings", icon: SlidersHorizontal },
  { id: "logout", label: "Logout", icon: LogOut },
];

const BASE_GROUPS = [
  "Sensor Monitoring",
  "Biometric & Access",
  "Reports & Forensics",
  "Configuration",
];

function Layout({
  activeTab,
  onSelectTab,
  adminSection,
  onSelectAdminSection,
  theme,
  onToggleTheme,
  wsConnected,
  activeAlertsCount,
  criticalActive,
  simulatedOutputs,
  dbStatus,
  systemName,
  currentUser,
  onSilenceOutputs,
  onGoHome,
  onLogout,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isSingleAdmin = isSingleAdminUser(currentUser);
  const inAdminConsole = isSingleAdmin;
  const visibleGroups = BASE_GROUPS;
  const visibleItems = NAV_ITEMS;
  const currentAdminNav =
    ADMIN_SIDEBAR_ITEMS.find((n) => n.id === adminSection) ?? ADMIN_SIDEBAR_ITEMS[0];
  const currentNav = inAdminConsole
    ? { label: currentAdminNav.label, group: "Admin Console" }
    : visibleItems.find((n) => n.id === activeTab) ??
      NAV_ITEMS.find((n) => n.id === activeTab) ??
      visibleItems[0];
  const anyOutputActive =
    simulatedOutputs.buzzerActive ||
    simulatedOutputs.criticalAlarmActive ||
    simulatedOutputs.warningLedActive;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-slate-100 via-slate-50 to-slate-100 dark:from-[#0B1528] dark:via-[#091224] dark:to-[#060D1A] backdrop-blur-2xl border-r-2 border-slate-300/80 dark:border-cyan-500/30 transition-all shadow-[8px_0_36px_rgba(0,0,0,0.45),2px_0_12px_rgba(6,182,212,0.15)]">
      {/* Brand Area */}
      <div className="flex items-center gap-3 px-5 h-16 border-b-2 border-slate-200 dark:border-cyan-500/25 bg-slate-200/40 dark:bg-[#071022]/90 shrink-0">
        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/25 via-blue-600/20 to-purple-600/25 border border-cyan-400/40 text-cyan-600 dark:text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
          <Shield className="h-5 w-5 drop-shadow-[0_0_6px_rgba(34,211,238,0.6)]" />
          <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-400" />
          </span>
        </div>
        <div className="min-w-0">
          <div className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
            EdgeGuard <span className="text-cyan-600 dark:text-cyan-400">AI</span>
          </div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.8)]" />
            {inAdminConsole ? "Admin Governance" : "Security Operations"}
          </div>
        </div>
      </div>

      {/* Navigation */}
      {inAdminConsole ? (
        <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-2" aria-label="Admin Navigation">
          <div className="px-2 pb-1 text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 flex items-center justify-between">
            <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 dark:bg-cyan-950/60 border border-cyan-500/25">Administration Modules</span>
            <span className="h-[1px] flex-1 ml-2 bg-gradient-to-r from-cyan-500/30 to-transparent" />
          </div>
          {ADMIN_SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isLogoutItem = item.id === "logout";
            const isActive = !isLogoutItem && (adminSection || "overview") === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  if (isLogoutItem) {
                    onLogout();
                  } else {
                    onSelectAdminSection?.(item.id);
                  }
                }}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  isLogoutItem
                    ? "mt-4 text-red-600 dark:text-red-400 hover:bg-red-500/10 border border-transparent"
                    : isActive
                    ? "bg-gradient-to-r from-cyan-500/25 via-blue-600/25 to-purple-600/20 border-2 border-cyan-400 text-cyan-700 dark:text-white shadow-[0_0_20px_rgba(6,182,212,0.35)] font-bold translate-x-1"
                    : "bg-white/60 dark:bg-[#0E1A36]/60 hover:bg-white dark:hover:bg-[#14264F] text-slate-700 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-200 border border-slate-200/70 dark:border-cyan-500/15 hover:border-cyan-400/50 shadow-xs hover:shadow-md hover:translate-x-0.5"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {isActive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.9)] animate-pulse shrink-0" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isLogoutItem
                        ? "text-red-500"
                        : isActive
                        ? "text-cyan-600 dark:text-cyan-300 drop-shadow-[0_0_5px_rgba(34,211,238,0.8)]"
                        : "text-slate-400"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === "alerts" && activeAlertsCount > 0 && (
                  <span
                    className={`font-mono tabular-nums text-[11px] px-2 py-0.5 rounded-full font-bold ${
                      criticalActive
                        ? "bg-red-500/20 text-red-600 dark:text-red-300 border border-red-500/30 animate-pulse"
                        : "bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30"
                    }`}
                  >
                    {activeAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      ) : (
        <nav className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-4" aria-label="Main Navigation">
          {visibleGroups.map((group) => (
            <div key={group} className="space-y-1.5">
              <div className="px-2 pt-1 text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 flex items-center justify-between">
                <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 dark:bg-cyan-950/60 border border-cyan-500/25">{group}</span>
                <span className="h-[1px] flex-1 ml-2 bg-gradient-to-r from-cyan-500/30 to-transparent" />
              </div>
              {visibleItems
                .filter((item) => item.group === group)
                .map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        setMobileOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        isActive
                          ? "bg-gradient-to-r from-cyan-500/25 via-blue-600/25 to-purple-600/20 border-2 border-cyan-400 text-cyan-700 dark:text-white shadow-[0_0_20px_rgba(6,182,212,0.35)] font-bold translate-x-1"
                          : "bg-white/60 dark:bg-[#0E1A36]/60 hover:bg-white dark:hover:bg-[#14264F] text-slate-700 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-200 border border-slate-200/70 dark:border-cyan-500/15 hover:border-cyan-400/50 shadow-xs hover:shadow-md hover:translate-x-0.5"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {isActive && (
                          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.9)] animate-pulse shrink-0" />
                        )}
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive
                              ? "text-cyan-600 dark:text-cyan-300 drop-shadow-[0_0_5px_rgba(34,211,238,0.8)]"
                              : "text-slate-400"
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === "alerts" && activeAlertsCount > 0 && (
                        <span
                          className={`font-mono tabular-nums text-[11px] px-2 py-0.5 rounded-full font-bold ${
                            criticalActive
                              ? "bg-red-500/20 text-red-600 dark:text-red-300 border border-red-500/30 animate-pulse"
                              : "bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30"
                          }`}
                        >
                          {activeAlertsCount}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          ))}
        </nav>
      )}

      {/* Profile & Quick Session Actions Footer */}
      <div className="p-4 border-t-2 border-slate-200 dark:border-cyan-500/25 space-y-3 text-xs shrink-0 bg-slate-100/90 dark:bg-[#070F1E]/95 shadow-inner">
        {currentUser && (
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-slate-800 dark:text-slate-200 min-w-0">
              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-500/30 text-cyan-600 dark:text-cyan-300">
                <User className="h-4 w-4" />
                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 border border-white dark:border-slate-900" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-bold truncate">{currentUser.fullName}</span>
                  {isSingleAdmin && (
                    <span className="shrink-0 px-1.5 py-0.2 rounded text-[9px] font-mono font-extrabold bg-gradient-to-r from-cyan-500/20 to-purple-500/20 text-cyan-600 dark:text-cyan-300 border border-cyan-500/40">
                      ADMIN
                    </span>
                  )}
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {currentUser.email}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onGoHome}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:border-cyan-500/40 hover:text-cyan-600 dark:hover:text-cyan-300 transition-all cursor-pointer whitespace-nowrap text-[11px] font-semibold"
              >
                <Home className="h-3.5 w-3.5 shrink-0" />
                <span>Home</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:border-red-500/40 transition-all cursor-pointer whitespace-nowrap text-[11px] font-semibold"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#030712] dark:text-slate-100 flex transition-colors selection:bg-cyan-500/30 selection:text-cyan-900 dark:selection:text-cyan-200">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 sticky top-0 h-screen z-40">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col relative">
        {/* Futuristic Top Control Bar */}
        <header className="no-print sticky top-0 z-30 bg-white/80 dark:bg-[#040814]/80 backdrop-blur-2xl border-b border-cyan-500/20 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 shadow-[0_4px_25px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_25px_rgba(0,0,0,0.4)]">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 cursor-pointer shrink-0"
              aria-label="Toggle Navigation"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                <span className="truncate">
                  {inAdminConsole ? "EdgeGuard AI Governance" : systemName}
                </span>
                <span aria-hidden="true" className="text-slate-400">&gt;</span>
                <span className="text-cyan-600 dark:text-cyan-400 font-semibold truncate">
                  {currentNav.group}
                </span>
              </div>
              <h1 className="font-display text-base font-extrabold text-slate-900 dark:text-white truncate leading-tight flex items-center gap-2">
                <span>{currentNav.label}</span>
              </h1>
            </div>
          </div>

          {/* Right Status Actions & Telemetry Indicator */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Live WS Telemetry Indicator */}
            <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
              {wsConnected ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-emerald-600 dark:text-emerald-400">TELEMETRY LIVE</span>
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  <span className="text-amber-600 dark:text-amber-400">CONNECTING...</span>
                </>
              )}
            </div>

            {!inAdminConsole && anyOutputActive && (
              <button
                type="button"
                onClick={onSilenceOutputs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/40 hover:bg-red-500/25 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm animate-pulse"
              >
                <VolumeX className="h-3.5 w-3.5" />
                <span>Silence Alarm</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              title={`Switch to ${theme === "dark" ? "Light" : "Dark"} mode`}
              aria-label="Toggle color theme"
              className="inline-flex items-center justify-center h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 hover:border-cyan-500/50 hover:text-cyan-600 dark:hover:text-cyan-300 shadow-xs transition-all cursor-pointer shrink-0"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.6)]" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700" />
              )}
            </button>

            {!inAdminConsole && (
              <button
                type="button"
                onClick={() => onSelectTab("simulator")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-[0_0_15px_rgba(6,182,212,0.35)] transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <ClipboardEdit className="h-3.5 w-3.5" />
                <span>Enter Sensors</span>
              </button>
            )}
          </div>
        </header>

        {/* Active Critical Alert Banner */}
        {!inAdminConsole && criticalActive && (
          <div className="no-print bg-red-500/15 dark:bg-red-950/60 border-b border-red-500/40 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-md">
            <div className="flex items-center gap-2.5 text-xs text-red-900 dark:text-red-200">
              <ShieldAlert className="h-4 w-4 text-red-500 animate-bounce shrink-0" />
              <span>
                Critical security event active · Outputs:{" "}
                <strong className="font-mono text-red-600 dark:text-red-300">
                  {simulatedOutputs.buzzerActive ? "BUZZER ON" : "BUZZER SILENCED"}
                </strong>{" "}
                ·{" "}
                <strong className="font-mono text-amber-600 dark:text-amber-300">
                  {simulatedOutputs.warningLedActive ? "WARNING LED ON" : "LED OFF"}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => (inAdminConsole ? onSelectAdminSection?.("alerts") : onSelectTab("alerts"))}
              className="px-3 py-1 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-500 shadow-xs cursor-pointer whitespace-nowrap"
            >
              Review Incidents
            </button>
          </div>
        )}

        {/* Persistence Notice */}
        {dbStatus && dbStatus.status !== "connected" && (
          <div className="no-print bg-amber-500/15 dark:bg-amber-950/40 border-b border-amber-500/30 px-4 sm:px-6 py-2 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
            <Database className="h-4 w-4 text-amber-500 shrink-0" />
            <span>
              <strong>Service Notice:</strong> Operating in local memory fallback mode while MongoDB Atlas reconnects.
            </span>
          </div>
        )}

        {/* Centered Main Viewport with Ambient Gradient Lighting */}
        <main className="flex-1 p-5 sm:p-7 max-w-7xl w-full mx-auto relative z-10">
          {children}
        </main>
      </div>
    </div>
  );
}

export { Layout };
