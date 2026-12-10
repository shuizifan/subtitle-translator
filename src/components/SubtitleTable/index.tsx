"use client";

import { memo, useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import { useAppStore } from "@/store";
import { msToSrtTimecode } from "@/core/time";
import { QA_LABEL, type QaCode } from "@/core/qa";
import { useExport } from "@/lib/useExport";
import { useTranslator } from "@/lib/useTranslator";
import { deriveBaseName } from "@/core/naming";
import { adjacentFailedId, getFailedEntryIds } from "@/core/navigation";

const ROW_STYLE: CSSProperties = {
  scrollMarginTop: "calc(var(--sticky-header-height, 0px) + 4rem)",
};

export function SubtitleTable() {
  const hasDoc = useAppStore((s) => s.document != null);
  const tableRef = useRef<HTMLDivElement>(null);

  if (!hasDoc) return null;

  return (
    <section className="workspace-shell min-w-0 pb-10 pt-3" aria-label="字幕编辑区">
      <DocumentMetaBar />
      <FailureNavigationBar tableRef={tableRef} />
      <SubtitleRows tableRef={tableRef} />
    </section>
  );
}

/**
 * 独立订阅文件名与导出前缀状态：输入重命名前缀时只重绘此头部，不触发下方上千行字幕重绘。
 */
function DocumentMetaBar() {
  const document = useAppStore((s) => s.document);
  const fileName = useAppStore((s) => s.fileName);
  const exportBaseName = useAppStore((s) => s.exportBaseName);
  const setExportBaseName = useAppStore((s) => s.setExportBaseName);
  const detectedLang = useAppStore((s) => s.detectedLang);
  const failedIds = useAppStore((s) => s.failedIds);
  useAppStore((s) => s.params);
  useAppStore((s) => s.bilingual);
  useAppStore((s) => s.docVersion);
  useAppStore((s) => s.progress);

  const { previewSuffix } = useExport();
  if (!document) return null;

  const excluded = document.entries.filter((e) => e.excluded).length;
  const failures = getFailedEntryIds(document.entries, failedIds).length;
  const defaultBaseName = deriveBaseName(fileName ?? "subtitle");

  return (
    <div className="mb-3 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <h1 className="truncate text-base font-semibold text-slate-900 dark:text-slate-100" title={fileName ?? ""}>
          {fileName}
        </h1>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
          <span>{document.entries.length} 行</span>
          {excluded > 0 && <span>已排除 {excluded}</span>}
          {failures > 0 && <span className="text-red-600 dark:text-red-400">失败 {failures}</span>}
          {detectedLang && detectedLang !== "auto" && <span>{detectedLang}</span>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 lg:max-w-xl lg:flex-1 lg:justify-end">
        <label htmlFor="export-base-name" className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
          导出文件名
        </label>
        <input
          id="export-base-name"
          data-1p-ignore="true"
          autoComplete="off"
          className="input min-w-[160px] flex-1 py-1 text-xs sm:max-w-xs sm:text-sm"
          value={exportBaseName}
          onChange={(event) => setExportBaseName(event.target.value)}
          title={`双语：${exportBaseName || defaultBaseName}${previewSuffix("bilingual")} / 仅译文：${exportBaseName || defaultBaseName}${previewSuffix("translated")}`}
        />
        {exportBaseName !== defaultBaseName && (
          <button
            type="button"
            className="btn-secondary min-h-8 px-2.5 py-1 text-xs"
            onClick={() => setExportBaseName(defaultBaseName)}
          >
            重置
          </button>
        )}
        <span className="w-full truncate font-mono text-[11px] text-slate-400 lg:w-auto">
          {previewSuffix("bilingual")}
        </span>
      </div>
    </div>
  );
}

function FailureNavigationBar({ tableRef }: { tableRef: React.RefObject<HTMLDivElement> }) {
  const document = useAppStore((s) => s.document);
  const failedIds = useAppStore((s) => s.failedIds);
  const translateError = useAppStore((s) => s.translateError);
  const busy = useAppStore((s) => s.phase === "translating" || s.queueRunning || s.glossaryStatus === "building");
  useAppStore((s) => s.docVersion);

  const { retranslate } = useTranslator();
  const [cursor, setCursor] = useState<{ taskId: string; id: number } | null>(null);

  if (!document) return null;
  const navigableFailures = getFailedEntryIds(document.entries, failedIds);
  if (navigableFailures.length === 0) return null;

  const currentId = cursor?.taskId === document.taskId ? cursor.id : null;
  const currentIndex = currentId === null ? -1 : navigableFailures.indexOf(currentId);

  const jump = (direction: 1 | -1) => {
    const id = adjacentFailedId(navigableFailures, currentId, direction);
    if (id === null) return;
    setCursor({ taskId: document.taskId, id });
    const row = tableRef.current?.querySelector<HTMLElement>(`[data-subtitle-id="${id}"]`);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "center", behavior: "instant" });
    requestAnimationFrame(() => row?.scrollIntoView({ block: "center", behavior: "instant" }));
  };

  return (
    <div
      style={{ top: "calc(var(--sticky-header-height, 0px) + 0.5rem)" }}
      className="glass-bar sticky z-10 mb-3 flex flex-wrap items-center gap-2 rounded-xl border-red-400/40 px-3 py-1.5 text-xs"
    >
      <span className="mr-auto truncate text-red-600 dark:text-red-300" role="status" aria-live="polite">
        失败 {navigableFailures.length} 行
        {currentIndex >= 0 ? ` (${currentIndex + 1}/${navigableFailures.length} · #${currentId})` : ""}
        {translateError ? ` — ${translateError}` : ""}
      </span>
      <button
        type="button"
        className="btn-primary min-h-7 rounded-lg px-2.5 py-0.5 text-xs"
        disabled={busy}
        onClick={() => void retranslate(navigableFailures)}
      >
        重译失败行
      </button>
      <button
        type="button"
        className="btn-secondary min-h-7 rounded-lg px-2 py-0.5 text-xs"
        onClick={() => jump(-1)}
        aria-label="上一处失败行"
      >
        ↑
      </button>
      <button
        type="button"
        className="btn-secondary min-h-7 rounded-lg px-2 py-0.5 text-xs"
        onClick={() => jump(1)}
        aria-label="下一处失败行"
      >
        ↓
      </button>
    </div>
  );
}

/**
 * 字幕行主体：仅订阅文档内容与校验结果，单行极简 DOM 结构保证千行滚动轻快。
 */
function SubtitleRows({ tableRef }: { tableRef: React.RefObject<HTMLDivElement> }) {
  const document = useAppStore((s) => s.document);
  const failedIds = useAppStore((s) => s.failedIds);
  const qaFindings = useAppStore((s) => s.qaFindings);
  const updateTranslation = useAppStore((s) => s.updateTranslation);
  const restoreExcluded = useAppStore((s) => s.restoreExcluded);
  useAppStore((s) => s.docVersion);

  const [editingId, setEditingId] = useState<number | null>(null);

  const onCommit = useCallback(
    (id: number, text: string) => {
      const cur = useAppStore.getState().document?.entries.find((e) => e.id === id);
      if (cur && (cur.translatedText ?? "") !== text) updateTranslation(id, text);
      setEditingId(null);
    },
    [updateTranslation],
  );
  const onStartEdit = useCallback((id: number) => setEditingId(id), []);
  const onCancel = useCallback(() => setEditingId(null), []);

  const qaMap = useMemo(() => new Map(qaFindings.map((f) => [f.id, f.codes])), [qaFindings]);

  if (!document) return null;
  const failedSet = new Set(getFailedEntryIds(document.entries, failedIds));

  return (
    <div ref={tableRef} className="glass-panel overflow-hidden">
      <div className="hidden grid-cols-[40px_138px_minmax(0,1fr)_minmax(0,1fr)] gap-3 border-b border-slate-200/70 bg-slate-50/60 px-4 py-2 text-xs font-medium text-slate-500 sm:grid dark:border-white/10 dark:bg-slate-900/40 dark:text-slate-400">
        <div className="text-right">#</div>
        <div className="text-right">时间</div>
        <div>原文</div>
        <div className="pl-2">译文</div>
      </div>
      <div>
        {document.entries.map((e, index) => (
          <Row
            key={e.id}
            id={e.id}
            deferred={index >= 24}
            start={e.start}
            end={e.end}
            original={e.originalText}
            translated={e.translatedText ?? ""}
            failed={failedSet.has(e.id)}
            qaCodes={qaMap.get(e.id)}
            excluded={!!e.excluded}
            excludedReason={e.excludedReason}
            onRestore={restoreExcluded}
            editing={editingId === e.id}
            onStartEdit={onStartEdit}
            onCommit={onCommit}
            onCancel={onCancel}
          />
        ))}
      </div>
    </div>
  );
}

interface RowProps {
  id: number;
  deferred: boolean;
  start: number;
  end: number;
  original: string;
  translated: string;
  failed: boolean;
  qaCodes?: QaCode[];
  excluded: boolean;
  excludedReason?: string;
  editing: boolean;
  onStartEdit: (id: number) => void;
  onCommit: (id: number, text: string) => void;
  onRestore: (id: number) => void;
  onCancel: () => void;
}

const Row = memo(function Row({
  id,
  deferred,
  start,
  end,
  original,
  translated,
  failed,
  qaCodes,
  excluded,
  excludedReason,
  editing,
  onStartEdit,
  onCommit,
  onRestore,
  onCancel,
}: RowProps) {
  const cancelled = useRef(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const finishEdit = () => requestAnimationFrame(() => editButton.current?.focus({ preventScroll: true }));

  return (
    <div
      data-subtitle-id={id}
      tabIndex={-1}
      style={ROW_STYLE}
      className={`grid min-w-0 grid-cols-[40px_minmax(0,1fr)] gap-x-3 gap-y-1.5 border-b border-slate-200/50 px-4 py-2.5 text-[15px] leading-6 outline-none last:border-b-0 focus-visible:bg-red-500/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-400 sm:grid-cols-[40px_138px_minmax(0,1fr)_minmax(0,1fr)] sm:py-2 dark:border-white/[0.07] ${
        deferred ? "subtitle-row-deferred" : ""
      } ${excluded ? "bg-slate-900/[0.02] text-slate-400 dark:bg-white/[0.015]" : ""}`}
    >
      <div className="pt-1 font-mono text-xs tabular-nums text-slate-400 sm:text-right dark:text-slate-500">
        {id}
      </div>

      <div className="pt-1 font-mono text-xs tabular-nums text-slate-400 sm:text-right dark:text-slate-500">
        {shortTime(start)}–{shortTime(end)}
      </div>

      <div
        className={`col-span-2 min-w-0 whitespace-pre-wrap break-words pt-0.5 [overflow-wrap:anywhere] sm:col-span-1 ${
          excluded ? "text-slate-400 line-through" : "text-slate-700 dark:text-slate-200"
        }`}
      >
        {original}
      </div>

      <div className="col-span-2 min-w-0 sm:col-span-1">
        {excluded ? (
          <div className="flex items-center gap-2 pt-0.5 text-xs text-slate-400">
            <span>{excludedReason ?? "已排除"}</span>
            <button
              type="button"
              className="text-teal-700 hover:underline dark:text-teal-300"
              onClick={() => onRestore(id)}
            >
              恢复
            </button>
          </div>
        ) : editing ? (
          <textarea
            autoFocus
            data-1p-ignore="true"
            aria-label={`编辑第 ${id} 行译文`}
            title="失焦或 Ctrl/⌘ + Enter 保存，Esc 取消"
            defaultValue={translated}
            rows={Math.max(1, translated.split("\n").length)}
            onBlur={(ev) => {
              if (!cancelled.current) onCommit(id, ev.target.value);
            }}
            onKeyDown={(ev) => {
              if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
                ev.preventDefault();
                ev.currentTarget.blur();
                finishEdit();
              }
              if (ev.key === "Escape") {
                ev.preventDefault();
                cancelled.current = true;
                onCancel();
                finishEdit();
              }
            }}
            className="input px-2 py-1 text-[15px] leading-6"
          />
        ) : (
          <button
            ref={editButton}
            type="button"
            aria-label={`编辑第 ${id} 行译文`}
            onClick={() => {
              cancelled.current = false;
              onStartEdit(id);
            }}
            title={qaCodes?.map((c) => QA_LABEL[c]).join("、")}
            className={`w-full min-w-0 min-h-[36px] cursor-text whitespace-pre-wrap break-words rounded-lg border px-2 py-0.5 text-left [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:min-h-[30px] ${
              failed
                ? "border-red-400/60 text-red-600 dark:border-red-400/50 dark:text-red-300"
                : qaCodes && qaCodes.length > 0
                  ? "border-amber-400/70 bg-amber-500/10 text-slate-900 dark:border-amber-400/55 dark:text-slate-100"
                  : "border-transparent text-slate-900 hover:border-slate-300/70 dark:text-slate-100 dark:hover:border-white/15"
            }`}
          >
            {translated || (
              <span className="text-slate-400 dark:text-slate-500">{failed ? "失败，点击补译" : "—"}</span>
            )}
          </button>
        )}
      </div>
    </div>
  );
});

function shortTime(ms: number): string {
  return msToSrtTimecode(ms).split(",")[0];
}
