import { useCallback, useEffect, useState } from "react";
const THEME_PREF_STORAGE_KEY = "edgeguard_theme_preference";
const THEME_LEGACY_STORAGE_KEY = "edgeguard_theme_mode";
function resolveSystemTheme() {
  if (typeof window === "undefined" || !window.matchMedia) return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
function resolveThemeFromPref(pref) {
  if (pref === "system") return resolveSystemTheme();
  return pref;
}
function getInitialThemePreference() {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramTheme = params.get("theme");
    if (paramTheme === "light" || paramTheme === "dark" || paramTheme === "system") {
      return paramTheme;
    }
    const storedPref = localStorage.getItem(THEME_PREF_STORAGE_KEY);
    if (storedPref === "light" || storedPref === "dark" || storedPref === "system") {
      return storedPref;
    }
    const legacy = localStorage.getItem(THEME_LEGACY_STORAGE_KEY);
    if (legacy === "light" || legacy === "dark") {
      return legacy;
    }
  } catch {
  }
  return "dark";
}
function useTheme() {
  const [themePreference, setThemePreferenceState] = useState(getInitialThemePreference);
  const [systemTheme, setSystemTheme] = useState(resolveSystemTheme);
  const resolvedTheme = themePreference === "system" ? systemTheme : themePreference;
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e) => {
      setSystemTheme(e.matches ? "dark" : "light");
    };
    setSystemTheme(mq.matches ? "dark" : "light");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const applyTheme = useCallback((pref, resolved) => {
    const root = document.documentElement;
    if (resolved === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(THEME_PREF_STORAGE_KEY, pref);
      localStorage.setItem(THEME_LEGACY_STORAGE_KEY, resolved);
    } catch {
    }
  }, []);
  useEffect(() => {
    applyTheme(themePreference, resolvedTheme);
  }, [themePreference, resolvedTheme, applyTheme]);
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === THEME_PREF_STORAGE_KEY && (e.newValue === "light" || e.newValue === "dark" || e.newValue === "system")) {
        setThemePreferenceState(e.newValue);
      } else if (e.key === THEME_LEGACY_STORAGE_KEY && (e.newValue === "light" || e.newValue === "dark")) {
        setThemePreferenceState(e.newValue);
      }
    };
    const onMessage = (e) => {
      if (e.origin === window.location.origin && e.data && typeof e.data === "object" && e.data.type === "edgeguard:theme") {
        const nextTheme = e.data.theme;
        if (nextTheme === "light" || nextTheme === "dark" || nextTheme === "system") {
          setThemePreferenceState(nextTheme);
        }
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("message", onMessage);
    };
  }, []);
  const setTheme = useCallback((mode) => {
    setThemePreferenceState(mode);
  }, []);
  const setThemePreference = useCallback((pref) => {
    setThemePreferenceState(pref);
  }, []);
  const toggleTheme = useCallback(() => {
    setThemePreferenceState((prev) => resolveThemeFromPref(prev) === "dark" ? "light" : "dark");
  }, []);
  return {
    theme: resolvedTheme,
    themePreference,
    setTheme,
    setThemePreference,
    toggleTheme
  };
}
export {
  useTheme
};
