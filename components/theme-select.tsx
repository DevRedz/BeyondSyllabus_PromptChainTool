"use client";

import { useEffect, useRef } from "react";

type Theme = "system" | "light" | "dark";

export default function ThemeSelect() {
  const select = useRef<HTMLSelectElement>(null);

  // Show the saved choice; the server always renders "system".
  useEffect(() => {
    if (select.current) select.current.value = document.documentElement.dataset.theme ?? "system";
  }, []);

  function choose(next: Theme) {
    if (next === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
  }

  return (
    <label className="theme">
      Theme
      <select ref={select} defaultValue="system"onChange={(event) => choose(event.target.value as Theme)}>
        <option value="system">System default</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
