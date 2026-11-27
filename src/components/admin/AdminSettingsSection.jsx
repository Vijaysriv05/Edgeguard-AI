import {
  BellRing,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Save,
  Shield,
  Sun,
  User
} from "lucide-react";
import { useEffect, useState } from "react";
import { edgeApi, updateAuthSession } from "../../services/api";
import { DEFAULT_USER_PREFERENCES } from "../../utils/formatting";

function AdminSettingsSection({
  currentUser,
  themePreference,
  onSelectThemePreference,
  onUserUpdated,
  onLogout,
  onNotify
}) {
  const initialPrefs = currentUser?.preferences ?? DEFAULT_USER_PREFERENCES;
  const [fullName, setFullName] = useState(currentUser?.fullName || "");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [revokingSessions, setRevokingSessions] = useState(false);

  const [prefs, setPrefs] = useState({
    ...initialPrefs,
    theme: themePreference || initialPrefs.theme || "dark"
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    setFullName(currentUser?.fullName || "");
    if (currentUser?.preferences) {
      setPrefs({
        ...currentUser.preferences,
        theme: themePreference || currentUser.preferences.theme || "dark"
      });
    }
  }, [currentUser, themePreference]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await edgeApi.updateProfile({
        fullName: fullName.trim(),
        email: currentUser.email
      });
      updateAuthSession(res.token, res.user);
      onUserUpdated(res.user);
      onNotify("success", res.message || "Admin profile updated.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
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
      onNotify("success", res.message || "Administrator password updated.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to update password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRevokeSessions = async () => {
    setRevokingSessions(true);
    try {
      const res = await edgeApi.revokePreviousSessions();
      updateAuthSession(res.token, res.user);
      onUserUpdated(res.user);
      onNotify("success", res.message || "All prior admin sessions revoked.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to revoke sessions.");
    } finally {
      setRevokingSessions(false);
    }
  };

  const handlePersistPreferences = async (patch) => {
    setSavingPrefs(true);
    try {
      const res = await edgeApi.updateUserPreferences(patch);
      updateAuthSession(null, res.user);
      onUserUpdated(res.user);
      onNotify("success", "Administrator preferences saved.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to save preferences.");
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSelectTheme = (mode) => {
    const updated = { ...prefs, theme: mode };
    setPrefs(updated);
    onSelectThemePreference(mode);
    void handlePersistPreferences({ theme: mode });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          Admin Settings
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Manage administrator profile, password security, theme mode, notification preferences, and active sessions.
        </p>
      </div>

      {/* 1. Admin Profile */}
      <form
        onSubmit={(e) => void handleSaveProfile(e)}
        className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <User className="h-4 w-4 text-cyan-500" />
          <span>Admin Profile</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Administrator Display Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Administrator Email
            </label>
            <input
              type="email"
              readOnly
              value={currentUser?.email || ""}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#090E1A]/60 text-slate-500 font-mono"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingProfile ? "Saving..." : "Save Profile"}</span>
          </button>
        </div>
      </form>

      {/* 2. Change Password */}
      <form
        onSubmit={(e) => void handleChangePassword(e)}
        className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Lock className="h-4 w-4 text-cyan-500" />
            <span>Change Password</span>
          </div>
          <button
            type="button"
            onClick={() => setShowPasswords((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
          >
            {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{showPasswords ? "Hide" : "Show"}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Current Password
            </label>
            <input
              type={showPasswords ? "text" : "password"}
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              New Password
            </label>
            <input
              type={showPasswords ? "text" : "password"}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Confirm New Password
            </label>
            <input
              type={showPasswords ? "text" : "password"}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>{savingPassword ? "Updating..." : "Update Password"}</span>
          </button>
        </div>
      </form>

      {/* 3. Theme Mode */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Palette className="h-4 w-4 text-cyan-500" />
          <span>Theme Appearance</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {[
            { id: "light", label: "Light Mode", icon: Sun },
            { id: "dark", label: "Dark Mode", icon: Moon },
            { id: "system", label: "System Default", icon: Monitor }
          ].map((opt) => {
            const Icon = opt.icon;
            const selected = prefs.theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectTheme(opt.id)}
                className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-left font-medium cursor-pointer transition-all ${
                  selected
                    ? "border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300"
                    : "border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090E1A] text-slate-700 dark:text-slate-300"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Notification Preferences */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-6 space-y-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <BellRing className="h-4 w-4 text-cyan-500" />
          <span>Notification Preferences</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {[
            { key: "securityNotifications", label: "Security Event Notifications" },
            { key: "accessNotifications", label: "Access Granted / Denied Alerts" },
            { key: "alertNotifications", label: "Critical Security Alerts" },
            { key: "emailNotifications", label: "Email Notifications" }
          ].map((item) => {
            const checked = Boolean(prefs.notifications?.[item.key]);
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090E1A]"
              >
                <span className="font-medium text-slate-800 dark:text-slate-200">{item.label}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  aria-label={item.label}
                  onClick={() =>
                    setPrefs({
                      ...prefs,
                      notifications: { ...prefs.notifications, [item.key]: !checked }
                    })
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                    checked
                      ? "bg-cyan-600 border-cyan-600"
                      : "bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      checked ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={savingPrefs}
            onClick={() =>
              void handlePersistPreferences({
                theme: prefs.theme,
                notifications: prefs.notifications
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{savingPrefs ? "Saving..." : "Save Notification Preferences"}</span>
          </button>
        </div>
      </div>

      {/* 5. Session Management */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Shield className="h-4 w-4 text-cyan-500" />
              <span>Session Management</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Authenticated administrator session{currentUser?.lastLoginAt ? ` · Last login ${new Date(currentUser.lastLoginAt).toLocaleString()}` : ""}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={revokingSessions}
              onClick={() => void handleRevokeSessions()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-500/35 text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10 cursor-pointer disabled:opacity-50"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>{revokingSessions ? "Revoking..." : "Revoke Prior Sessions"}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-500/35 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { AdminSettingsSection };
