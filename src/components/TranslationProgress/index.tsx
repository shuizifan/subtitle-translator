"use client";

import { useAppStore } from "@/store";
import { translationStatus } from "@/core/progress";
import { getFailedEntryIds } from "@/core/navigation";

const TONES = {
  blue: {
    text: "text-sky-700 dark:text-sky-300",
    dot: "bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.65)] dark:bg-sky-400",
    fill: "bg-gradient-to-r from-teal-500 to-sky-500 dark:from-teal-400 dark:to-sky-400",
    current: "bg-sky-300/80 dark:bg-sky-400/50",
  },
  success: {
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)] dark:bg-emerald-400",
    fill: "bg-gradient-to-r from-emerald-500 to-teal-500 dark:from-emerald-400 dark:to-teal-400",
    current: "bg-emerald-300/80 dark:bg-emerald-400/50",
  },
  warning: {
    text: "text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.65)] dark:bg-amber-400",
    fill: "bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-400 dark:to-orange-400",
    current: "bg-amber-300/80 dark:bg-amber-400/50",
  },
  muted: {
    text: "text-slate-600 dark:text-slate-300",
    dot: "bg-slate-400 dark:bg-slate-500",
    fill: "bg-slate-400 dark:bg-slate-500",
    current: "bg-slate-300 dark:bg-slate-600",
  },
};

export function TranslationProgress() {
  const document = useAppStore((s) => s.document);
  const phase = useAppStore((s) => s.phase);
  const progress = useAppStore((s) => s.progress);
  const failedIds = useAppStore((s) => s.failedIds);
  useAppStore((s) => s.docVersion);
  if (!document) return null;

  const entries = document.entries.filter((entry) => !entry.excluded && entry.originalText.trim());
  const translatedCount = entries.filter((entry) => entry.translatedText?.trim()).length;
  const status = translationStatus(phase, progress, {
    total: entries.length,
    translated: translatedCount,
    failed: getFailedEntryIds(entries, failedIds).length,
  });
  const manualPartial = !status.active && !progress && translatedCount > 0 && translatedCount < entries.length;
  const displayPercent = manualPartial
    ? Math.max(1, Math.round((translatedCount / entries.length) * 100))
    : status.percent;
  const displayLabel = manualPartial ? "部分已译" : status.label;
  const tone = TONES[manualPartial ? "blue" : status.tone];
  const filled = Math.max(manualPartial ? 1 : 0, Math.floor(displayPercent / 5));

  return (
    <div
      className="glass-subtle w-full min-w-0 rounded-2xl px-3 py-1.5"
      data-translation-status={status.tone}
    >
      <div className={`flex items-center justify-between gap-2 text-xs font-semibold ${tone.text}`}>
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${tone.dot} ${status.active ? "motion-safe:animate-pulse" : ""}`}
          />
          <span className="truncate" role="status">
            {displayLabel}
          </span>
        </span>
        <span className="shrink-0 text-xs font-bold tabular-nums">
          {status.indeterminate ? "…" : `${displayPercent}%`}
        </span>
      </div>
      <div
        className="mt-1 flex gap-[3px]"
        role="progressbar"
        aria-label="翻译处理进度"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={status.indeterminate ? undefined : displayPercent}
        aria-valuetext={`${displayLabel}，${status.detail}`}
      >
        {Array.from({ length: 20 }, (_, index) => (
          <span
            key={index}
            aria-hidden="true"
            className={`h-1.5 min-w-0 flex-1 rounded-full transition-colors motion-reduce:transition-none ${
              index < filled
                ? tone.fill
                : status.active && index === filled
                  ? `${tone.current} motion-safe:animate-pulse`
                  : "bg-slate-300/60 dark:bg-slate-700/70"
            }`}
          />
        ))}
      </div>
      <div
        className="mt-1 truncate text-[11px] leading-tight tabular-nums text-slate-500 dark:text-slate-400"
        title={status.detail}
      >
        {status.detail}
      </div>
    </div>
  );
}
