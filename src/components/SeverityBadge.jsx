import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  PowerOff,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";

function SeverityIndicator({ classification, compact = false }) {
  const map = {
    Normal: {
      text: "text-emerald-700 dark:text-emerald-300",
      border: "border-emerald-500/35",
      bg: "bg-emerald-500/10 dark:bg-emerald-500/15 shadow-[0_0_12px_rgba(16,185,129,0.15)]",
      Icon: CheckCircle2,
      label: "Normal",
    },
    Safe: {
      text: "text-emerald-700 dark:text-emerald-300",
      border: "border-emerald-500/35",
      bg: "bg-emerald-500/10 dark:bg-emerald-500/15 shadow-[0_0_12px_rgba(16,185,129,0.15)]",
      Icon: CheckCircle2,
      label: "Safe",
    },
    Nominal: {
      text: "text-emerald-700 dark:text-emerald-300",
      border: "border-emerald-500/35",
      bg: "bg-emerald-500/10 dark:bg-emerald-500/15 shadow-[0_0_12px_rgba(16,185,129,0.15)]",
      Icon: CheckCircle2,
      label: "Nominal",
    },
    Passed: {
      text: "text-emerald-700 dark:text-emerald-300",
      border: "border-emerald-500/35",
      bg: "bg-emerald-500/10 dark:bg-emerald-500/15 shadow-[0_0_12px_rgba(16,185,129,0.15)]",
      Icon: CheckCircle2,
      label: "Passed",
    },
    "Access Granted": {
      text: "text-emerald-700 dark:text-emerald-300",
      border: "border-emerald-500/40",
      bg: "bg-emerald-500/15 shadow-[0_0_15px_rgba(16,185,129,0.25)]",
      Icon: ShieldCheck,
      label: "Access Granted",
    },
    "Low Risk": {
      text: "text-sky-700 dark:text-sky-300",
      border: "border-sky-500/35",
      bg: "bg-sky-500/10 dark:bg-sky-500/15 shadow-[0_0_12px_rgba(56,189,248,0.15)]",
      Icon: Info,
      label: "Low Risk",
    },
    Elevated: {
      text: "text-sky-700 dark:text-sky-300",
      border: "border-sky-500/35",
      bg: "bg-sky-500/10 dark:bg-sky-500/15 shadow-[0_0_12px_rgba(56,189,248,0.15)]",
      Icon: Info,
      label: "Elevated",
    },
    Warning: {
      text: "text-amber-700 dark:text-amber-300",
      border: "border-amber-500/35",
      bg: "bg-amber-500/10 dark:bg-amber-500/15 shadow-[0_0_12px_rgba(245,158,11,0.2)]",
      Icon: AlertTriangle,
      label: "Warning",
    },
    Suspicious: {
      text: "text-amber-700 dark:text-amber-300",
      border: "border-amber-500/35",
      bg: "bg-amber-500/10 dark:bg-amber-500/15 shadow-[0_0_12px_rgba(245,158,11,0.2)]",
      Icon: AlertTriangle,
      label: "Suspicious",
    },
    "Manual Verification Required": {
      text: "text-amber-700 dark:text-amber-300",
      border: "border-amber-500/40",
      bg: "bg-amber-500/15 shadow-[0_0_15px_rgba(245,158,11,0.25)]",
      Icon: AlertTriangle,
      label: "Manual Verification Required",
    },
    "Unable to determine": {
      text: "text-amber-700 dark:text-amber-300",
      border: "border-amber-500/35",
      bg: "bg-amber-500/10 dark:bg-amber-500/15 shadow-[0_0_12px_rgba(245,158,11,0.15)]",
      Icon: HelpCircle,
      label: "Unable to determine",
    },
    Critical: {
      text: "text-red-700 dark:text-red-300",
      border: "border-red-500/40",
      bg: "bg-red-500/15 shadow-[0_0_15px_rgba(239,68,68,0.25)]",
      Icon: ShieldAlert,
      label: "Critical",
    },
    Failed: {
      text: "text-red-700 dark:text-red-300",
      border: "border-red-500/40",
      bg: "bg-red-500/15 shadow-[0_0_15px_rgba(239,68,68,0.25)]",
      Icon: ShieldOff,
      label: "Failed",
    },
    "Access Denied": {
      text: "text-red-700 dark:text-red-300",
      border: "border-red-500/45",
      bg: "bg-red-500/15 shadow-[0_0_15px_rgba(239,68,68,0.3)]",
      Icon: ShieldOff,
      label: "Access Denied",
    },
    Offline: {
      text: "text-slate-600 dark:text-slate-400",
      border: "border-slate-300 dark:border-slate-700",
      bg: "bg-slate-100 dark:bg-slate-800/60",
      Icon: PowerOff,
      label: "Offline",
    },
  };
  const cfg = map[classification] ?? map.Normal;
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${cfg.border} ${cfg.bg} ${cfg.text} ${
        compact ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs"
      } font-semibold whitespace-nowrap shrink-0 backdrop-blur-md`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

function scoreColorClass(score) {
  if (score <= 24) return "text-emerald-600 dark:text-emerald-400";
  if (score <= 49) return "text-cyan-600 dark:text-cyan-400";
  if (score <= 74) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

function scoreStrokeHex(score) {
  if (score <= 24) return "#10B981";
  if (score <= 49) return "#06B6D4";
  if (score <= 74) return "#F59E0B";
  return "#EF4444";
}

export { SeverityIndicator, scoreColorClass, scoreStrokeHex };
