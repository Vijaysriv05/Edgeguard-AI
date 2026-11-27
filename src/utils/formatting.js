const DEFAULT_USER_PREFERENCES = {
  theme: "dark",
  notifications: {
    securityNotifications: true,
    accessNotifications: true,
    alertNotifications: true,
    emailNotifications: false
  },
  region: {
    language: "en-US",
    dateFormat: "YYYY-MM-DD",
    timeZone: typeof Intl !== "undefined" && Intl.DateTimeFormat().resolvedOptions().timeZone ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC"
  }
};
const LANGUAGE_OPTIONS = [
  { value: "en-US", label: "English (United States)" },
  { value: "en-GB", label: "English (United Kingdom)" },
  { value: "ta-IN", label: "Tamil (India)" },
  { value: "hi-IN", label: "Hindi (India)" },
  { value: "es-ES", label: "Spanish (Español)" },
  { value: "fr-FR", label: "French (Français)" },
  { value: "de-DE", label: "German (Deutsch)" }
];
const DATE_FORMAT_OPTIONS = [
  { value: "YYYY-MM-DD", label: "YYYY-MM-DD (2026-11-17)" },
  { value: "DD/MM/YYYY", label: "DD/MM/YYYY (17/11/2026)" },
  { value: "MM/DD/YYYY", label: "MM/DD/YYYY (11/17/2026)" }
];
const TIMEZONE_OPTIONS = [
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST, UTC+05:30)" },
  { value: "America/New_York", label: "America/New_York (ET)" },
  { value: "America/Chicago", label: "America/Chicago (CT)" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles (PT)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "Europe/Berlin", label: "Europe/Berlin (CET/CEST)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (JST)" },
  { value: "Australia/Sydney", label: "Australia/Sydney (AEST)" }
];
function formatDateWithPreferences(input, region, includeTime = true) {
  if (!input) return "—";
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "—";
  const dateFormat = region?.dateFormat ?? "YYYY-MM-DD";
  const timeZone = region?.timeZone || "UTC";
  const language = region?.language || "en-US";
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: language === "en-US"
    }).formatToParts(date);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const yyyy = map.year || String(date.getUTCFullYear());
    const mm = map.month || "01";
    const dd = map.day || "01";
    let formattedDate = `${yyyy}-${mm}-${dd}`;
    if (dateFormat === "DD/MM/YYYY") formattedDate = `${dd}/${mm}/${yyyy}`;
    else if (dateFormat === "MM/DD/YYYY") formattedDate = `${mm}/${dd}/${yyyy}`;
    if (!includeTime) return formattedDate;
    const timePart = new Intl.DateTimeFormat(language, {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    }).format(date);
    return `${formattedDate} · ${timePart}`;
  } catch {
    return date.toISOString().slice(0, includeTime ? 19 : 10).replace("T", " ");
  }
}
export {
  DATE_FORMAT_OPTIONS,
  DEFAULT_USER_PREFERENCES,
  LANGUAGE_OPTIONS,
  TIMEZONE_OPTIONS,
  formatDateWithPreferences
};
