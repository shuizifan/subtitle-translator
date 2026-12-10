"use client";

import { memo, useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import { useAppStore } from "@/store";
import { msToSrtTimecode } from "@/core/time";
import { QA_LABEL, type QaCode } from "@/core/qa";
import { useExport } from "@/lib/useExport";
import { useTranslator } from "@/lib/useTranslator";
import { deriveBaseName } from "@/core/naming";
import { adjacentFailedId, getFailedEntryIds } from "@/core/navigation";

type FilterMode = "all" | "untranslated" | "failed" | "qa" | "excluded";

const ROW_STYLE: CSSProperties = {
  scrollMarginTop: "calc(var(--sticky-header-height, 0px) + 4.5rem)",
};

export function SubtitleTable() {
  const hasDoc = useAppStore((s) => s.document != null);
  const tableRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [query, setQuery] = useState("");
  const [activeFailureId, setActiveFailureId] = useState<number | null>(null);

  const resetFilter = useCallback(() => {
    setFilter("all");
    setQuery("");
  }, []);

  if (!hasDoc) return null;

  return (
    <section className="workspace-shell min-w-0 pb-10 pt-3.5" aria-label="字幕编辑区">
      <DocumentMetaBar />
      <FailureNavigationBar
        tableRef={tableRef}
        onResetFilter={resetFilter}
        onHighlightFailure={setActiveFailureId}
      />
      <SubtitleRows
        tableRef={tableRef}
        filter={filter}
        setFilter={setFilter}
        query={query}
        setQuery={setQuery}
        activeFailureId={activeFailureId}
      />
    </section>
  );
}

/**
 * 独立订阅文件名与导出前缀：修改前缀时不触发下方上千行字幕重绘。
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
  const active = document.entries.filter((e) => !e.excluded && e.originalText.trim() !== "");
  const translated = active.filter((e) => e.translatedText?.trim()).length;
  const failures = getFailedEntryIds(document.entries, failedIds).length;
  const defaultBaseName = deriveBaseName(fileName ?? "subtitle");

  return (
    <div className="glass-panel mb-3 flex flex-col gap-2.5 p-3.5 sm:px-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <h1 className="truncate text-base font-semibold text-slate-900 dark:text-white" title={fileName ?? ""}>
          {fileName}
        </h1>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="glass-subtle rounded-full px-2 py-0.5 tabular-nums text-slate-600 dark:text-slate-300">
            共 {document.entries.length} 行
          </span>
          <span className="glass-subtle rounded-full px-2 py-0.5 tabular-nums text-emerald-700 dark:text-emerald-300">
            已译 {translated}
          </span>
          {excluded > 0 && (
            <span className="glass-subtle rounded-full px-2 py-0.5 tabular-nums text-slate-500 dark:text-slate-400">
              排除 {excluded}
            </span>
          )}
          {failures > 0 && (
            <span className="rounded-full bg-red-500/15 px-2 py-0.5 font-medium tabular-nums text-red-700 dark:text-red-300">
              失败 {failures}
            </span>
          )}
          {detectedLang && detectedLang !== "auto" && (
            <span className="glass-subtle rounded-full px-2 py-0.5 text-slate-500 dark:text-slate-400">
              {detectedLang}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 lg:max-w-xl lg:flex-1 lg:justify-end">
        <label htmlFor="export-base-name" className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
          导出前缀
        </label>
        <input
          id="export-base-name"
          data-1p-ignore="true"
          autoComplete="off"
          className="input min-w-[160px] flex-1 py-1 text-xs sm:max-w-xs sm:text-sm"
          value={exportBaseName}
          onChange={(event) => setExportBaseName(event.target.value)}
          title={`双语：${exportBaseName || defaultBaseName}${previewSuffix("bilingual")}`}
        />
        {exportBaseName !== defaultBaseName && (
          <button
            type="button"
            className="btn-secondary min-h-8 px-2.5 py-1 text-xs"
            onClick={() => setExportBaseName(defaultBaseName)}
          >
            恢复默认
          </button>
        )}
        <span className="w-full truncate font-mono text-[11px] text-teal-700/90 lg:w-auto dark:text-teal-300/90">
          {previewSuffix("bilingual")}
        </span>
      </div>
    </div>
  );
}

function FailureNavigationBar({
  tableRef,
  onResetFilter,
  onHighlightFailure,
}: {
  tableRef: React.RefObject<HTMLDivElement>;
  onResetFilter: () => void;
  onHighlightFailure: (id: number | null) => void;
}) {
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
    onHighlightFailure(id);
    const focusRow = () => {
      const row = tableRef.current?.querySelector<HTMLElement>(`[data-subtitle-id="${id}"]`);
      if (!row) return false;
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: "center", behavior: "instant" });
      requestAnimationFrame(() => row.scrollIntoView({ block: "center", behavior: "instant" }));
      return true;
    };
    if (!focusRow()) {
      onResetFilter();
      requestAnimationFrame(() => {
        focusRow();
      });
    }
  };

  return (
    <div
      style={{ top: "calc(var(--sticky-header-height, 0px) + 0.5rem)" }}
      className="glass-bar sticky z-20 mb-3 flex flex-wrap items-center gap-2 rounded-2xl border-red-400/45 px-3.5 py-2 text-xs"
    >
      <span className="mr-auto truncate font-medium text-red-700 dark:text-red-300" role="status" aria-live="polite">
        ⚠ 翻译失败 {navigableFailures.length} 行
        {currentIndex >= 0 ? ` · ${currentIndex + 1}/${navigableFailures.length}（#${currentId}）` : ""}
        {translateError ? ` — ${translateError}` : ""}
      </span>
      <button
        type="button"
        className="btn-primary min-h-8 rounded-xl px-3 py-1 text-xs"
        disabled={busy}
        onClick={() => void retranslate(navigableFailures)}
      >
        重译失败行
      </button>
      <button
        type="button"
        className="btn-secondary min-h-8 rounded-xl px-2.5 py-1 text-xs"
        onClick={() => jump(-1)}
        aria-label="上一处失败行"
      >
        ↑ 上一处
      </button>
      <button
        type="button"
        className="btn-secondary min-h-8 rounded-xl px-2.5 py-1 text-xs"
        onClick={() => jump(1)}
        aria-label="下一处失败行"
      >
        ↓ 下一处
      </button>
    </div>
  );
}

/**
 * 字幕行主体 + 筛选搜索栏：静态行零额外按钮节点，仅在当前编辑行渲染「重译 / 排除 / 保存 / 取消」。
 */
function SubtitleRows({
  tableRef,
  filter,
  setFilter,
  query,
  setQuery,
  activeFailureId,
}: {
  tableRef: React.RefObject<HTMLDivElement>;
  filter: FilterMode;
  setFilter: (f: FilterMode) => void;
  query: string;
  setQuery: (q: string) => void;
  activeFailureId: number | null;
}) {
  const document = useAppStore((s) => s.document);
  const failedIds = useAppStore((s) => s.failedIds);
  const qaFindings = useAppStore((s) => s.qaFindings);
  const updateTranslation = useAppStore((s) => s.updateTranslation);
  const restoreExcluded = useAppStore((s) => s.restoreExcluded);
  const toggleEntryExcluded = useAppStore((s) => s.toggleEntryExcluded);
  const busy = useAppStore((s) => s.phase === "translating" || s.queueRunning || s.glossaryStatus === "building");
  useAppStore((s) => s.docVersion);

  const { retranslate } = useTranslator();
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
  const onRetranslateOne = useCallback(
    (id: number) => {
      setEditingId(null);
      void retranslate([id]);
    },
    [retranslate],
  );
  const onExcludeOne = useCallback(
    (id: number) => {
      setEditingId(null);
      toggleEntryExcluded(id);
    },
    [toggleEntryExcluded],
  );

  const qaMap = useMemo(() => new Map(qaFindings.map((f) => [f.id, f.codes])), [qaFindings]);

  if (!document) return null;
  const navigableFailures = getFailedEntryIds(document.entries, failedIds);
  const failedSet = new Set(navigableFailures);

  let excludedCount = 0;
  let untranslatedCount = 0;
  for (const e of document.entries) {
    if (e.excluded) excludedCount++;
    else if (e.originalText.trim() && !e.translatedText?.trim()) untranslatedCount++;
  }

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const idQuery = normalizedQuery.startsWith("#") ? Number.parseInt(normalizedQuery.slice(1), 10) : Number.NaN;

  const visibleEntries =
    filter === "all" && !normalizedQuery
      ? document.entries
      : document.entries.filter((e) => {
          if (filter === "untranslated" && (e.excluded || !e.originalText.trim() || !!e.translatedText?.trim()))
            return false;
          if (filter === "failed" && !failedSet.has(e.id)) return false;
          if (filter === "qa" && !qaMap.has(e.id)) return false;
          if (filter === "excluded" && !e.excluded) return false;
          if (!normalizedQuery) return true;
          if (Number.isFinite(idQuery)) return e.id === idQuery;
          return (
            String(e.id) === normalizedQuery ||
            e.originalText.toLocaleLowerCase().includes(normalizedQuery) ||
            (e.translatedText ?? "").toLocaleLowerCase().includes(normalizedQuery)
          );
        });

  const chips: { key: FilterMode; label: string; count: number; alert?: boolean }[] = [
    { key: "all", label: "全部", count: document.entries.length },
    { key: "untranslated", label: "未译", count: untranslatedCount },
    { key: "failed", label: "失败", count: navigableFailures.length, alert: navigableFailures.length > 0 },
    { key: "qa", label: "体检可疑", count: qaFindings.length, alert: qaFindings.length > 0 },
    { key: "excluded", label: "已排除", count: excludedCount },
  ];

  return (
    <>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="字幕筛选" className="glass-subtle flex flex-wrap items-center gap-0.5 p-0.5">
          {chips.map((c) => {
            const active = filter === c.key;
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(c.key)}
                className={`inline-flex min-h-7 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-800 dark:text-white dark:ring-white/15"
                    : c.alert
                      ? "text-amber-700 hover:bg-white/60 dark:text-amber-300 dark:hover:bg-white/10"
                      : "text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10"
                }`}
              >
                <span>{c.label}</span>
                <span className="tabular-nums opacity-65">{c.count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative flex min-w-[200px] flex-1 items-center sm:max-w-xs">
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="pointer-events-none absolute left-2.5 text-slate-400"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            aria-label="搜索原文、译文或行号"
            placeholder="搜索原文、译文或 #行号…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input py-1 pl-8 pr-7 text-xs sm:text-sm"
          />
          {query && (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => setQuery("")}
              className="absolute right-2 text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div ref={tableRef} className="glass-panel overflow-hidden">
        <div className="hidden grid-cols-[44px_142px_minmax(0,1fr)_minmax(0,1fr)] gap-3 border-b border-slate-200/70 bg-white/50 px-4 py-2.5 text-xs font-semibold text-slate-500 sm:grid dark:border-white/10 dark:bg-slate-900/45 dark:text-slate-400">
          <div className="text-right">#</div>
          <div className="text-right">时间</div>
          <div>原文</div>
          <div className="pl-2">
            译文<span className="ml-2 font-normal opacity-65">点击编辑 / 单行重译</span>
          </div>
        </div>

        {visibleEntries.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            没有匹配的字幕行
            <button
              type="button"
              onClick={() => {
                setFilter("all");
                setQuery("");
              }}
              className="ml-2 font-medium text-teal-700 hover:underline dark:text-teal-300"
            >
              显示全部
            </button>
          </div>
        ) : (
          <div>
            {visibleEntries.map((e, index) => (
              <Row
                key={e.id}
                id={e.id}
                deferred={index >= 24}
                start={e.start}
                end={e.end}
                original={e.originalText}
                translated={e.translatedText ?? ""}
                failed={failedSet.has(e.id)}
                activeFailure={failedSet.has(e.id) && activeFailureId === e.id}
                qaCodes={qaMap.get(e.id)}
                excluded={!!e.excluded}
                excludedReason={e.excludedReason}
                busy={busy}
                onRestore={restoreExcluded}
                onExcludeOne={onExcludeOne}
                onRetranslateOne={onRetranslateOne}
                editing={editingId === e.id}
                onStartEdit={onStartEdit}
                onCommit={onCommit}
                onCancel={onCancel}
              />
            ))}
          </div>
        )}
      </div>
    </>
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
  activeFailure: boolean;
  qaCodes?: QaCode[];
  excluded: boolean;
  excludedReason?: string;
  busy: boolean;
  editing: boolean;
  onStartEdit: (id: number) => void;
  onCommit: (id: number, text: string) => void;
  onRestore: (id: number) => void;
  onExcludeOne: (id: number) => void;
  onRetranslateOne: (id: number) => void;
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
  activeFailure,
  qaCodes,
  excluded,
  excludedReason,
  busy,
  editing,
  onStartEdit,
  onCommit,
  onRestore,
  onExcludeOne,
  onRetranslateOne,
  onCancel,
}: RowProps) {
  const cancelled = useRef(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const finishEdit = () => requestAnimationFrame(() => editButton.current?.focus({ preventScroll: true }));

  return (
    <div
      data-subtitle-id={id}
      tabIndex={-1}
      style={ROW_STYLE}
      className={`grid min-w-0 grid-cols-[44px_minmax(0,1fr)] gap-x-3 gap-y-1.5 border-b border-slate-200/55 px-4 py-2.5 text-[15px] leading-6 outline-none last:border-b-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500 sm:grid-cols-[44px_142px_minmax(0,1fr)_minmax(0,1fr)] sm:py-2 dark:border-white/[0.08] ${
        deferred ? "subtitle-row-deferred" : ""
      } ${
        activeFailure
          ? "bg-red-500/10 ring-2 ring-inset ring-red-400/65"
          : excluded
            ? "bg-slate-900/[0.025] text-slate-400 dark:bg-white/[0.02]"
            : "hover:bg-white/55 dark:hover:bg-white/[0.035]"
      }`}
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
          <div className="space-y-1.5">
            <textarea
              ref={textareaRef}
              autoFocus
              data-1p-ignore="true"
              aria-label={`编辑第 ${id} 行译文`}
              defaultValue={translated}
              rows={Math.max(2, translated.split("\n").length)}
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
              className="input px-2.5 py-1.5 text-[15px] leading-6"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                disabled={busy}
                onMouseDown={(e) => {
                  e.preventDefault();
                  cancelled.current = true;
                  onRetranslateOne(id);
                }}
                className="text-teal-700 hover:underline disabled:opacity-40 dark:text-teal-300"
              >
                重译此行
              </button>
              <button
                type="button"
                disabled={busy}
                onMouseDown={(e) => {
                  e.preventDefault();
                  cancelled.current = true;
                  onExcludeOne(id);
                }}
                className="text-slate-400 hover:text-red-500 hover:underline disabled:opacity-40"
              >
                排除此行
              </button>
              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    cancelled.current = true;
                    onCancel();
                    finishEdit();
                  }}
                  className="rounded-lg px-2 py-0.5 text-slate-500 hover:bg-slate-500/10"
                >
                  取消
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (textareaRef.current) onCommit(id, textareaRef.current.value);
                    finishEdit();
                  }}
                  className="rounded-lg bg-teal-600 px-2.5 py-0.5 font-medium text-white hover:bg-teal-500"
                >
                  保存
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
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
                  ? "border-red-400/60 bg-red-500/[0.05] text-red-600 dark:border-red-400/50 dark:text-red-300"
                  : qaCodes && qaCodes.length > 0
                    ? "border-amber-400/70 bg-amber-500/10 text-slate-900 dark:border-amber-400/55 dark:text-slate-100"
                    : "border-transparent text-slate-900 hover:border-slate-300/70 hover:bg-white/60 dark:text-slate-100 dark:hover:border-white/15 dark:hover:bg-white/[0.04]"
              }`}
            >
              {translated || (
                <span className="text-slate-400 dark:text-slate-500">{failed ? "失败，点击补译" : "—"}</span>
              )}
            </button>
            {qaCodes && qaCodes.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1 px-1">
                {qaCodes.map((c) => (
                  <span
                    key={c}
                    className="rounded-full bg-amber-500/15 px-2 py-0.2 text-[11px] font-medium text-amber-800 dark:text-amber-300"
                  >
                    {QA_LABEL[c]}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
});

function shortTime(ms: number): string {
  return msToSrtTimecode(ms).split(",")[0];
}
