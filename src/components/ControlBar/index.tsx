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
  const canSwapLangs =
    !!swappedSource &&
    !!swappedTarget &&
    swappedSource !== (params.sourceLang === "auto" ? detectedLang : params.sourceLang);

  const handleSwapLangs = () => {
    if (!canSwapLangs || !swappedSource || !swappedTarget || locked) return;
    setSourceLang(swappedSource);
    setTargetLang(swappedTarget);
  };

  const handleRetranslateAll = () => {
    if (locked || translatableEntries.length === 0) return;
    if (!window.confirm(`确定清空已有的 ${translatedCount} 行译文并重新翻译吗？`)) return;
    clearTranslations(translatableEntries.map((e) => e.id));
    void start();
  };

  return (
    <div className="border-t border-slate-200/65 px-3.5 py-2 sm:px-5 dark:border-white/10">
      <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:gap-3">
        {/* 服务选择 */}
        <div className="min-w-0 flex-1 sm:min-w-[210px] lg:max-w-[320px]">
          {profiles.length > 0 ? (
            <select
              id="translation-service"
              aria-label="翻译服务"
              className="input min-w-0 truncate text-xs font-medium sm:text-sm"
              disabled={locked}
              value={activeId ?? ""}
              onChange={(e) => selectProfile(e.target.value)}
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.model ? ` · ${p.model}` : ""}
                </option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              onClick={() => onOpenSettings("service")}
              className="w-full rounded-xl border border-dashed border-teal-500/50 bg-teal-500/10 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-500/15 dark:border-teal-400/40 dark:text-teal-200"
            >
              + 添加翻译服务
            </button>
          )}
        </div>

        {/* 原文 ⇄ 译文 */}
        <div className="glass-subtle flex w-full min-w-0 items-center gap-1 p-0.5 sm:w-auto">
          <select
            id="source-language"
            aria-label="原文语言"
            disabled={locked}
            value={params.sourceLang}
            onChange={(e) => setSourceLang(e.target.value)}
            className="min-w-0 flex-1 cursor-pointer rounded-lg border-0 bg-transparent px-2.5 py-1 text-xs font-medium text-slate-800 outline-none hover:bg-white/70 focus:bg-white sm:w-[132px] sm:flex-none sm:text-sm dark:text-slate-100 dark:hover:bg-white/10 dark:focus:bg-slate-800"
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
            title={canSwapLangs ? "互换语言" : undefined}
            aria-label="互换语言"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs text-slate-400 enabled:hover:bg-white/80 enabled:hover:text-teal-700 disabled:opacity-50 dark:enabled:hover:bg-white/10 dark:enabled:hover:text-teal-300"
          >
            {canSwapLangs ? "⇄" : "→"}
          </button>

          <select
            id="target-language"
            aria-label="译文语言"
            disabled={locked}
            value={params.targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="min-w-0 flex-1 cursor-pointer rounded-lg border-0 bg-transparent px-2.5 py-1 text-xs font-medium text-slate-800 outline-none hover:bg-white/70 focus:bg-white sm:w-[116px] sm:flex-none sm:text-sm dark:text-slate-100 dark:hover:bg-white/10 dark:focus:bg-slate-800"
          >
            {TARGET_LANGS.map((l) => (
              <option key={l.value} value={l.value} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                {l.label}
              </option>
            ))}
          </select>
        </div>

        {/* 主翻译动作按钮 */}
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
              配置服务
            </button>
          ) : remaining === 0 && translatableEntries.length > 0 ? (
            <div className="flex items-center gap-2">
              <span className="glass-pill h-9 border-emerald-400/35 bg-emerald-500/12 px-3 text-emerald-700 dark:text-emerald-300">
                ✓ 已译完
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
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" />
              </svg>
              <span>{translatedCount > 0 ? `继续翻译 (${remaining})` : `开始翻译 (${remaining})`}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-1.5 text-xs text-red-600 dark:text-red-400">
          ⚠ {error}
        </div>
      )}
    </div>
  );
}
