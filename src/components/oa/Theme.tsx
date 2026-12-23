"use client";
import { useEffect } from "react";
import { IconMoon, IconSun } from "@tabler/icons-react";

const STORE = "oa:theme", QUERY = "(prefers-color-scheme: dark)";

/** Runs before paint: the saved choice, else the system's. */
export const THEME_SCRIPT = `try{var m=localStorage.getItem("${STORE}");document.documentElement.dataset.theme=(m==="dark"||m!=="light"&&matchMedia("${QUERY}").matches)?"dark":"light"}catch(e){}`;

/** Light or dark. Picking the system's own theme goes back to following the system. */
export function ThemeToggle() {
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const follow = () => {
      try { if (["light", "dark"].includes(localStorage.getItem(STORE) ?? "")) return; } catch { /* private mode */ }
      document.documentElement.dataset.theme = mq.matches ? "dark" : "light";
    };
    mq.addEventListener("change", follow);
    return () => mq.removeEventListener("change", follow);
  }, []);
  const flip = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { if ((next === "dark") === window.matchMedia(QUERY).matches) localStorage.removeItem(STORE); else localStorage.setItem(STORE, next); } catch { /* private mode */ }
  };
  return (
    <button type="button" className="oa-ibtn oa-theme" onClick={flip} aria-label="Switch between light and dark" title="Light or dark">
      <IconMoon size={18} stroke={1.6} aria-hidden="true" /><IconSun size={18} stroke={1.6} aria-hidden="true" />
    </button>
  );
}
