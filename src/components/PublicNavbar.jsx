import { Menu, Moon, Shield, Sparkles, Sun, X } from "lucide-react";
import { useState } from "react";
import { isSingleAdminUser } from "../services/api";

const SECTION_LINKS = [
  { label: "Home", hash: "home" },
  { label: "Capabilities", hash: "features" },
  { label: "Pipeline", hash: "how-it-works" },
  { label: "Architecture", hash: "about" },
  { label: "Mobile QR", hash: "qr-scanner" },
  { label: "Contact", hash: "contact" },
];

function PublicNavbar({
  currentRoute,
  currentUser,
  theme,
  onToggleTheme,
  onNavigate,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSectionClick = (hash) => {
    setMobileOpen(false);
    if (currentRoute !== "/") {
      onNavigate("/", hash);
      return;
    }
    const target = document.getElementById(hash);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-cyan-500/20 bg-white/70 dark:bg-[#050915]/75 backdrop-blur-2xl transition-all shadow-[0_4px_30px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.45)]">
      {/* Top subtle iridescent glow line */}
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-cyan-400 via-purple-500 to-transparent opacity-80" />

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark with 3D Holographic Badge */}
        <button
          type="button"
          onClick={() => handleSectionClick("home")}
          className="group flex items-center gap-3 text-left cursor-pointer shrink-0 transition-transform duration-200 hover:scale-[1.02]"
        >
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/25 via-blue-600/25 to-purple-600/30 border border-cyan-400/40 text-cyan-600 dark:text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.3)] group-hover:shadow-[0_0_25px_rgba(6,182,212,0.55)] transition-all">
            <Shield className="h-5 w-5 drop-shadow-[0_0_6px_rgba(34,211,238,0.7)]" />
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500" />
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                EdgeGuard <span className="text-cyan-600 dark:text-cyan-400">AI</span>
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold tracking-wide bg-cyan-500/10 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                v2.0 ACTIVE
              </span>
            </div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Multimodal Sensor Fusion
            </div>
          </div>
        </button>

        {/* Zone 2: Desktop Nav Links */}
        <nav
          className="hidden md:flex items-center gap-1 lg:gap-2 px-3 py-1.5 rounded-full bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-cyan-500/20 backdrop-blur-md"
          aria-label="Public Navigation"
        >
          {SECTION_LINKS.map((item) => (
            <button
              key={item.hash}
              type="button"
              onClick={() => handleSectionClick(item.hash)}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium text-slate-700 hover:text-cyan-600 dark:text-slate-200 dark:hover:text-cyan-300 hover:bg-white dark:hover:bg-slate-800/70 transition-all cursor-pointer whitespace-nowrap"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Theme Switch & Primary Actions */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-slate-700 hover:border-cyan-400/50 hover:text-cyan-600 dark:text-slate-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300 shadow-sm transition-all cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.6)]" />
            ) : (
              <Moon className="h-4 w-4 text-cyan-700" />
            )}
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={() => onNavigate(isSingleAdminUser(currentUser) ? "/admin" : "/dashboard")}
              className="relative group overflow-hidden px-5 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 via-blue-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 shadow-[0_0_20px_rgba(6,182,212,0.35)] transition-all cursor-pointer"
            >
              <span className="relative z-10 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isSingleAdminUser(currentUser) ? "Admin Console" : "Open Dashboard"}</span>
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate("/login")}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  currentRoute === "/login"
                    ? "bg-cyan-500/15 text-cyan-700 border border-cyan-500/50 dark:text-cyan-300"
                    : "text-slate-700 border border-slate-200 bg-white/70 hover:border-cyan-400 dark:text-slate-200 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-cyan-500/50"
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => onNavigate("/register")}
                className="relative px-5 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-[0_0_15px_rgba(6,182,212,0.35)] hover:shadow-[0_0_25px_rgba(6,182,212,0.55)] transition-all cursor-pointer"
              >
                Get Started
              </button>
            </>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="md:hidden flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-cyan-700" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 cursor-pointer"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-cyan-500/20 bg-white/95 dark:bg-[#070D1B]/95 backdrop-blur-2xl px-5 py-5 space-y-4 shadow-xl">
          <nav className="flex flex-col space-y-1" aria-label="Mobile Navigation">
            {SECTION_LINKS.map((item) => (
              <button
                key={item.hash}
                type="button"
                onClick={() => handleSectionClick(item.hash)}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:text-cyan-600 hover:bg-cyan-500/10 dark:text-slate-200 dark:hover:text-cyan-300 dark:hover:bg-cyan-500/10 transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </nav>
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2.5">
            {currentUser ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onNavigate(isSingleAdminUser(currentUser) ? "/admin" : "/dashboard");
                }}
                className="col-span-2 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 cursor-pointer"
              >
                {isSingleAdminUser(currentUser) ? "Admin Console" : "Open Dashboard"}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate("/login");
                  }}
                  className="py-2.5 rounded-xl text-xs font-medium text-slate-700 border border-slate-200 dark:text-slate-200 dark:border-slate-800 cursor-pointer"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate("/register");
                  }}
                  className="py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 cursor-pointer"
                >
                  Register
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export { PublicNavbar };
