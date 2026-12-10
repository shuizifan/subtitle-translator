"use client";

import { useAppStore } from "@/store";
import { translationStatus } from "@/core/progress";
import { getFailedEntryIds } from "@/core/navigation";

const STATE_STYLES = {
  idle: {
    pill: "border-slate-300/60 bg-slate-500/10 text-slate-600 dark:border-white/15 dark:bg-white/10 dark:text-slate-300",
    dot: "bg-slate-400 dark:bg-slate-500",
    pct: "text-slate-600 dark:text-slate-300",
    fill: "bg-slate-400 dark:bg-slate-500",
    current: "bg-slate-300 dark:bg-slate-600",
  },
  active: {
    pill: "border-sky-400/45 bg-sky-500/15 text-sky-800 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-200",
    dot: "bg-sky-500 dark:bg-sky-400",
    pct: "text-sky-700 dark:text-sky-300",
    fill: "bg-gradient-to-r from-teal-500 to-sky-500 dark:from-teal-400 dark:to-sky-400",
    current: "bg-sky-300 dark:bg-sky-400/60",
  },
  partial: {
    pill: "border-indigo-400/40 bg-indigo-500/12 text-indigo-800 dark:border-indigo-400/35 dark:bg-indigo-400/15 dark:text-indigo-200",
    dot: "bg-indigo-500 dark:bg-indigo-400",
    pct: "text-indigo-700 dark:text-indigo-300",
    fill: "bg-gradient-to-r from-teal-500 to-indigo-500 dark:from-teal-400 dark:to-indigo-400",
    current: "bg-indigo-300 dark:bg-indigo-400/50",
  },
  success: {
    pill: "border-emerald-400/45 bg-emerald-500/15 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-200",
    dot: "bg-emerald-500 dark:bg-emerald-400",
    pct: "text-emerald-700 dark:text-emerald-300",
    fill: "bg-gradient-to-r from-emerald-500 to-teal-500 dark:from-emerald-400 dark:to-teal-400",
    current: "bg-emerald-300 dark:bg-emerald-400/50",
  },
  warning: {
    pill: "border-amber-400/55 bg-amber-500/18 text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/18 dark:text-amber-200",
    dot: "bg-amber-500 dark:bg-amber-400",
    pct: "text-amber-700 dark:text-amber-300",
    fill: "bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-400 dark:to-orange-400",
    current: "bg-amber-300 dark:bg-amber-400/50",
  },
} as const;

export function TranslationProgress() {
  const document = useAppStore((s) => s.document);
  const phase = useAppStore((s) => s.phase);
  const progress = useAppStore((s) => s.progress);
  const failedIds = useAppStore((s) => s.failedIds);
  useAppStore((s) => s.docVersion);
  if (!document) return null;

  const entries = document.entries.filter((entry) => !entry.excluded && entry.originalText.trim());
  const translatedCount = entries.filter((entry) => entry.translatedText?.trim()).length;
  const failedCount = getFailedEntryIds(entries, failedIds).length;
  const status = translationStatus(phase, progress, {
    total: entries.length,
    translated: translatedCount,
    failed: failedCount,
  });

  const manualPartial = !status.active && !progress && translatedCount > 0 && translatedCount < entries.length;
  const stoppedPartial = !status.active && !manualPartial && status.tone === "muted" && (translatedCount > 0 || status.percent > 0);

  const stateKey: keyof typeof STATE_STYLES =
    status.tone === "warning"
      ? "warning"
      : status.tone === "success"
        ? "success"
        : status.active
          ? "active"
          : manualPartial || stoppedPartial
            ? "partial"
            : "idle";

  const visual = STATE_STYLES[stateKey];
  const displayPercent = manualPartial
    ? Math.max(1, Math.round((translatedCount / entries.length) * 100))
    : status.percent;
  const badgeText =
    stateKey === "warning"
      ? `异常 · ${failedCount} 行失败`
      : stateKey === "success"
        ? "已完成"
        : stateKey === "active"
          ? status.indeterminate
            ? "准备中"
            : "翻译中"
          : manualPartial
            ? "部分已译"
            : stoppedPartial
              ? "已暂停"
              : "未翻译";

  const filled = Math.max(manualPartial ? 1 : 0, Math.floor(displayPercent / 5));

  return (
    <div
      className="glass-subtle flex w-full min-w-0 items-center gap-2.5 rounded-2xl px-2.5 py-1.5"
      data-translation-status={status.tone}
    >
      {/* 左侧独立状态徽标 */}
      <span
        role="status"
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2 py-1 text-[11px] font-semibold leading-none ${visual.pill}`}
      >
        {stateKey === "success" ? (
          <span aria-hidden="true">✓</span>
        ) : stateKey === "warning" ? (
          <span aria-hidden="true">⚠</span>
        ) : (
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${visual.dot} ${status.active ? "motion-safe:animate-pulse" : ""}`}
          />
        )}
        <span>{badgeText}</span>
      </span>

      {/* 右侧独立进度区：百分比 + 明细 + 20段式进度条 */}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 text-[11px] leading-tight">
          <span className="truncate tabular-nums text-slate-500 dark:text-slate-400" title={status.detail}>
            {status.detail}
          </span>
          <span className={`shrink-0 text-xs font-bold tabular-nums ${visual.pct}`}>
            {status.indeterminate ? "…" : `${displayPercent}%`}
          </span>
        </div>

        <div
          className="mt-1 flex gap-[2px]"
          role="progressbar"
          aria-label="翻译进度"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={status.indeterminate ? undefined : displayPercent}
          aria-valuetext={`${badgeText}，${status.detail}`}
        >
          {Array.from({ length: 20 }, (_, index) => (
            <span
              key={index}
              aria-hidden="true"
              className={`h-1.5 min-w-0 flex-1 rounded-full ${
                index < filled
                  ? visual.fill
                  : status.active && index === filled
                    ? `${visual.current} motion-safe:animate-pulse`
                    : "bg-slate-300/65 dark:bg-slate-700/75"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
