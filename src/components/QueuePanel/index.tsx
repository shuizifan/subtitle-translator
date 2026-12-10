"use client";

import { useState } from "react";
import { useAppStore, type QueueItem } from "@/store";
import { DEFAULT_BATCH_OPTIONS, useBatchQueue, type BatchOptions } from "@/lib/useBatchQueue";
import { downloadText } from "@/lib/exportDoc";

const STATUS_BADGE: Record<QueueItem["status"], { text: string; cls: string }> = {
  pending: {
    text: "待翻译",
    cls: "bg-slate-500/10 text-slate-600 dark:bg-slate-400/10 dark:text-slate-400",
  },
  running: {
    text: "翻译中",
    cls: "bg-sky-500/15 text-sky-700 dark:bg-sky-400/20 dark:text-sky-300",
  },
  done: {
    text: "已完成",
    cls: "bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300",
  },
  error: {
    text: "失败",
    cls: "bg-red-500/15 text-red-700 dark:bg-red-400/20 dark:text-red-300",
  },
  cancelled: {
    text: "已取消",
    cls: "bg-slate-500/10 text-slate-500 dark:bg-slate-400/10 dark:text-slate-400",
  },
  review: {
    text: "待审术语",
    cls: "bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300",
  },
};

/** 批量队列液态玻璃面板：支持整季剧集队列管理、折叠收起与保留原目录结构 ZIP 打包。 */
export function QueuePanel() {
  const queue = useAppStore((s) => s.queue);
  const running = useAppStore((s) => s.queueRunning);
  const busy = useAppStore((s) => s.phase === "translating" || s.glossaryStatus === "building");
  const candidates = useAppStore((s) => s.glossaryCandidates);
  const removeQueueItem = useAppStore((s) => s.removeQueueItem);
  const clearQueue = useAppStore((s) => s.clearQueue);
  const [opts, setOpts] = useState<BatchOptions>(DEFAULT_BATCH_OPTIONS);
  const [collapsed, setCollapsed] = useState(false);
  const { runAll, cancel, downloadZip } = useBatchQueue();

  if (queue.length === 0) return null;

  const done = queue.filter((q) => q.status === "done").length;
  const failed = queue.filter((q) => q.status === "error").length;
  const pending = queue.filter((q) => q.status === "pending").length;
  const review = queue.some((q) => q.status === "review");
  const hasOutputs = queue.some((q) => q.outputs?.length);
  const pct = queue.length > 0 ? Math.round((done / queue.length) * 100) : 0;

  const option = (key: keyof BatchOptions, label: string) => {
    const checked = opts[key];
    return (
      <label
        className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
          checked
            ? "border-teal-500/35 bg-teal-500/12 text-teal-900 dark:border-teal-400/35 dark:bg-teal-400/15 dark:text-teal-200"
            : "border-slate-300/50 bg-white/45 text-slate-600 hover:bg-white/75 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
        } ${running ? "cursor-not-allowed opacity-60" : ""}`}
      >
        <input
          type="checkbox"
          checked={checked}
          disabled={running}
          onChange={(e) => setOpts((o) => ({ ...o, [key]: e.target.checked }))}
        />
        <span>{label}</span>
      </label>
    );
  };

  return (
    <section className="workspace-shell pt-4" aria-label="批量翻译队列">
      <div className="glass-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((v) => !v)}
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 hover:text-teal-700 dark:text-white dark:hover:text-teal-300"
            >
              <span
                aria-hidden="true"
                className={`inline-block text-xs transition-transform ${collapsed ? "" : "rotate-90"}`}
              >
                ▸
              </span>
              <span>批量队列</span>
              <span className="rounded-full bg-slate-900/10 px-2 py-0.5 text-xs tabular-nums dark:bg-white/15">
                {queue.length} 个文件
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {done > 0 && (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                  完成 {done}
                </span>
              )}
              {pending > 0 && (
                <span className="rounded-full bg-slate-500/10 px-2.5 py-0.5 text-slate-600 dark:bg-white/10 dark:text-slate-300">
                  待译 {pending}
                </span>
              )}
              {review && (
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-medium text-amber-800 dark:text-amber-300">
                  待审核术语
                </span>
              )}
              {failed > 0 && (
                <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 font-medium text-red-700 dark:text-red-300">
                  失败 {failed}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {running ? (
              <button type="button" className="btn-danger" onClick={cancel}>
                停止批量
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary"
                onClick={() => runAll(opts)}
                disabled={busy || (!review && pending === 0) || (review && candidates.length > 0)}
              >
                {review ? "审核后继续批量" : done > 0 ? "继续批量翻译" : "开始批量翻译"}
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={downloadZip} disabled={!hasOutputs}>
              打包下载 ZIP
            </button>
            <button
              type="button"
              className="btn-ghost text-xs text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-300"
              onClick={clearQueue}
              disabled={running}
            >
              清空队列
            </button>
          </div>
        </div>

        {/* 批量整体进度条 */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-300/50 dark:bg-slate-700/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-500 via-sky-500 to-indigo-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        {!collapsed && (
          <>
            <div className="mt-3.5 flex flex-wrap gap-2">
              {option("exportBilingual", "生成双语字幕")}
              {option("exportTranslated", "生成仅译文字幕")}
              {option("glossaryPerFile", "每部生成术语候选并暂停审核")}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              正在处理的文件会同步载入下方编辑区展示实时进度；打包 ZIP 将完整保留源文件夹目录结构。
            </p>

            <div className="glass-subtle mt-3 max-h-64 divide-y divide-slate-200/60 overflow-auto text-xs dark:divide-white/10">
              {queue.map((q) => {
                const st = STATUS_BADGE[q.status];
                return (
                  <div key={q.id} className="flex flex-wrap items-center gap-2 px-3 py-2 sm:flex-nowrap">
                    <span className="min-w-0 flex-1 break-all font-medium text-slate-700 dark:text-slate-200">
                      {q.path}
                    </span>
                    {q.status === "running" && q.total ? (
                      <span className="shrink-0 rounded-md bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] text-sky-700 dark:text-sky-300">
                        {q.translated ?? 0}/{q.total}
                      </span>
                    ) : null}
                    {q.error && (
                      <span className="shrink-0 text-amber-700 dark:text-amber-300">{q.error}</span>
                    )}
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${st.cls}`}>
                      {st.text}
                    </span>
                    {q.outputs?.length ? (
                      <button
                        type="button"
                        className="shrink-0 rounded-lg px-2 py-0.5 font-medium text-teal-700 hover:bg-teal-500/10 dark:text-teal-300"
                        onClick={() =>
                          q.outputs!.forEach((o) =>
                            downloadText(
                              o.content,
                              o.path.split("/").pop()!,
                              o.path.endsWith(".ass") ? "ass" : "srt",
                            ),
                          )
                        }
                      >
                        下载
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-red-500/10 hover:text-red-600 disabled:opacity-40"
                      onClick={() => removeQueueItem(q.id)}
                      disabled={running && q.status === "running"}
                      aria-label={`从队列移除 ${q.name}`}
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
