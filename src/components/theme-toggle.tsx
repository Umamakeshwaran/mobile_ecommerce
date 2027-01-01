"use client";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const flip = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* not remembered in private mode */ }
  };
  return (
    <button type="button" className="icon-btn" aria-label="Switch between light and dark theme" onClick={flip}>
      <Moon className="dark:hidden" /><Sun className="hidden dark:block" />
    </button>
  );
}
