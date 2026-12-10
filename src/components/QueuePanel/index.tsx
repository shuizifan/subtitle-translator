"use client";

import { useState } from "react";
import { useAppStore, type QueueItem } from "@/store";
import { DEFAULT_BATCH_OPTIONS, useBatchQueue, type BatchOptions } from "@/lib/useBatchQueue";
import { downloadText } from "@/lib/exportDoc";

const STATUS_BADGE: Record<QueueItem["status"], { text: string; cls: string }> = {
  pending: { text: "待译", cls: "text-slate-400" },
  running: { text: "翻译中", cls: "text-teal-600 dark:text-teal-300" },
  done: { text: "完成", cls: "text-emerald-600 dark:text-emerald-400" },
  error: { text: "失败", cls: "text-red-600 dark:text-red-400" },
  cancelled: { text: "已取消", cls: "text-slate-400" },
  review: { text: "待审术语", cls: "text-amber-600 dark:text-amber-300" },
};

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

  const option = (key: keyof BatchOptions, label: string) => (
    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
      <input
        type="checkbox"
        checked={opts[key]}
        disabled={running}
        onChange={(e) => setOpts((o) => ({ ...o, [key]: e.target.checked }))}
      />
      <span>{label}</span>
    </label>
  );

  return (
    <section className="workspace-shell pt-3" aria-label="批量队列">
      <div className="glass-panel p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((v) => !v)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white"
            >
              <span aria-hidden="true" className={`inline-block text-xs transition-transform ${collapsed ? "" : "rotate-90"}`}>
                ▸
              </span>
              <span>批量队列 ({queue.length})</span>
            </button>
            <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
              完成 {done}
              {pending ? ` · 待译 ${pending}` : ""}
              {failed ? ` · 失败 ${failed}` : ""}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {option("exportBilingual", "双语")}
            {option("exportTranslated", "仅译文")}
            {option("glossaryPerFile", "逐部审术语")}

            <div className="flex items-center gap-1.5">
              {running ? (
                <button type="button" className="btn-danger text-xs" onClick={cancel}>
                  停止
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-primary text-xs"
                  onClick={() => runAll(opts)}
                  disabled={busy || (!review && pending === 0) || (review && candidates.length > 0)}
                >
                  {review ? "继续批量" : done > 0 ? "继续" : "开始批量"}
                </button>
              )}
              <button type="button" className="btn-secondary text-xs" onClick={downloadZip} disabled={!hasOutputs}>
                打包 ZIP
              </button>
              <button
                type="button"
                className="btn-ghost text-xs"
                onClick={clearQueue}
                disabled={running}
              >
                清空
              </button>
            </div>
          </div>
        </div>

        {!collapsed && (
          <div className="glass-subtle mt-2.5 max-h-56 divide-y divide-slate-200/60 overflow-auto text-xs dark:divide-white/10">
            {queue.map((q) => {
              const st = STATUS_BADGE[q.status];
              return (
                <div key={q.id} className="flex items-center gap-2 px-3 py-1.5">
                  <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200" title={q.path}>
                    {q.path}
                  </span>
                  {q.status === "running" && q.total ? (
                    <span className="shrink-0 font-mono text-slate-400">
                      {q.translated ?? 0}/{q.total}
                    </span>
                  ) : null}
                  {q.error && <span className="shrink-0 text-amber-600 dark:text-amber-300">{q.error}</span>}
                  <span className={`shrink-0 font-medium ${st.cls}`}>{st.text}</span>
                  {q.outputs?.length ? (
                    <button
                      type="button"
                      className="shrink-0 text-teal-700 hover:underline dark:text-teal-300"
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
                    className="shrink-0 px-1 text-slate-400 hover:text-red-500 disabled:opacity-40"
                    onClick={() => removeQueueItem(q.id)}
                    disabled={running && q.status === "running"}
                    aria-label="移除"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
