import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Info,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Palette,
  Save,
  Shield,
  ShieldCheck,
  Sun,
  User
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { edgeApi, isSingleAdminUser, updateAuthSession } from "../services/api";
import {
  DATE_FORMAT_OPTIONS,
  DEFAULT_USER_PREFERENCES,
  formatDateWithPreferences,
  LANGUAGE_OPTIONS,
  TIMEZONE_OPTIONS
} from "../utils/formatting";
function ToggleSwitch({
  checked,
  disabled,
  label,
  description,
  onChange
}) {
  return <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200/90 dark:border-slate-800/80 bg-slate-50/75 dark:bg-[#090E1A]/85 px-4 py-3.5 transition-colors hover:border-cyan-500/40">
      <div className="min-w-0 space-y-0.5">
        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</div>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{description}</p>
      </div>
      <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer disabled:opacity-50 ${checked ? "bg-cyan-600 dark:bg-cyan-500" : "bg-slate-300 dark:bg-slate-700"}`}
  >
        <span
    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${checked ? "translate-x-5.5" : "translate-x-1"}`}
  />
      </button>
    </div>;
}
function SettingsPage({
  currentUser,
  themePreference,
  onSelectThemePreference,
  onUserUpdated,
  onLogout
}) {
  const isAdmin = isSingleAdminUser(currentUser);
  const initialPrefs = currentUser.preferences ?? DEFAULT_USER_PREFERENCES;
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [email, setEmail] = useState(currentUser.email);
  const [savingProfile, setSavingProfile] = useState(false);
  const [securityMode, setSecurityMode] = useState("change");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState(currentUser.email);
  const [resetRequested, setResetRequested] = useState(false);
  const [resetChallengeCode, setResetChallengeCode] = useState(null);
  const [resetDeliveryInfo, setResetDeliveryInfo] = useState(null);
  const [resetCode, setResetCode] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [requestingReset, setRequestingReset] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [revokingSessions, setRevokingSessions] = useState(false);
  const [prefs, setPrefs] = useState({
    ...initialPrefs,
    theme: themePreference
  });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [feedback, setFeedback] = useState(null);
  useEffect(() => {
    setFullName(currentUser.fullName);
    setEmail(currentUser.email);
    setResetEmail(currentUser.email);
    if (currentUser.preferences) {
      setPrefs({
        ...currentUser.preferences,
        theme: themePreference
      });
    }
  }, [currentUser, themePreference]);
  const timeZoneOptions = useMemo(() => {
    const currentTz = prefs.region.timeZone;
    if (currentTz && !TIMEZONE_OPTIONS.some((t) => t.value === currentTz)) {
      return [{ value: currentTz, label: `${currentTz} (Device Local)` }, ...TIMEZONE_OPTIONS];
    }
    return TIMEZONE_OPTIONS;
  }, [prefs.region.timeZone]);
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setSavingProfile(true);
    try {
      const res = await edgeApi.updateProfile({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase()
      });
      updateAuthSession(res.token, res.user);
      onUserUpdated(res.user);
      setFeedback({ type: "ok", text: res.message || "Account profile updated." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Unable to update profile."
      });
    } finally {
      setSavingProfile(false);
    }
  };
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setSavingPassword(true);
    try {
      const res = await edgeApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword
      });
      updateAuthSession(res.token, res.user);
      onUserUpdated(res.user);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({ type: "ok", text: res.message || "Password updated successfully." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Unable to change password."
      });
    } finally {
      setSavingPassword(false);
    }
  };
  const handleRequestResetCode = async () => {
    setFeedback(null);
    setRequestingReset(true);
    try {
      const res = await edgeApi.requestPasswordResetCode(resetEmail.trim().toLowerCase());
      setResetRequested(true);
      setResetChallengeCode(res.verificationChallenge ?? null);
      setResetDeliveryInfo(res.message);
      setFeedback({ type: "ok", text: res.message });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Unable to send verification code."
      });
    } finally {
      setRequestingReset(false);
    }
  };
  const handleConfirmReset = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setConfirmingReset(true);
    try {
      const res = await edgeApi.confirmPasswordReset({
        code: resetCode.trim(),
        newPassword: resetNewPassword,
        confirmPassword: resetConfirmPassword
      });
      updateAuthSession(res.token, res.user);
      onUserUpdated(res.user);
      setResetRequested(false);
      setResetChallengeCode(null);
      setResetDeliveryInfo(null);
      setResetCode("");
      setResetNewPassword("");
      setResetConfirmPassword("");
      setSecurityMode("change");
      setFeedback({ type: "ok", text: res.message || "Password reset completed." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Unable to reset password."
      });
    } finally {
      setConfirmingReset(false);
    }
  };
  const handleRevokeOtherSessions = async () => {
    setFeedback(null);
    setRevokingSessions(true);
    try {
      const res = await edgeApi.revokeOtherSessions();
      updateAuthSession(res.token, res.user);
      onUserUpdated(res.user);
      setFeedback({ type: "ok", text: res.message });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Unable to sign out other sessions."
      });
    } finally {
      setRevokingSessions(false);
    }
  };
  const persistPreferences = async (patch, successText) => {
    setSavingPrefs(true);
    setFeedback(null);
    try {
      const res = await edgeApi.updateUserPreferences(patch);
      setPrefs(res.preferences);
      updateAuthSession(null, res.user);
      onUserUpdated(res.user);
      setFeedback({ type: "ok", text: successText });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Unable to save preferences."
      });
    } finally {
      setSavingPrefs(false);
    }
  };
  const handleThemeSelect = (nextTheme) => {
    onSelectThemePreference(nextTheme);
    setPrefs((prev) => ({ ...prev, theme: nextTheme }));
    const label = nextTheme === "system" ? "System Default" : nextTheme === "dark" ? "Dark Mode" : "Light Mode";
    void persistPreferences({ theme: nextTheme }, `Appearance updated to ${label}.`);
  };
  const handleNotificationToggle = (key, value) => {
    const nextNotifications = {
      ...prefs.notifications,
      [key]: value
    };
    setPrefs((prev) => ({ ...prev, notifications: nextNotifications }));
    void persistPreferences(
      { notifications: { [key]: value } },
      "Notification preferences saved."
    );
  };
  const handleRegionChange = (key, value) => {
    const nextRegion = {
      ...prefs.region,
      [key]: value
    };
    setPrefs((prev) => ({ ...prev, region: nextRegion }));
    void persistPreferences(
      { region: { [key]: value } },
      "Language & region preferences updated."
    );
  };
  const regionPreview = formatDateWithPreferences(/* @__PURE__ */ new Date(), prefs.region, true);
  return <div className="space-y-6 max-w-6xl mx-auto">
      {
    /* Clean Page Header */
  }
      <section className="edge-animated-border-subtle rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 transition-all duration-300">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            System Settings
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Manage your account profile, security credentials, appearance, notifications, and regional preferences.
          </p>
        </div>
        {savingPrefs && <div className="inline-flex items-center gap-2 text-xs font-medium text-cyan-700 dark:text-cyan-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Saving changes...</span>
          </div>}
      </section>

      {
    /* Unified Feedback Banner */
  }
      {feedback && <div
    role={feedback.type === "err" ? "alert" : "status"}
    className={`rounded-xl px-4 py-3 text-xs sm:text-sm border flex items-center gap-2.5 transition-all ${feedback.type === "ok" ? "bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-200" : "bg-red-50/90 dark:bg-red-950/35 border-red-300 dark:border-red-500/35 text-red-900 dark:text-red-200"}`}
  >
          {feedback.type === "ok" ? <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" /> : <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />}
          <span>{feedback.text}</span>
        </div>}

      {
    /* Balanced 2-Column Enterprise Grid */
  }
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {
    /* 1. Account Settings */
  }
        <section className="edge-animated-border-subtle rounded-2xl p-6 flex flex-col justify-between space-y-5 transition-all duration-300 hover:shadow-md">
          <div className="space-y-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/12 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300">
                <User className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Account Settings
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  View and update your profile details and account summary.
                </p>
              </div>
            </div>

            <form id="account-profile-form" onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Full Name</span>
                <input
    type="text"
    required
    value={fullName}
    onChange={(e) => setFullName(e.target.value)}
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 dark:focus:border-cyan-400 focus:outline-none transition-colors"
  />
              </label>

              <label className="block space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Email Address</span>
                  {isAdmin && <span className="text-[11px] font-medium text-cyan-700 dark:text-cyan-300">
                      Protected Primary Admin Email
                    </span>}
                </div>
                <input
    type="email"
    required
    disabled={isAdmin}
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-65 disabled:cursor-not-allowed focus:border-cyan-600 dark:focus:border-cyan-400 focus:outline-none transition-colors"
  />
              </label>
            </form>

            {
    /* Account Information Summary */
  }
            <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/75 dark:bg-[#080E1B]/80 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Account Role</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-1">
                  {isAdmin ? "Administrator" : "Operator"}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Member Since</div>
                <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200 mt-1">
                  {formatDateWithPreferences(currentUser.createdAt, prefs.region, false)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Last Sign-In</div>
                <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200 mt-1">
                  {formatDateWithPreferences(currentUser.lastLoginAt, prefs.region, false)}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
    type="submit"
    form="account-profile-form"
    disabled={savingProfile}
    className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 dark:bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-white dark:text-slate-950 hover:bg-cyan-700 dark:hover:bg-cyan-400 disabled:opacity-50 transition-colors cursor-pointer"
  >
              {savingProfile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>{savingProfile ? "Saving..." : "Save Profile"}</span>
            </button>
          </div>
        </section>

        {
    /* 2. Security Settings */
  }
        <section className="edge-animated-border-subtle rounded-2xl p-6 flex flex-col justify-between space-y-5 transition-all duration-300 hover:shadow-md">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/12 border border-blue-500/25 text-blue-700 dark:text-blue-300">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Security Settings
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Change or reset your password and manage your active session.
                  </p>
                </div>
              </div>

              <div
    role="tablist"
    aria-label="Password Management Mode"
    className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#080E1B] p-0.5 text-xs"
  >
                <button
    type="button"
    role="tab"
    aria-selected={securityMode === "change"}
    onClick={() => setSecurityMode("change")}
    className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${securityMode === "change" ? "bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"}`}
  >
                  Change Password
                </button>
                <button
    type="button"
    role="tab"
    aria-selected={securityMode === "reset"}
    onClick={() => setSecurityMode("reset")}
    className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${securityMode === "reset" ? "bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"}`}
  >
                  Forgot / Reset
                </button>
              </div>
            </div>

            {securityMode === "change" ? <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-3 text-xs">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="sec-current-pw" className="font-medium text-slate-700 dark:text-slate-300">
                      Current Password
                    </label>
                    <button
    type="button"
    onClick={() => setShowPasswords((v) => !v)}
    className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-cyan-700 dark:text-slate-400 dark:hover:text-cyan-300 cursor-pointer"
  >
                      {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{showPasswords ? "Hide" : "Show"}</span>
                    </button>
                  </div>
                  <input
    id="sec-current-pw"
    type={showPasswords ? "text" : "password"}
    required
    value={currentPassword}
    onChange={(e) => setCurrentPassword(e.target.value)}
    placeholder="Enter current password"
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 dark:focus:border-cyan-400 focus:outline-none"
  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="font-medium text-slate-700 dark:text-slate-300">New Password</span>
                    <input
    type={showPasswords ? "text" : "password"}
    required
    value={newPassword}
    onChange={(e) => setNewPassword(e.target.value)}
    placeholder="Min 8 chars, A-z & 0-9"
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 dark:focus:border-cyan-400 focus:outline-none"
  />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Confirm Password
                    </span>
                    <input
    type={showPasswords ? "text" : "password"}
    required
    value={confirmPassword}
    onChange={(e) => setConfirmPassword(e.target.value)}
    placeholder="Repeat new password"
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 dark:focus:border-cyan-400 focus:outline-none"
  />
                  </label>
                </div>

                <div className="flex justify-end pt-1">
                  <button
    type="submit"
    disabled={savingPassword}
    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 dark:bg-blue-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 dark:hover:bg-blue-400 disabled:opacity-50 transition-colors cursor-pointer"
  >
                    {savingPassword ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3.5 w-3.5" />}
                    <span>{savingPassword ? "Updating..." : "Update Password"}</span>
                  </button>
                </div>
              </form> : <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-end gap-2.5">
                  <label className="flex-1 min-w-[200px] block space-y-1.5">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Registered Account Email
                    </span>
                    <input
    type="email"
    value={resetEmail}
    onChange={(e) => setResetEmail(e.target.value)}
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 dark:focus:border-cyan-400 focus:outline-none"
  />
                  </label>
                  <button
    type="button"
    disabled={requestingReset}
    onClick={() => void handleRequestResetCode()}
    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 dark:bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-white dark:text-slate-950 hover:bg-cyan-700 dark:hover:bg-cyan-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
  >
                    {requestingReset ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                    <span>{resetRequested ? "Resend Code" : "Send Verification Code"}</span>
                  </button>
                </div>

                {resetRequested && <form onSubmit={(e) => void handleConfirmReset(e)} className="space-y-3 pt-1">
                    {resetDeliveryInfo && <div className="rounded-xl border border-cyan-500/30 bg-cyan-50/75 dark:bg-cyan-950/25 px-3.5 py-2.5 text-xs text-cyan-900 dark:text-cyan-200 space-y-1">
                        <div>{resetDeliveryInfo}</div>
                        {resetChallengeCode && <div className="font-mono font-semibold text-cyan-800 dark:text-cyan-300">
                            Verification Code: {resetChallengeCode}
                          </div>}
                      </div>}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <label className="block space-y-1">
                        <span className="font-medium text-slate-700 dark:text-slate-300">6-Digit Code</span>
                        <input
    type="text"
    required
    maxLength={6}
    value={resetCode}
    onChange={(e) => setResetCode(e.target.value)}
    placeholder="123456"
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 focus:outline-none"
  />
                      </label>
                      <label className="block space-y-1">
                        <span className="font-medium text-slate-700 dark:text-slate-300">New Password</span>
                        <input
    type="password"
    required
    value={resetNewPassword}
    onChange={(e) => setResetNewPassword(e.target.value)}
    placeholder="New password"
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 focus:outline-none"
  />
                      </label>
                      <label className="block space-y-1">
                        <span className="font-medium text-slate-700 dark:text-slate-300">Confirm</span>
                        <input
    type="password"
    required
    value={resetConfirmPassword}
    onChange={(e) => setResetConfirmPassword(e.target.value)}
    placeholder="Confirm password"
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 focus:outline-none"
  />
                      </label>
                    </div>

                    <div className="flex justify-end">
                      <button
    type="submit"
    disabled={confirmingReset}
    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 dark:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 hover:bg-emerald-700 dark:hover:bg-emerald-400 disabled:opacity-50 transition-colors cursor-pointer"
  >
                        {confirmingReset ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
                        <span>{confirmingReset ? "Verifying..." : "Verify & Reset Password"}</span>
                      </button>
                    </div>
                  </form>}
              </div>}
          </div>

          {
    /* Account Session Actions & Logout */
  }
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
            <button
    type="button"
    disabled={revokingSessions}
    onClick={() => void handleRevokeOtherSessions()}
    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080E1B] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-cyan-500 transition-colors cursor-pointer"
  >
              {revokingSessions ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Shield className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />}
              <span>Sign Out Other Sessions</span>
            </button>

            <button
    type="button"
    onClick={onLogout}
    className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/30 px-4 py-2 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors cursor-pointer"
  >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </section>

        {
    /* 3. Appearance Settings */
  }
        <section className="edge-animated-border-subtle rounded-2xl p-6 space-y-5 transition-all duration-300 hover:shadow-md">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 border border-violet-500/25 text-violet-700 dark:text-violet-300">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Appearance Settings
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Choose your preferred display theme. Saved automatically across sessions.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {[
    {
      id: "light",
      label: "Light Mode",
      desc: "Bright daytime contrast",
      icon: Sun
    },
    {
      id: "dark",
      label: "Dark Mode",
      desc: "Low-glare command UI",
      icon: Moon
    },
    {
      id: "system",
      label: "System Default",
      desc: "Match device OS theme",
      icon: Monitor
    }
  ].map((opt) => {
    const Icon = opt.icon;
    const active = themePreference === opt.id;
    return <button
      key={opt.id}
      type="button"
      aria-pressed={active}
      onClick={() => handleThemeSelect(opt.id)}
      className={`rounded-xl border p-4 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3 ${active ? "border-cyan-600 dark:border-cyan-400 bg-cyan-50/70 dark:bg-cyan-950/30 ring-2 ring-cyan-500/25" : "border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080E1B]/80 hover:border-cyan-500/45"}`}
    >
                  <div className="flex items-center justify-between">
                    <Icon
      className={`h-5 w-5 ${active ? "text-cyan-700 dark:text-cyan-300" : "text-slate-500 dark:text-slate-400"}`}
    />
                    {active && <CheckCircle2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.desc}
                    </div>
                  </div>
                </button>;
  })}
          </div>
        </section>

        {
    /* 4. Notification Preferences */
  }
        <section className="edge-animated-border-subtle rounded-2xl p-6 space-y-4 transition-all duration-300 hover:shadow-md">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 border border-amber-500/25 text-amber-700 dark:text-amber-300">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Notification Preferences
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Control which real-time security, access, and email notifications are active.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <ToggleSwitch
    checked={prefs.notifications.securityNotifications}
    disabled={savingPrefs}
    label="Security Notifications"
    description="Enable or pause in-app notifications for security events and status updates."
    onChange={(val) => handleNotificationToggle("securityNotifications", val)}
  />
            <ToggleSwitch
    checked={prefs.notifications.accessNotifications}
    disabled={savingPrefs || !prefs.notifications.securityNotifications}
    label="Access Granted & Denied Notifications"
    description="Notify when biometric face verification or QR access checks grant or deny entry."
    onChange={(val) => handleNotificationToggle("accessNotifications", val)}
  />
            <ToggleSwitch
    checked={prefs.notifications.alertNotifications}
    disabled={savingPrefs || !prefs.notifications.securityNotifications}
    label="Alert Notifications"
    description="Show critical alert banners, alert chimes, and automated warning notifications."
    onChange={(val) => handleNotificationToggle("alertNotifications", val)}
  />
            <ToggleSwitch
    checked={prefs.notifications.emailNotifications}
    disabled={savingPrefs}
    label="Email Notifications"
    description={`Send important account and security alert digests to ${currentUser.email}.`}
    onChange={(val) => handleNotificationToggle("emailNotifications", val)}
  />
          </div>
        </section>

        {
    /* 5. Language & Region */
  }
        <section className="edge-animated-border-subtle rounded-2xl p-6 space-y-5 transition-all duration-300 hover:shadow-md">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Language &amp; Region
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Configure display language, date formatting, and your local time zone.
              </p>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <label className="block space-y-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">Language Preference</span>
              <select
    value={prefs.region.language}
    onChange={(e) => handleRegionChange("language", e.target.value)}
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 dark:focus:border-cyan-400 focus:outline-none cursor-pointer"
  >
                {LANGUAGE_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>)}
              </select>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="block space-y-1.5">
                <span className="font-medium text-slate-700 dark:text-slate-300">Date Format</span>
                <select
    value={prefs.region.dateFormat}
    onChange={(e) => handleRegionChange("dateFormat", e.target.value)}
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 dark:focus:border-cyan-400 focus:outline-none cursor-pointer"
  >
                  {DATE_FORMAT_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>)}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="font-medium text-slate-700 dark:text-slate-300">Time Zone</span>
                <select
    value={prefs.region.timeZone}
    onChange={(e) => handleRegionChange("timeZone", e.target.value)}
    className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#080E1B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-600 dark:focus:border-cyan-400 focus:outline-none cursor-pointer"
  >
                  {timeZoneOptions.map((opt) => <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>)}
                </select>
              </label>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/75 dark:bg-[#080E1B]/80 px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Current Format Preview</span>
              <span className="font-mono font-medium text-cyan-700 dark:text-cyan-300">
                {regionPreview}
              </span>
            </div>
          </div>
        </section>

        {
    /* 6. About EdgeGuard AI */
  }
        <section className="edge-animated-border-subtle rounded-2xl p-6 flex flex-col justify-between space-y-5 transition-all duration-300 hover:shadow-md">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 border border-sky-500/25 text-sky-700 dark:text-sky-300">
                <Info className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  About EdgeGuard AI
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Application identity, version, and licensing overview.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/75 dark:bg-[#080E1B]/80 p-3.5">
                <div className="text-slate-500 dark:text-slate-400">Application Name</div>
                <div className="font-display text-sm font-bold text-slate-900 dark:text-white mt-1">
                  EdgeGuard AI
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/75 dark:bg-[#080E1B]/80 p-3.5">
                <div className="text-slate-500 dark:text-slate-400">Application Version</div>
                <div className="font-mono text-sm font-semibold text-cyan-700 dark:text-cyan-300 mt-1">
                  v1.0.0
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/75 dark:bg-[#080E1B]/80 p-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              Dual-layer perimeter sensor fusion and biometric access control platform combining PIR motion, acoustic sound, and vibration analysis with consented facial verification and eye-blink liveness protection.
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>&copy; {(/* @__PURE__ */ new Date()).getFullYear()} EdgeGuard AI. All rights reserved.</span>
          </div>
        </section>
      </div>
    </div>;
}
export {
  SettingsPage
};
