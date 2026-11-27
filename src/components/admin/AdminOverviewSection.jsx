import {
  Activity,
  AlertTriangle,
  BellRing,
  Cpu,
  ExternalLink,
  Mail,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Wifi,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Tilt3DCard } from "../Tilt3DCard";

function EmptyChartBox({ message }) {
  return (
    <div className="h-56 flex flex-col items-center justify-center text-center px-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-slate-50/50 dark:bg-[#070D1B]/40">
      <Activity className="h-6 w-6 text-slate-400 mb-2" />
      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{message}</p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
        Genuine MongoDB Atlas records will populate this chart automatically.
      </p>
    </div>
  );
}

function AdminOverviewSection({ overview, loading, onRefresh, onSelectSection }) {
  const [inquiries, setInquiries] = useState([]);

  useEffect(() => {
    fetch("/api/contact")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.inquiries)) {
          setInquiries(data.inquiries);
        }
      })
      .catch(() => void 0);
  }, []);

  const users = overview?.usersSummary || {};
  const devices = overview?.devicesSummary || {};
  const telemetry = overview?.telemetrySummary || {};
  const charts = overview?.charts || {};
  const recentIncidents = overview?.recentIncidents || [];
  const recentAdminActivities = overview?.recentAdminActivities || [];

  const kpis = [
    {
      label: "Total Registered Users",
      value: users.totalUsers ?? 0,
      sub: `${users.inactiveUsers ?? 0} suspended · ${users.recentLogins24h ?? 0} logins (24h)`,
      icon: Users,
      tone: "text-cyan-600 dark:text-cyan-400",
      target: "users",
      border: "border-cyan-500/30",
      glow: "shadow-[0_8px_30px_rgba(6,182,212,0.12)]",
      gradient: "from-cyan-500/10 via-cyan-500/5 to-transparent",
    },
    {
      label: "Active Users",
      value: users.activeUsers ?? 0,
      sub: `${users.totalUsers ? Math.round(((users.activeUsers ?? 0) / users.totalUsers) * 100) : 0}% of accounts active`,
      icon: UserCheck,
      tone: "text-emerald-600 dark:text-emerald-400",
      target: "users",
      border: "border-emerald-500/30",
      glow: "shadow-[0_8px_30px_rgba(16,185,129,0.12)]",
      gradient: "from-emerald-500/10 via-emerald-500/5 to-transparent",
    },
    {
      label: "Total Perimeter Devices",
      value: devices.totalDevices ?? 0,
      sub: "Enrolled hardware edge nodes",
      icon: Cpu,
      tone: "text-indigo-600 dark:text-indigo-400",
      target: "devices",
      border: "border-indigo-500/30",
      glow: "shadow-[0_8px_30px_rgba(99,102,241,0.12)]",
      gradient: "from-indigo-500/10 via-indigo-500/5 to-transparent",
    },
    {
      label: "Online / Offline Nodes",
      value: `${devices.onlineDevices ?? 0} / ${devices.offlineDevices ?? 0}`,
      sub: `${devices.onlineDevices ?? 0} Online · ${devices.offlineDevices ?? 0} Offline`,
      icon: Wifi,
      tone:
        (devices.offlineDevices ?? 0) > 0
          ? "text-amber-600 dark:text-amber-400"
          : "text-emerald-600 dark:text-emerald-400",
      target: "devices",
      border: "border-purple-500/30",
      glow: "shadow-[0_8px_30px_rgba(168,85,247,0.12)]",
      gradient: "from-purple-500/10 via-purple-500/5 to-transparent",
    },
    {
      label: "Total Security Alerts",
      value: telemetry.totalAlerts ?? 0,
      sub: `${telemetry.activeAlerts ?? 0} unresolved in triage`,
      icon: BellRing,
      tone: "text-amber-600 dark:text-amber-400",
      target: "alerts",
      border: "border-amber-500/30",
      glow: "shadow-[0_8px_30px_rgba(245,158,11,0.12)]",
      gradient: "from-amber-500/10 via-amber-500/5 to-transparent",
    },
    {
      label: "Critical Alerts",
      value: telemetry.criticalAlertsTotal ?? 0,
      sub: `${telemetry.criticalAlerts ?? 0} active critical incidents`,
      icon: ShieldAlert,
      tone:
        (telemetry.criticalAlerts ?? 0) > 0
          ? "text-red-600 dark:text-red-400"
          : "text-slate-600 dark:text-slate-400",
      target: "alerts",
      border: "border-red-500/30",
      glow: "shadow-[0_8px_30px_rgba(239,68,68,0.12)]",
      gradient: "from-red-500/10 via-red-500/5 to-transparent",
    },
  ];

  const regTrend = charts.userRegistrationTrend || [];
  const alertTrend = charts.securityAlertTrend || [];
  const deviceDist = charts.deviceStatusDistribution || [];
  const accessDist = charts.accessDecisionBreakdown || [];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold tracking-widest text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border border-cyan-500/25 uppercase">
            <Zap className="h-3.5 w-3.5" />
            Governance Command
          </div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            Admin Governance Overview
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Centralized platform administration across users, devices, security alerts, and access governance.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-slate-300 dark:border-cyan-500/30 bg-white/80 dark:bg-[#070D1B]/80 text-slate-700 dark:text-slate-200 hover:border-cyan-500 hover:text-cyan-600 dark:hover:text-cyan-300 backdrop-blur-md shadow-sm transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh Cockpit</span>
        </button>
      </div>

      {/* KPI Cards Grid with 3D Tilt */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <Tilt3DCard key={item.label} maxTiltDeg={4} className="h-full rounded-3xl">
              <button
                type="button"
                onClick={() => onSelectSection(item.target)}
                className={`w-full text-left h-full rounded-3xl p-5.5 border ${item.border} ${item.glow} bg-white/85 dark:bg-[#070D1B]/85 bg-gradient-to-br ${item.gradient} backdrop-blur-2xl transition-all cursor-pointer flex flex-col justify-between`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    {item.label}
                  </span>
                  <div className={`p-2.5 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 ${item.tone}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-4 font-mono tabular-nums text-3xl font-black text-slate-900 dark:text-white drop-shadow-[0_0_12px_rgba(6,182,212,0.2)]">
                  {item.value}
                </div>
                <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {item.sub}
                </div>
              </button>
            </Tilt3DCard>
          );
        })}
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                User Registration Trends
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registered operator and administrator accounts over time
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-cyan-600 dark:text-cyan-400 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20">
              {users.totalUsers ?? 0} total
            </span>
          </div>
          {regTrend.length === 0 ? (
            <EmptyChartBox message="No user registration trend data available yet." />
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={regTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="adminRegGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(7, 13, 27, 0.95)",
                      borderColor: "rgba(6, 182, 212, 0.3)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#F1F5F9",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name="Registrations"
                    stroke="#06B6D4"
                    strokeWidth={2.5}
                    fill="url(#adminRegGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Security Alert Trends
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Alerts categorized by severity level across timeline
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20">
              {telemetry.totalAlerts ?? 0} total
            </span>
          </div>
          {alertTrend.length === 0 ? (
            <EmptyChartBox message="No security alert records available yet." />
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={alertTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(7, 13, 27, 0.95)",
                      borderColor: "rgba(6, 182, 212, 0.3)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#F1F5F9",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "6px" }} />
                  <Bar dataKey="critical" stackId="a" name="Critical" fill="#EF4444" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="high" stackId="a" name="High" fill="#F59E0B" />
                  <Bar dataKey="medium" stackId="a" name="Medium" fill="#3B82F6" />
                  <Bar dataKey="low" stackId="a" name="Low" fill="#64748B" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Secondary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <div className="mb-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Device Fleet Status
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Registered hardware online vs offline connectivity
            </p>
          </div>
          {deviceDist.length === 0 ? (
            <EmptyChartBox message="No registered devices found yet." />
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deviceDist}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={4}
                  >
                    {deviceDist.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(7, 13, 27, 0.95)",
                      borderColor: "rgba(6, 182, 212, 0.3)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#F1F5F9",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <div className="mb-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Access Decisions Breakdown
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Platform-wide verification decisions across recorded attempts
            </p>
          </div>
          {accessDist.length === 0 ? (
            <EmptyChartBox message="No access verification attempts recorded yet." />
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={accessDist}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={4}
                  >
                    {accessDist.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(7, 13, 27, 0.95)",
                      borderColor: "rgba(6, 182, 212, 0.3)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#F1F5F9",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Incidents & Administrative Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4.5 w-4.5 text-amber-500" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Recent Security Incidents
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectSection("alerts")}
              className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              View All Alerts
            </button>
          </div>
          {recentIncidents.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No security incidents recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {recentIncidents.map((inc) => (
                <div key={inc.id} className="py-3.5 flex items-start justify-between gap-3 text-xs group hover:bg-cyan-500/5 px-2 rounded-xl transition-colors">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">
                      {inc.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono truncate">
                      {inc.eventCode} · {inc.deviceId} · {inc.zone}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <div
                      className={`font-mono text-[11px] font-bold ${
                        inc.severity === "Critical"
                          ? "text-red-500"
                          : inc.severity === "High"
                          ? "text-amber-500"
                          : "text-slate-500"
                      }`}
                    >
                      {inc.severity} · {inc.incidentStatus}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                      {new Date(inc.timestamp).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4.5 w-4.5 text-cyan-500" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Recent Governance Logs
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectSection("logs")}
              className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              View Activity Logs
            </button>
          </div>
          {recentAdminActivities.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No administrative actions recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {recentAdminActivities.map((log) => (
                <div key={log.id} className="py-3.5 flex items-start justify-between gap-3 text-xs group hover:bg-cyan-500/5 px-2 rounded-xl transition-colors">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">
                      {log.details}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono truncate">
                      {log.logCode} · {log.actionType} · {log.actorEmail}
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono tabular-nums shrink-0 text-right">
                    {new Date(log.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Landing Page Inquiries & Leads Section */}
      <div className="mt-8 rounded-3xl border border-cyan-500/20 bg-white/80 dark:bg-[#070D1B]/80 backdrop-blur-2xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
              <Mail className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Landing Page Visitor Inquiries</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 font-semibold border border-cyan-500/30">
                  {inquiries.length} received
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Messages submitted through the public portal contact form (synced with MongoDB Atlas &amp; local storage).
              </p>
            </div>
          </div>
          <a
            href="https://mail.google.com/mail/?view=cm&fs=1&to=vijaysrivenkat2105@gmail.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-cyan-600 dark:text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 transition-colors"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Open Admin Gmail</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {inquiries.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
            <MessageSquare className="h-8 w-8 text-slate-400 mx-auto mb-2 opacity-50" />
            <p className="font-semibold">No inquiries submitted yet.</p>
            <p className="text-[11px] mt-1">Visitors who submit the Contact form on the landing page will appear here instantly.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
            {inquiries.map((inq) => (
              <div key={inq.id || inq._id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 text-xs group hover:bg-cyan-500/5 px-3 rounded-xl transition-colors">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {inq.name}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-cyan-600 dark:text-cyan-400 font-mono text-[11px]">
                      {inq.email}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 text-xs leading-relaxed whitespace-pre-wrap bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-lg border border-slate-200/60 dark:border-slate-800/60">
                    {inq.message}
                  </p>
                  <div className="text-[10px] text-slate-400 font-mono">
                    Received: {inq.createdAt ? new Date(inq.createdAt).toLocaleString() : "Recently"}
                  </div>
                </div>
                <div className="shrink-0 flex sm:flex-col items-center sm:items-end gap-2">
                  <a
                    href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(inq.email)}&su=${encodeURIComponent("Re: EdgeGuard AI Security Inquiry")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white shadow-sm transition-all"
                  >
                    <Mail className="h-3 w-3" />
                    <span>Reply via Gmail</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export { AdminOverviewSection };
