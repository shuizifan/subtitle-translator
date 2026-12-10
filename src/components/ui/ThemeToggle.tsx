"use client";

import { useTheme, type ThemePref } from "@/lib/theme";

const OPTIONS: { value: ThemePref; label: string }[] = [
  { value: "system", label: "跟随系统" },
  { value: "light", label: "浅色外观" },
  { value: "dark", label: "深色外观" },
];

export function ThemeToggle() {
  const { pref, setPref } = useTheme();

  return (
    <div
      role="group"
      aria-label="外观主题"
      className="glass-subtle inline-flex h-10 shrink-0 items-center gap-0.5 rounded-2xl p-1"
    >
      {OPTIONS.map((opt) => {
        const active = pref === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            aria-label={opt.label}
            title={opt.label}
            onClick={() => setPref(opt.value)}
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
              active
                ? "bg-white/95 text-teal-700 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-800/95 dark:text-teal-300 dark:ring-white/15"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            {opt.value === "system" ? (
              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="13" rx="2.5" />
                <path d="M8 21h8m-4-4v4" />
              </svg>
            ) : opt.value === "light" ? (
              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.3 5.3l1.4 1.4m10.6 10.6 1.4 1.4M5.3 18.7l1.4-1.4m10.6-10.6 1.4-1.4" />
              </svg>
            ) : (
              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.8A8.8 8.8 0 0 1 11.2 3a8.8 8.8 0 1 0 9.8 9.8Z" />
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
}
