import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Shield,
  User,
  UserPlus,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ParticleBackground } from "../components/ParticleBackground";
import { PublicNavbar } from "../components/PublicNavbar";
import { Tilt3DCard } from "../components/Tilt3DCard";
import { edgeApi, saveAuthSession } from "../services/api";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function RegisterPage({
  currentUser,
  theme,
  onToggleTheme,
  onNavigate,
  onAuthSuccess,
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const passwordChecks = useMemo(() => {
    return {
      minLength: password.length >= 8,
      hasUpper: /[A-Z]/.test(password),
      hasLower: /[a-z]/.test(password),
      hasNumber: /[0-9]/.test(password),
    };
  }, [password]);

  const strengthCount = Object.values(passwordChecks).filter(Boolean).length;
  const isPasswordStrong = strengthCount === 4;

  const validate = () => {
    if (fullName.trim().length < 2) {
      return "Please enter your full name (at least 2 characters).";
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      return "Please enter a valid email address.";
    }
    if (!isPasswordStrong) {
      return "Password must be at least 8 characters and include uppercase, lowercase, and a number.";
    }
    if (password !== confirmPassword) {
      return "Password and Confirm Password do not match.";
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const clientError = validate();
    if (clientError) {
      setErrorMsg(clientError);
      return;
    }
    setSubmitting(true);
    try {
      const res = await edgeApi.register({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
      });
      saveAuthSession(res.token, res.user, false);
      setSuccessMsg("Account created in MongoDB Atlas. Redirecting to your dashboard...");
      setTimeout(() => {
        onAuthSuccess(res.user);
      }, 450);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to complete registration. Please try again."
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
        currentRoute="/register"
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
              Create Operator Account
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xs mx-auto">
              Join the EdgeGuard AI platform for real-time sensor fusion &amp; biometric access.
            </p>
          </div>

          <Tilt3DCard maxTiltDeg={3.5} className="rounded-3xl">
            <form
              onSubmit={(e) => void handleSubmit(e)}
              noValidate
              className="edge-animated-border rounded-3xl p-7 sm:p-8 shadow-[0_25px_60px_rgba(0,0,0,0.5)] space-y-4 backdrop-blur-2xl bg-white/80 dark:bg-[#070D1B]/80"
            >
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
                  <User className="h-3.5 w-3.5 text-cyan-500" />
                  <span>Full Name</span>
                </label>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Vijay Sri"
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-500/30 bg-white/70 dark:bg-[#040813]/70 px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                />
              </div>

              <div className="space-y-1.5 text-xs">
                <label className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-cyan-500" />
                  <span>Email Address</span>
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
                  htmlFor="register-password"
                  className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <Lock className="h-3.5 w-3.5 text-cyan-500" />
                  <span>Password</span>
                </label>
                <div className="relative">
                  <input
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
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

                {/* Password Strength Meter */}
                <div className="pt-1.5 space-y-1.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        className={`h-1.5 rounded-full transition-all ${
                          strengthCount >= level
                            ? strengthCount === 4
                              ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"
                              : strengthCount >= 2
                              ? "bg-amber-500"
                              : "bg-red-500"
                            : "bg-slate-200 dark:bg-slate-800"
                        }`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className={passwordChecks.minLength ? "text-emerald-500 font-semibold" : ""}>
                      &bull; 8+ characters
                    </span>
                    <span className={passwordChecks.hasUpper ? "text-emerald-500 font-semibold" : ""}>
                      &bull; Uppercase letter
                    </span>
                    <span className={passwordChecks.hasLower ? "text-emerald-500 font-semibold" : ""}>
                      &bull; Lowercase letter
                    </span>
                    <span className={passwordChecks.hasNumber ? "text-emerald-500 font-semibold" : ""}>
                      &bull; At least one number
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <label
                  htmlFor="register-confirm-password"
                  className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <Lock className="h-3.5 w-3.5 text-cyan-500" />
                  <span>Confirm Password</span>
                </label>
                <div className="relative">
                  <input
                    id="register-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full rounded-xl border border-slate-300 dark:border-cyan-500/30 bg-white/70 dark:bg-[#040813]/70 pl-4 pr-11 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 via-blue-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 px-5 py-3.5 text-sm font-semibold text-white shadow-[0_0_25px_rgba(6,182,212,0.4)] disabled:opacity-50 transition-all cursor-pointer transform hover:-translate-y-0.5"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating Operator Account...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>Create Operator Account</span>
                  </>
                )}
              </button>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Already registered?{" "}
                  <button
                    type="button"
                    onClick={() => onNavigate("/login")}
                    className="font-bold text-cyan-600 hover:text-cyan-700 dark:text-cyan-400 dark:hover:text-cyan-300 cursor-pointer"
                  >
                    Sign in here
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

export { RegisterPage };
