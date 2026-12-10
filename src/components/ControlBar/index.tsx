"use client";

import { getActiveProfile, useAppStore } from "@/store";
import { useTranslator } from "@/lib/useTranslator";
import type { SettingsTab } from "@/components/SettingsDialog";

export const SOURCE_LANGS = [
  { value: "auto", label: "自动检测" },
  { value: "English", label: "英语" },
  { value: "German", label: "德语" },
  { value: "Japanese", label: "日语" },
  { value: "Korean", label: "韩语" },
  { value: "French", label: "法语" },
  { value: "Spanish", label: "西班牙语" },
  { value: "Russian", label: "俄语" },
  { value: "Italian", label: "意大利语" },
  { value: "Portuguese", label: "葡萄牙语" },
  { value: "Dutch", label: "荷兰语" },
  { value: "Swedish", label: "瑞典语" },
  { value: "Polish", label: "波兰语" },
  { value: "Czech", label: "捷克语" },
  { value: "Turkish", label: "土耳其语" },
  { value: "Arabic", label: "阿拉伯语" },
  { value: "Greek", label: "希腊语" },
  { value: "Hebrew", label: "希伯来语" },
  { value: "Thai", label: "泰语" },
  { value: "Chinese", label: "中文" },
];

export const TARGET_LANGS = [
  { value: "Simplified Chinese", label: "简体中文" },
  { value: "Traditional Chinese", label: "繁体中文" },
  { value: "English", label: "英语" },
  { value: "Japanese", label: "日语" },
  { value: "Korean", label: "韩语" },
];

const LANG_LABEL_MAP: Record<string, string> = Object.fromEntries([
  ...SOURCE_LANGS.map((l) => [l.value, l.label]),
  ...TARGET_LANGS.map((l) => [l.value, l.label]),
]);

function targetToSource(target: string): string | null {
  if (target === "Simplified Chinese" || target === "Traditional Chinese") return "Chinese";
  if (SOURCE_LANGS.some((s) => s.value === target)) return target;
  return null;
}

function sourceToTarget(source: string, detected: string | null): string | null {
  const actual = source === "auto" ? detected : source;
  if (!actual || actual === "auto") return null;
  if (actual === "Chinese") return "Simplified Chinese";
  if (TARGET_LANGS.some((t) => t.value === actual)) return actual;
  return null;
}

export function ControlBar({ onOpenSettings }: { onOpenSettings: (tab?: SettingsTab) => void }) {
  const profiles = useAppStore((s) => s.apiProfiles);
  const activeId = useAppStore((s) => s.activeProfileId);
  const selectProfile = useAppStore((s) => s.selectProfile);
  const params = useAppStore((s) => s.params);
  const setSourceLang = useAppStore((s) => s.setSourceLang);
  const setTargetLang = useAppStore((s) => s.setTargetLang);
  const detectedLang = useAppStore((s) => s.detectedLang);
  const glossaryCount = useAppStore((s) => s.glossary.length);
  const phase = useAppStore((s) => s.phase);
  const queueRunning = useAppStore((s) => s.queueRunning);
  const glossaryBuilding = useAppStore((s) => s.glossaryStatus === "building");
  const document = useAppStore((s) => s.document);
  const clearTranslations = useAppStore((s) => s.clearTranslations);
  useAppStore((s) => s.docVersion);

  const { start, cancel, error } = useTranslator();
  const active = useAppStore(getActiveProfile);

  const translatableEntries =
    document?.entries.filter((e) => !e.excluded && e.originalText.trim() !== "") ?? [];
  const remaining = translatableEntries.filter(
    (e) => e.translatedText == null || e.translatedText === "",
  ).length;
  const translatedCount = translatableEntries.length - remaining;

  const hasValidApi = !!active && !!active.baseURL && !!active.apiKey.trim() && !!active.model;
  const locked = phase === "translating" || queueRunning || glossaryBuilding;
  const canTranslate = hasValidApi && remaining > 0 && !locked;

  const swappedSource = targetToSource(params.targetLang);
  const swappedTarget = sourceToTarget(params.sourceLang, detectedLang);
  const canSwapLangs = !!swappedSource && !!swappedTarget && swappedSource !== (params.sourceLang === "auto" ? detectedLang : params.sourceLang);

  const handleSwapLangs = () => {
    if (!canSwapLangs || !swappedSource || !swappedTarget || locked) return;
    setSourceLang(swappedSource);
    setTargetLang(swappedTarget);
  };

  const handleRetranslateAll = () => {
    if (locked || translatableEntries.length === 0) return;
    if (!window.confirm(`确定清空当前已有的 ${translatedCount} 行译文并重新翻译整份字幕吗？`)) return;
    clearTranslations(translatableEntries.map((e) => e.id));
    void start();
  };

  return (
    <div className="border-t border-slate-200/60 px-3.5 py-2.5 sm:px-5 dark:border-white/10">
      <div className="flex flex-wrap items-center gap-2.5 lg:flex-nowrap lg:gap-3">
        {/* 1. AI 翻译服务选择器 */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:min-w-[230px] lg:max-w-[340px]">
          {profiles.length > 0 ? (
            <>
              <label htmlFor="translation-service" className="sr-only">
                翻译服务
              </label>
              <select
                id="translation-service"
                aria-label="翻译服务"
                className="input min-w-0 flex-1 truncate py-2 text-xs font-medium sm:text-sm"
                disabled={locked}
                value={activeId ?? ""}
                onChange={(e) => selectProfile(e.target.value)}
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.model ? ` · ${p.model}` : "（未选模型）"}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onOpenSettings("service")}
                disabled={locked}
                title="管理翻译服务与模型参数"
                aria-label="管理翻译服务与模型参数"
                className="btn-secondary h-10 w-10 shrink-0 px-0"
              >
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onOpenSettings("service")}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-teal-500/50 bg-teal-500/10 px-3 text-sm font-medium text-teal-800 transition hover:bg-teal-500/15 dark:border-teal-400/45 dark:bg-teal-400/10 dark:text-teal-200 dark:hover:bg-teal-400/20"
            >
              <span>+ 配置 AI 翻译服务</span>
            </button>
          )}
        </div>

        {/* 2. 原文语言 ⇄ 译文语言 液态配对舱 */}
        <div className="glass-subtle flex w-full min-w-0 items-center gap-1 rounded-2xl p-1 sm:w-auto">
          <label htmlFor="source-language" className="sr-only">
            原文语言
          </label>
          <select
            id="source-language"
            aria-label="原文语言"
            disabled={locked}
            value={params.sourceLang}
            onChange={(e) => setSourceLang(e.target.value)}
            className="min-w-0 flex-1 cursor-pointer rounded-xl border-0 bg-transparent px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none hover:bg-white/65 focus:bg-white/85 sm:w-[136px] sm:flex-none sm:text-sm dark:text-slate-100 dark:hover:bg-white/10 dark:focus:bg-slate-800/90"
          >
            {SOURCE_LANGS.map((l) => (
              <option key={l.value} value={l.value} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                {l.value === "auto" && detectedLang && detectedLang !== "auto"
                  ? `自动 (${LANG_LABEL_MAP[detectedLang] ?? detectedLang})`
                  : l.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!canSwapLangs || locked}
            onClick={handleSwapLangs}
            title={canSwapLangs ? "互换原文与译文语言" : "翻译方向：原文 → 译文"}
            aria-label={canSwapLangs ? "互换原文与译文语言" : "翻译方向"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs text-slate-500 transition enabled:hover:bg-white/80 enabled:hover:text-teal-700 disabled:opacity-50 dark:text-slate-400 dark:enabled:hover:bg-white/10 dark:enabled:hover:text-teal-300"
          >
            {canSwapLangs ? "⇄" : "→"}
          </button>

          <label htmlFor="target-language" className="sr-only">
            译文语言
          </label>
          <select
            id="target-language"
            aria-label="译文语言"
            disabled={locked}
            value={params.targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="min-w-0 flex-1 cursor-pointer rounded-xl border-0 bg-transparent px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none hover:bg-white/65 focus:bg-white/85 sm:w-[122px] sm:flex-none sm:text-sm dark:text-slate-100 dark:hover:bg-white/10 dark:focus:bg-slate-800/90"
          >
            {TARGET_LANGS.map((l) => (
              <option key={l.value} value={l.value} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                {l.label}
              </option>
            ))}
          </select>
        </div>

        {/* 3. 快捷引擎参数状态胶囊 */}
        <button
          type="button"
          onClick={() => onOpenSettings("params")}
          title="调整并发数、批次大小与上下文行数"
          className="glass-pill hidden h-10 px-3 text-xs xl:inline-flex hover:bg-white/90 dark:hover:bg-slate-800/90"
        >
          <span className="text-slate-500 dark:text-slate-400">引擎</span>
          <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
            {params.concurrency} 并发 · {params.batchSize} 行/批
          </span>
          {params.useGlossary && glossaryCount > 0 && (
            <span className="rounded-full bg-teal-500/15 px-1.5 py-0.5 text-[11px] text-teal-700 dark:text-teal-300">
              术语 {glossaryCount}
            </span>
          )}
        </button>

        {/* 4. 主翻译动作按钮组 */}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {phase === "translating" ? (
            <button type="button" className="btn-danger whitespace-nowrap" onClick={cancel}>
              <span className="inline-block h-2 w-2 rounded-sm bg-current" />
              停止翻译
            </button>
          ) : !hasValidApi ? (
            <button
              type="button"
              className="btn-primary whitespace-nowrap"
              onClick={() => onOpenSettings("service")}
            >
              配置服务以开始翻译
            </button>
          ) : remaining === 0 && translatableEntries.length > 0 ? (
            <div className="flex items-center gap-2">
              <span className="glass-pill h-10 border-emerald-500/30 bg-emerald-500/12 px-3 text-emerald-700 dark:text-emerald-300">
                ✓ 已全部翻译
              </span>
              <button
                type="button"
                disabled={locked}
                onClick={handleRetranslateAll}
                className="btn-secondary whitespace-nowrap text-xs"
              >
                全片重译
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn-primary whitespace-nowrap"
              onClick={start}
              disabled={!canTranslate}
            >
              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" />
              </svg>
              <span>
                {translatedCount > 0 ? `继续翻译 (${remaining})` : `开始翻译 (${remaining})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-2 flex items-center gap-2 rounded-xl border border-red-400/35 bg-red-500/10 px-3 py-1.5 text-xs text-red-700 dark:text-red-300"
        >
          <span aria-hidden="true">⚠</span>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
