"use client";

import { useAppStore } from "@/store";
import { translationStatus } from "@/core/progress";
import { getFailedEntryIds } from "@/core/navigation";

const TONES = {
  blue: {
    text: "text-teal-700 dark:text-teal-300",
    fill: "bg-teal-500 dark:bg-teal-400",
  },
  success: {
    text: "text-emerald-700 dark:text-emerald-300",
    fill: "bg-emerald-500 dark:bg-emerald-400",
  },
  warning: {
    text: "text-amber-700 dark:text-amber-300",
    fill: "bg-amber-500 dark:bg-amber-400",
  },
  muted: {
    text: "text-slate-500 dark:text-slate-400",
    fill: "bg-slate-400 dark:bg-slate-500",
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

  return (
    <div className="w-full min-w-0" data-translation-status={status.tone}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={`truncate font-medium ${tone.text}`} role="status">
          {displayLabel}
        </span>
        <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-400">
          {status.detail} · {status.indeterminate ? "…" : `${displayPercent}%`}
        </span>
      </div>
      <div
        className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/70"
        role="progressbar"
        aria-label="翻译处理进度"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={status.indeterminate ? undefined : displayPercent}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-200 ${tone.fill}`}
          style={{ width: `${status.indeterminate ? 15 : displayPercent}%` }}
        />
      </div>
    </div>
  );
}
