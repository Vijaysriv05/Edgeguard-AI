function EmptyState({
  icon: Icon,
  title = "No records available yet",
  description,
  action,
  compact = false
}) {
  return <div
    className={`rounded-xl border border-dashed border-slate-300 dark:border-slate-700/80 bg-slate-50/75 dark:bg-[#090F1D]/70 text-center flex flex-col items-center justify-center ${compact ? "px-4 py-6 gap-2" : "px-6 py-10 gap-3"}`}
  >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-500/25 bg-cyan-500/10 text-cyan-700 dark:text-cyan-400">
        <Icon className="h-5 w-5" />
      </div>
      <div className="space-y-1 max-w-md">
        <div className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          {description}
        </p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>;
}
export {
  EmptyState
};
