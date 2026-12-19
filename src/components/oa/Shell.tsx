"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ZINC, ZINC_DARK } from "@/lib/oa-theme";
import { LabColors } from "./palette";

type Mode = "system" | "light" | "dark";
const ThemeContext = createContext<{ mode: Mode; dark: boolean; setMode: (m: Mode) => void }>({ mode: "system", dark: true, setMode: () => {} });
const STORE = "oa:theme";
const savedMode = (v: string | null): Mode => (v === "light" || v === "dark" || v === "system" ? v : "system");

const ICONS: Record<Mode, ReactNode> = {
  system: <><rect x="2.5" y="3.5" width="15" height="10" rx="1.5" /><path d="M7 17h6M10 13.5V17" /></>,
  light: <><circle cx="10" cy="10" r="3.4" /><path d="M10 2v1.8M10 16.2V18M2 10h1.8M16.2 10H18M4.3 4.3l1.3 1.3M14.4 14.4l1.3 1.3M4.3 15.7l1.3-1.3M14.4 5.6l1.3-1.3" /></>,
  dark: <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7Z" />,
};
const NAMES: Record<Mode, string> = { system: "System theme", light: "Light theme", dark: "Dark theme" };

/** Critical inline CSS in <head>: zero flashbang for dark-system visitors before scripts or stylesheets load. */
export const OA_THEME_CRITICAL_CSS = `@media (prefers-color-scheme: dark){html:not([data-theme]){background:#09090B;color:#FAFAFA;color-scheme:dark}}`;

/** Runs synchronously before paint: honors saved choice, else follows OS preference immediately. */
export const THEME_SCRIPT = `try{var m=localStorage.getItem("${STORE}");var d=m==="light"?false:m==="dark"?true:matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.dataset.theme=d?"dark":"light"}catch(e){}`;

export function useThemeMode() {
  return useContext(ThemeContext);
}

/** Header switch: system, light or dark; remembered in localStorage. */
export function ThemeToggle() {
  const { mode, setMode } = useContext(ThemeContext);
  return (
    <div className="oa-theme" role="group" aria-label="Color theme">
      {(["system", "light", "dark"] as const).map((m) => (
        <button key={m} type="button" aria-pressed={mode === m} aria-label={NAMES[m]} title={NAMES[m]} onClick={() => setMode(m)}>
          <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[m]}</svg>
        </button>
      ))}
    </div>
  );
}

/** Renders immediately with zero visibility-blocking; CSS tokens handle light/dark from first paint. */
export function Shell({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("system");
  const [systemDark, setSystemDark] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync persisted preference and media query on mount
    setMode(savedMode(localStorage.getItem(STORE)));
    setSystemDark(mq.matches);
    const on = () => setSystemDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const dark = mode === "system" ? systemDark : mode === "dark";
  const theme = useMemo(() => ({
    mode, dark,
    setMode: (next: Mode) => {
      setMode(next);
      try { localStorage.setItem(STORE, next); } catch { /* private mode */ }
      const d = next === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches : next === "dark";
      document.documentElement.dataset.theme = d ? "dark" : "light";
    },
  }), [mode, dark]);
  useEffect(() => {
    // Only overwrite dataset once mounted so SSR default doesn't flash the wrong scheme before mount effect fires.
    if (document.documentElement.dataset.theme) {
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    }
  }, [dark]);
  const preset = dark ? ZINC_DARK : ZINC;
  return (
    <ThemeContext.Provider value={theme}>
      <LabColors.Provider value={preset.labColors ?? {}}>
        <div className="oa-root min-h-screen">{children}</div>
      </LabColors.Provider>
    </ThemeContext.Provider>
  );
}
