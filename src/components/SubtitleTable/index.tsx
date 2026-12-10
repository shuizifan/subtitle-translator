"use client";

import { memo, useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import { useAppStore } from "@/store";
import { msToSrtTimecode } from "@/core/time";
import { QA_LABEL, type QaCode } from "@/core/qa";
import { useExport } from "@/lib/useExport";
import { useTranslator } from "@/lib/useTranslator";
import { deriveBaseName } from "@/core/naming";
import { adjacentFailedId, getFailedEntryIds } from "@/core/navigation";
import { StagePreview } from "@/components/ui/StagePreview";

type FilterMode = "all" | "untranslated" | "failed" | "qa" | "excluded";

const ROW_SCROLL_MARGIN: CSSProperties = {
  scrollMarginTop: "calc(var(--sticky-header-height, 0px) + 5rem)",
};

export function SubtitleTable() {
  const document = useAppStore((s) => s.document);
  const fileName = useAppStore((s) => s.fileName);
  const exportBaseName = useAppStore((s) => s.exportBaseName);
  const setExportBaseName = useAppStore((s) => s.setExportBaseName);
  const updateTranslation = useAppStore((s) => s.updateTranslation);
  const failedIds = useAppStore((s) => s.failedIds);
  const qaFindings = useAppStore((s) => s.qaFindings);
  const restoreExcluded = useAppStore((s) => s.restoreExcluded);
  const toggleEntryExcluded = useAppStore((s) => s.toggleEntryExcluded);
  const translateError = useAppStore((s) => s.translateError);
  const detectedLang = useAppStore((s) => s.detectedLang);
  const bilingual = useAppStore((s) => s.bilingual);
  const style = useAppStore((s) => s.style);
  const assStyle = useAppStore((s) => s.assStyle);
  const busy = useAppStore((s) => s.phase === "translating" || s.queueRunning || s.glossaryStatus === "building");
  useAppStore((s) => s.params);
  useAppStore((s) => s.docVersion);
  useAppStore((s) => s.progress);

  const { previewSuffix, exportBilingual, exportTranslated } = useExport();
  const { retranslate } = useTranslator();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [showStage, setShowStage] = useState(false);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [query, setQuery] = useState("");
  const [failureCursor, setFailureCursor] = useState<{ taskId: string; id: number } | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  const onCommit = useCallback(
    (id: number, text: string) => {
      const cur = useAppStore.getState().document?.entries.find((e) => e.id === id);
      if (cur && (cur.translatedText ?? "") !== text) updateTranslation(id, text);
      setEditingId(null);
    },
    [updateTranslation],
  );
  const onStartEdit = useCallback((id: number) => {
    setEditingId(id);
    setPreviewId(id);
  }, []);
  const onCancel = useCallback(() => setEditingId(null), []);
  const onRetranslateOne = useCallback(
    (id: number) => {
      void retranslate([id]);
    },
    [retranslate],
  );

  const qaMap = useMemo(() => new Map(qaFindings.map((f) => [f.id, f.codes])), [qaFindings]);

  if (!document) return null;

  const navigableFailures = getFailedEntryIds(document.entries, failedIds);
  const failedSet = new Set(navigableFailures);
  const currentFailureId = failureCursor?.taskId === document.taskId ? failureCursor.id : null;
  const currentFailureIndex = currentFailureId === null ? -1 : navigableFailures.indexOf(currentFailureId);

  const jumpToRow = (id: number) => {
    const scrollRow = () => {
      const row = tableRef.current?.querySelector<HTMLElement>(`[data-subtitle-id="${id}"]`);
      if (!row) return false;
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: "center", behavior: "instant" });
      requestAnimationFrame(() => row.scrollIntoView({ block: "center", behavior: "instant" }));
      return true;
    };
    if (!scrollRow()) {
      setFilter("all");
      setQuery("");
      requestAnimationFrame(() => {
        scrollRow();
      });
    }
  };

  const jumpToFailure = (direction: 1 | -1) => {
    const id = adjacentFailedId(navigableFailures, currentFailureId, direction);
    if (id === null) return;
    setFailureCursor({ taskId: document.taskId, id });
    jumpToRow(id);
  };

  const totalCount = document.entries.length;
  const excludedCount = document.entries.filter((e) => e.excluded).length;
  const activeEntries = document.entries.filter((e) => !e.excluded && e.originalText.trim() !== "");
  const translatedCount = activeEntries.filter((e) => e.translatedText?.trim()).length;
  const untranslatedCount = activeEntries.length - translatedCount;
  const qaCount = qaFindings.length;
  const defaultBaseName = deriveBaseName(fileName ?? "subtitle");

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const idQuery = normalizedQuery.startsWith("#") ? Number.parseInt(normalizedQuery.slice(1), 10) : Number.NaN;

  const visibleEntries = document.entries.filter((e) => {
    if (filter === "untranslated" && (e.excluded || !e.originalText.trim() || !!e.translatedText?.trim())) return false;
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

  const stageEntry =
    (previewId != null ? document.entries.find((e) => e.id === previewId) : undefined) ??
    document.entries.find((e) => !e.excluded && e.translatedText?.trim()) ??
    document.entries.find((e) => !e.excluded && e.originalText.trim());

  const filterChips: { key: FilterMode; label: string; count: number; alert?: boolean }[] = [
    { key: "all", label: "全部", count: totalCount },
    { key: "untranslated", label: "未译", count: untranslatedCount },
    { key: "failed", label: "失败", count: navigableFailures.length, alert: navigableFailures.length > 0 },
    { key: "qa", label: "体检可疑", count: qaCount, alert: qaCount > 0 },
    { key: "excluded", label: "已排除", count: excludedCount },
  ];

  return (
    <section className="workspace-shell min-w-0 pb-12 pt-3.5" aria-label="字幕编辑区">
      {/* 1. 字幕文档信息与导出命名工作舱 */}
      <div className="glass-panel mb-3.5 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-lg font-bold leading-7 tracking-tight text-slate-900 [overflow-wrap:anywhere] sm:text-xl dark:text-white">
              {fileName}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span className="glass-subtle rounded-full px-2.5 py-0.5 tabular-nums">
                共 {totalCount} 行
              </span>
              <span className="glass-subtle rounded-full px-2.5 py-0.5 tabular-nums text-emerald-700 dark:text-emerald-300">
                已译 {translatedCount} 行
              </span>
              {untranslatedCount > 0 && (
                <span className="glass-subtle rounded-full px-2.5 py-0.5 tabular-nums">
                  待译 {untranslatedCount} 行
                </span>
              )}
              {excludedCount > 0 && (
                <span className="glass-subtle rounded-full px-2.5 py-0.5 tabular-nums text-slate-500 dark:text-slate-400">
                  已排除 {excludedCount} 行
                </span>
              )}
              {navigableFailures.length > 0 && (
                <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 font-medium tabular-nums text-red-700 dark:text-red-300">
                  失败 {navigableFailures.length} 行
                </span>
              )}
              {detectedLang && detectedLang !== "auto" && (
                <span className="glass-subtle rounded-full px-2.5 py-0.5">
                  检测语种：{detectedLang}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={showStage}
              onClick={() => setShowStage((v) => !v)}
              className={`btn-secondary min-h-9 px-3 py-1.5 text-xs ${
                showStage ? "border-teal-500/50 bg-teal-500/15 text-teal-900 dark:text-teal-200" : ""
              }`}
            >
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="2" y="4" width="20" height="14" rx="2.5" />
                <path d="M7 14h10M9 11h6" strokeLinecap="round" />
              </svg>
              <span>银幕双语预览</span>
            </button>
            <button
              type="button"
              onClick={exportBilingual}
              className="btn-primary min-h-9 px-3.5 py-1.5 text-xs"
            >
              导出双语
            </button>
            <button
              type="button"
              onClick={exportTranslated}
              className="btn-secondary min-h-9 px-3 py-1.5 text-xs"
            >
              导出仅译文
            </button>
          </div>
        </div>

        {/* 实时银幕双语预览（按需展开） */}
        {showStage && (
          <div className="mt-4">
            <StagePreview
              compact
              bilingual={bilingual}
              style={style}
              assStyle={assStyle}
              sourceFormat={document.sourceFormat}
              sampleOriginal={stageEntry?.originalText}
              sampleTranslated={stageEntry?.translatedText}
            />
          </div>
        )}

        {/* 导出文件名前缀与后缀实时预览 */}
        <div className="glass-subtle mt-3.5 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
          <label
            htmlFor="export-base-name"
            className="col-span-2 text-xs font-semibold text-slate-600 sm:col-span-1 dark:text-slate-300"
          >
            导出文件名前缀
          </label>
          <input
            id="export-base-name"
            data-1p-ignore="true"
            autoComplete="off"
            className="input min-w-0 py-1.5 text-xs sm:text-sm"
            value={exportBaseName}
            onChange={(event) => setExportBaseName(event.target.value)}
            aria-describedby="export-suffix-preview"
          />
          <button
            type="button"
            className="btn-secondary min-h-9 whitespace-nowrap px-3 py-1.5 text-xs"
            disabled={exportBaseName === defaultBaseName}
            onClick={() => setExportBaseName(defaultBaseName)}
          >
            恢复默认
          </button>
          <div
            id="export-suffix-preview"
            className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 sm:col-span-2 sm:col-start-2 dark:text-slate-400"
          >
            <span className="min-w-0 break-all">
              双语：<code className="font-mono text-teal-700 dark:text-teal-300">{exportBaseName || defaultBaseName}{previewSuffix("bilingual")}</code>
            </span>
            <span className="min-w-0 break-all">
              仅译文：<code className="font-mono text-slate-700 dark:text-slate-300">{exportBaseName || defaultBaseName}{previewSuffix("translated")}</code>
            </span>
          </div>
        </div>
      </div>

      {/* 2. 失败原因告警与悬浮失败定位条 */}
      {translateError && navigableFailures.length > 0 && (
        <div className="glass-panel mb-3 border-amber-400/45 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-400/35 dark:text-amber-200">
          ⚠ 有条目未翻译成功，最后一次失败原因：{translateError}
        </div>
      )}

      {navigableFailures.length > 0 && (
        <div
          style={{ top: "calc(var(--sticky-header-height, 0px) + 0.5rem)" }}
          className="glass-bar sticky z-20 mb-3.5 flex flex-wrap items-center gap-2 rounded-2xl border-red-400/45 px-3.5 py-2 dark:border-red-400/35"
        >
          <span className="mr-auto text-xs font-semibold text-red-700 sm:text-sm dark:text-red-300" role="status" aria-live="polite">
            翻译失败 {navigableFailures.length} 行
            {currentFailureIndex >= 0
              ? ` · 第 ${currentFailureIndex + 1} / ${navigableFailures.length} 处（#${currentFailureId}）`
              : ""}
          </span>
          <button
            type="button"
            className="btn-primary min-h-8 rounded-xl px-3 py-1 text-xs"
            disabled={busy}
            onClick={() => void retranslate(navigableFailures)}
          >
            重译全部失败行
          </button>
          <button
            type="button"
            className="btn-secondary min-h-8 rounded-xl px-2.5 py-1 text-xs"
            onClick={() => jumpToFailure(-1)}
            aria-label="跳转到上一处翻译失败行"
          >
            ↑ 上一处
          </button>
          <button
            type="button"
            className="btn-secondary min-h-8 rounded-xl px-2.5 py-1 text-xs"
            onClick={() => jumpToFailure(1)}
            aria-label="跳转到下一处翻译失败行"
          >
            ↓ 下一处
          </button>
        </div>
      )}

      {/* 3. 多维筛选胶囊与即时搜索栏 */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
        <div role="group" aria-label="字幕行筛选" className="glass-subtle flex flex-wrap items-center gap-1 p-1">
          {filterChips.map((chip) => {
            const active = filter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(chip.key)}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-800 dark:text-white dark:ring-white/15"
                    : chip.alert
                      ? "text-red-700 hover:bg-white/60 dark:text-red-300 dark:hover:bg-white/10"
                      : "text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10"
                }`}
              >
                <span>{chip.label}</span>
                <span className="rounded-full bg-slate-900/5 px-1.5 py-0.2 text-[11px] tabular-nums dark:bg-white/10">
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative flex min-w-[220px] flex-1 items-center sm:max-w-xs">
          <svg
            aria-hidden="true"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="pointer-events-none absolute left-3 text-slate-400"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            aria-label="搜索字幕原文、译文或行号"
            placeholder="搜索原文、译文或 #行号…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input py-1.5 pl-9 pr-8 text-xs sm:text-sm"
          />
          {query && (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => setQuery("")}
              className="absolute right-2.5 rounded-md p-0.5 text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* 4. 字幕双栏对照液态玻璃表格 */}
      <div ref={tableRef} className="glass-panel overflow-hidden">
        <div className="hidden grid-cols-[44px_150px_minmax(0,1fr)_minmax(0,1fr)] gap-3 border-b border-slate-200/70 bg-white/45 px-4 py-3 text-xs font-semibold text-slate-600 sm:grid dark:border-white/10 dark:bg-slate-900/45 dark:text-slate-300">
          <div className="text-right">序号</div>
          <div className="text-right">时间轴</div>
          <div>原文</div>
          <div className="pl-2.5">
            译文
            <span className="ml-2 font-normal text-slate-400 dark:text-slate-500">点击任意行直接编辑</span>
          </div>
        </div>

        {visibleEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">没有符合当前筛选或搜索条件的字幕行</p>
            <button
              type="button"
              onClick={() => {
                setFilter("all");
                setQuery("");
              }}
              className="btn-secondary mt-3 min-h-8 px-3 py-1 text-xs"
            >
              显示全部字幕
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
                activeFailure={failedSet.has(e.id) && currentFailureId === e.id}
                qaCodes={qaMap.get(e.id)}
                excluded={!!e.excluded}
                excludedReason={e.excludedReason}
                busy={busy}
                onRestore={restoreExcluded}
                onToggleExclude={toggleEntryExcluded}
                onRetranslateOne={onRetranslateOne}
                onFocusPreview={setPreviewId}
                editing={editingId === e.id}
                onStartEdit={onStartEdit}
                onCommit={onCommit}
                onCancel={onCancel}
              />
            ))}
          </div>
        )}
      </div>
    </section>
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
  onToggleExclude: (id: number) => void;
  onRetranslateOne: (id: number) => void;
  onFocusPreview: (id: number) => void;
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
  onToggleExclude,
  onRetranslateOne,
  onFocusPreview,
  onCancel,
}: RowProps) {
  const cancelled = useRef(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

  const finishEdit = () => requestAnimationFrame(() => editButton.current?.focus({ preventScroll: true }));
  const durationSec = Math.max(0.1, (end - start) / 1000).toFixed(1);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(translated || original);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore
    }
  };

  return (
    <div
      data-subtitle-id={id}
      tabIndex={-1}
      style={ROW_SCROLL_MARGIN}
      onMouseEnter={() => {
        if (translated.trim()) onFocusPreview(id);
      }}
      className={`group grid min-w-0 grid-cols-[44px_minmax(0,1fr)] gap-x-3 gap-y-2 border-b border-slate-200/55 px-4 py-3 text-[15px] leading-6 outline-none transition-colors last:border-b-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500 sm:grid-cols-[44px_150px_minmax(0,1fr)_minmax(0,1fr)] sm:py-2.5 dark:border-white/10 ${
        deferred ? "subtitle-row-deferred" : ""
      } ${
        activeFailure
          ? "bg-red-500/12 ring-2 ring-inset ring-red-400/70 dark:bg-red-500/15"
          : excluded
            ? "bg-slate-900/[0.03] text-slate-400 dark:bg-white/[0.02]"
            : "hover:bg-white/55 dark:hover:bg-white/[0.04]"
      }`}
    >
      {/* 序号 */}
      <div className="pt-1 font-mono text-xs tabular-nums text-slate-400 sm:text-right dark:text-slate-500">
        #{id}
      </div>

      {/* 时间轴与持续时长 */}
      <div
        className="flex flex-wrap items-center gap-1.5 pt-1 font-mono text-[12px] tabular-nums text-slate-500 sm:flex-col sm:items-end sm:gap-0.5 dark:text-slate-400"
        aria-label={`时间 ${shortTime(start)} 至 ${shortTime(end)}`}
      >
        <span>
          {shortTime(start)} <span aria-hidden="true">–</span> {shortTime(end)}
        </span>
        <span className="rounded bg-slate-900/5 px-1.5 py-0.2 text-[10px] text-slate-400 dark:bg-white/10 dark:text-slate-400">
          {durationSec}s
        </span>
      </div>

      {/* 原文 */}
      <div
        className={`col-span-2 min-w-0 whitespace-pre-wrap break-words pt-1 [overflow-wrap:anywhere] sm:col-span-1 ${
          excluded
            ? "text-slate-400 line-through decoration-slate-300 dark:decoration-slate-600"
            : "text-slate-700 dark:text-slate-200"
        }`}
      >
        <span className="mb-1 block text-xs font-medium text-slate-400 sm:hidden">原文</span>
        {original}
      </div>

      {/* 译文与快捷行级操作 */}
      <div className="col-span-2 min-w-0 sm:col-span-1">
        <span className="mb-1 block text-xs font-medium text-slate-400 sm:hidden">译文</span>
        {excluded ? (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-400">
            <span className="rounded-full bg-slate-500/10 px-2.5 py-0.5">
              已排除（{excludedReason ?? "非台词"}）
            </span>
            <button
              type="button"
              className="font-medium text-teal-700 hover:underline dark:text-teal-300"
              onClick={() => onRestore(id)}
            >
              恢复参与翻译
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
              className="input min-h-[60px] resize-y px-2.5 py-1.5 text-[15px] leading-6"
            />
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>Ctrl/⌘ + Enter 保存 · Esc 取消</span>
              <div className="flex items-center gap-1.5">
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
          <div className="relative">
            <button
              ref={editButton}
              type="button"
              aria-label={`编辑第 ${id} 行译文`}
              onClick={() => {
                cancelled.current = false;
                onStartEdit(id);
              }}
              title={qaCodes?.map((c) => QA_LABEL[c]).join("、")}
              className={`w-full min-w-0 min-h-[40px] cursor-text whitespace-pre-wrap break-words rounded-xl border px-2.5 py-1 text-left transition [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:min-h-[34px] ${
                failed
                  ? "border-red-400/60 bg-red-500/[0.06] text-red-600 dark:border-red-400/50 dark:text-red-300"
                  : qaCodes && qaCodes.length > 0
                    ? "border-amber-400/70 bg-amber-500/10 text-slate-900 dark:border-amber-400/55 dark:bg-amber-400/10 dark:text-slate-100"
                    : "border-transparent text-slate-900 hover:border-slate-300/70 hover:bg-white/65 dark:text-slate-100 dark:hover:border-white/15 dark:hover:bg-white/[0.05]"
              }`}
            >
              {translated || (
                <span className="text-slate-400 dark:text-slate-500">
                  {failed ? "翻译失败，点击手动补译" : "—"}
                </span>
              )}
            </button>

            {/* 体检命中标签 + 悬停行级快捷按钮 */}
            <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5 empty:hidden">
              {qaCodes && qaCodes.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {qaCodes.map((c) => (
                    <span
                      key={c}
                      className="rounded-full bg-amber-500/15 px-2 py-0.2 text-[11px] font-medium text-amber-800 dark:text-amber-300"
                    >
                      {QA_LABEL[c]}
                    </span>
                  ))}
                </div>
              ) : null}

              <div className="ml-auto hidden items-center gap-1 text-[11px] text-slate-400 group-focus-within:flex group-hover:flex">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onRetranslateOne(id)}
                  className="rounded-md px-1.5 py-0.5 hover:bg-teal-500/15 hover:text-teal-700 disabled:opacity-40 dark:hover:text-teal-300"
                  title="单独重新翻译此行"
                >
                  重译
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="rounded-md px-1.5 py-0.5 hover:bg-slate-500/15 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {copied ? "已复制" : "复制"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onToggleExclude(id)}
                  className="rounded-md px-1.5 py-0.5 hover:bg-red-500/10 hover:text-red-600 disabled:opacity-40 dark:hover:text-red-300"
                  title="排除此行（不参与翻译与导出）"
                >
                  排除
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

function shortTime(ms: number): string {
  return msToSrtTimecode(ms).split(",")[0];
}
