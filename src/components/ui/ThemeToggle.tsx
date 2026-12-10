"use client";

import { useTheme, type ThemePref } from "@/lib/theme";

const LABELS: Record<ThemePref, string> = {
  system: "跟随系统",
  light: "浅色",
  dark: "深色",
};

export function ThemeToggle() {
  const { pref, setPref } = useTheme();
  return (
    <label
      className="btn-secondary relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center p-0 focus-within:ring-2 focus-within:ring-teal-600/40"
      title={`外观：${LABELS[pref]}`}
    >
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {pref === "system" ? (
          <>
            <rect x="3" y="4" width="18" height="13" rx="2" />
            <path d="M8 21h8m-4-4v4" />
          </>
        ) : pref === "light" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.3 5.3l1.4 1.4m10.6 10.6 1.4 1.4M5.3 18.7l1.4-1.4m10.6-10.6 1.4-1.4" />
          </>
        ) : (
          <path d="M21 12.8A8.8 8.8 0 0 1 11.2 3a8.8 8.8 0 1 0 9.8 9.8Z" />
        )}
      </svg>
      <select
        aria-label="外观主题"
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        value={pref}
        onChange={(event) => setPref(event.target.value as ThemePref)}
      >
        <option value="system">跟随系统</option>
        <option value="light">浅色</option>
        <option value="dark">深色</option>
      </select>
    </label>
  );
}
