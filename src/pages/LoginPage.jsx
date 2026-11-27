import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  Lock,
  Mail,
  Shield,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { ParticleBackground } from "../components/ParticleBackground";
import { PublicNavbar } from "../components/PublicNavbar";
import { Tilt3DCard } from "../components/Tilt3DCard";
import { edgeApi, saveAuthSession } from "../services/api";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function LoginPage({
  currentUser,
  authNotice,
  theme,
  onToggleTheme,
  onNavigate,
  onAuthSuccess,
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMsg("Please enter your password.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await edgeApi.login({
        email: email.trim().toLowerCase(),
        password,
        rememberMe,
      });
      saveAuthSession(res.token, res.user, rememberMe);
      setSuccessMsg("Authenticated. Launching EdgeGuard AI security cockpit...");
      setTimeout(() => {
        onAuthSuccess(res.user);
      }, 350);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Login failed. Please verify your credentials."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-slate-50 text-slate-900 dark:bg-[#030712] dark:text-slate-100 flex flex-col transition-colors overflow-hidden">
      {/* Ambient Cyber Particles & Grids */}
      <ParticleBackground className="z-0 opacity-60 dark:opacity-80" density={30} />
      <div className="pointer-events-none fixed inset-0 z-0 edge-cyber-grid opacity-35 dark:opacity-50" />

      {/* Top Ambient Glow */}
      <div className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 h-96 w-[700px] bg-gradient-to-tr from-cyan-500/15 via-purple-600/15 to-blue-500/15 blur-3xl -z-10" />

      <PublicNavbar
        currentRoute="/login"
        currentUser={currentUser}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onNavigate={onNavigate}
      />

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/25 via-blue-600/20 to-purple-600/25 border border-cyan-400/40 text-cyan-600 dark:text-cyan-300 shadow-[0_0_30px_rgba(6,182,212,0.3)]">
              <Shield className="h-7 w-7 drop-shadow-[0_0_8px_rgba(34,211,238,0.7)]" />
            </div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Operator Portal Access
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xs mx-auto">
              Authenticate into the EdgeGuard AI Multimodal Security Cockpit.
            </p>
          </div>

          <Tilt3DCard maxTiltDeg={3.5} className="rounded-3xl">
            <form
              onSubmit={(e) => void handleSubmit(e)}
              noValidate
              className="edge-animated-border rounded-3xl p-7 sm:p-8 shadow-[0_25px_60px_rgba(0,0,0,0.5)] space-y-4.5 backdrop-blur-2xl bg-white/80 dark:bg-[#070D1B]/80"
            >
              {authNotice && !errorMsg && !successMsg && (
                <div
                  role="status"
                  className="rounded-xl border border-amber-500/40 bg-amber-500/15 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5 backdrop-blur-md"
                >
                  <AlertCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                  <span>{authNotice}</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/40 bg-red-500/15 p-3.5 text-xs text-red-900 dark:text-red-200 flex items-start gap-2.5 backdrop-blur-md"
                >
                  <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5 backdrop-blur-md"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div className="space-y-1.5 text-xs">
                <label className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-cyan-500" />
                  <span>Operator Email</span>
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@edgeguard.io"
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-500/30 bg-white/70 dark:bg-[#040813]/70 px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                />
              </div>

              <div className="space-y-1.5 text-xs">
                <label
                  htmlFor="login-password"
                  className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <Lock className="h-3.5 w-3.5 text-cyan-500" />
                  <span>Password</span>
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your security password"
                    className="w-full rounded-xl border border-slate-300 dark:border-cyan-500/30 bg-white/70 dark:bg-[#040813]/70 pl-4 pr-11 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded accent-cyan-500 cursor-pointer"
                />
                <span>Remember session for 7 days</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 via-blue-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 px-5 py-3.5 text-sm font-semibold text-white shadow-[0_0_25px_rgba(6,182,212,0.4)] disabled:opacity-50 transition-all cursor-pointer transform hover:-translate-y-0.5"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" />
                    <span>Sign In to Dashboard</span>
                  </>
                )}
              </button>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Need an account?{" "}
                  <button
                    type="button"
                    onClick={() => onNavigate("/register")}
                    className="font-bold text-cyan-600 hover:text-cyan-700 dark:text-cyan-400 dark:hover:text-cyan-300 cursor-pointer"
                  >
                    Register here
                  </button>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate("/")}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer font-medium"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Home</span>
                </button>
              </div>
            </form>
          </Tilt3DCard>
        </div>
      </main>
    </div>
  );
}

export { LoginPage };
