"use client";

import { useEffect, useRef } from "react";

type Theme = "system" | "light" | "dark";

export function ThemeControl() {
  const selectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("novara-theme");
      if ((stored === "light" || stored === "dark" || stored === "system") && selectRef.current) {
        selectRef.current.value = stored;
      }
    } catch {
      // System appearance remains the default when storage is unavailable.
    }
  }, []);

  function changeTheme(value: string) {
    if (value !== "system" && value !== "light" && value !== "dark") return;
    document.documentElement.dataset.theme = value as Theme;
    try {
      window.localStorage.setItem("novara-theme", value);
    } catch {
      // The current page still adopts the selected theme if storage is unavailable.
    }
  }

  return (
    <label className="theme-control">
      <span>Appearance</span>
      <select ref={selectRef} aria-label="Appearance" defaultValue="system" onChange={(event) => changeTheme(event.target.value)}>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
