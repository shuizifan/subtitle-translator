"use client";

import { useEffect, useRef, useState } from "react";
import { getActiveProfile, useAppStore } from "@/store";
import { useFileIntake } from "@/lib/useFileIntake";
import { useExport } from "@/lib/useExport";
import { useSubtitleLoaderContext } from "@/lib/SubtitleLoaderContext";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { GlassMenu, GlassMenuItem, GlassMenuLabel, GlassMenuSeparator } from "@/components/ui/GlassMenu";
import { siteConfig } from "@/config/site";
import { TranslationProgress } from "@/components/TranslationProgress";
import type { SettingsTab } from "@/components/SettingsDialog";

const ENCODINGS = ["auto", "utf-8", "gbk", "gb18030", "big5", "shift_jis", "utf-16le", "utf-16be"] as const;

export function Toolbar({ onOpenSettings }: { onOpenSettings: (tab?: SettingsTab) => void }) {
  const document = useAppStore((s) => s.document);
  const hasDoc = document != null;
  const exportBaseName = useAppStore((s) => s.exportBaseName);
  const detectedEncoding = useAppStore((s) => s.detectedEncoding);
  const reset = useAppStore((s) => s.reset);
  const busy = useAppStore((s) => s.phase === "translating" || s.queueRunning || s.glossaryStatus === "building");
  const activeProfile = useAppStore(getActiveProfile);
  useAppStore((s) => s.params);
  useAppStore((s) => s.bilingual);

  const { accept } = useFileIntake();
  const { exportTranslated, exportBilingual, previewSuffix } = useExport();
  const { reloadWithEncoding, hasBytes } = useSubtitleLoaderContext();
  const fileInput = useRef<HTMLInputElement>(null);
  const dirInput = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const apiReady = !!activeProfile && !!activeProfile.baseURL && !!activeProfile.apiKey.trim() && !!activeProfile.model;

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const measure = () =>
      window.document.documentElement.style.setProperty("--toolbar-height", `${header.getBoundingClientRect().height + 16}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => {
      observer.disconnect();
      window.document.documentElement.style.removeProperty("--toolbar-height");
    };
  }, []);

  const handleCloseDoc = () => {
    if (busy) return;
    const hasTranslated = document?.entries.some((e) => e.translatedText?.trim());
    if (hasTranslated && !window.confirm("确定关闭当前字幕吗？未导出的译文将丢失。")) return;
    reset();
  };

  const handleCopyAll = async () => {
    if (!document) return;
    const lines = document.entries
      .filter((e) => !e.excluded && (e.translatedText?.trim() || e.originalText.trim()))
      .map((e) => e.translatedText?.trim() || e.originalText.trim());
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // ignore
    }
  };

  const baseForPreview = exportBaseName.trim() || "subtitle";

  return (
    <header ref={headerRef} className="relative z-20 px-3.5 py-2.5 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 lg:flex-nowrap lg:gap-4">
        {/* 品牌徽标与格式胶囊 */}
        <div className="flex min-w-0 items-center gap-2.5">
          {siteConfig.logoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={siteConfig.logoSrc}
              alt={siteConfig.name}
              className="h-8 w-8 shrink-0 rounded-xl object-contain shadow-sm ring-1 ring-white/50 dark:ring-white/15"
            />
          ) : (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 via-sky-500 to-indigo-600 text-sm font-bold text-white shadow-sm">
              {siteConfig.logoText}
            </span>
          )}
          <span className="truncate text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {siteConfig.name}
          </span>
          {document && (
            <span className="hidden items-center gap-1 rounded-full border border-teal-500/25 bg-teal-500/10 px-2 py-0.5 font-mono text-[11px] font-medium uppercase text-teal-800 sm:inline-flex dark:border-teal-400/25 dark:bg-teal-400/15 dark:text-teal-200">
              {document.sourceFormat}
              {detectedEncoding ? <span className="opacity-70">· {detectedEncoding}</span> : null}
            </span>
          )}
        </div>

        {/* 中部：状态与进度双区胶囊 */}
        <div className="order-3 w-full min-w-0 lg:order-2 lg:mx-auto lg:w-auto lg:max-w-lg lg:flex-1">
          <TranslationProgress />
        </div>

        {/* 右侧：打开 / 导出 / 主题 / 设置 */}
        <div className="order-2 ml-auto flex shrink-0 items-center gap-2 lg:order-3 lg:ml-0">
          <input
            ref={fileInput}
            type="file"
            accept=".srt,.ass,.ssa,.vtt,.lrc"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length) void accept(files);
              e.target.value = "";
            }}
          />
          <input
            ref={dirInput}
            type="file"
            className="hidden"
            multiple
            // @ts-expect-error webkitdirectory
            webkitdirectory=""
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length) void accept(files);
              e.target.value = "";
            }}
          />

          <GlassMenu
            label="打开"
            disabled={busy}
            widthClass={hasDoc && hasBytes ? "w-72" : "min-w-40"}
            icon={
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
              </svg>
            }
          >
            {(close) => (
              <>
                <GlassMenuItem
                  label="打开字幕文件…"
                  onClick={() => {
                    close();
                    fileInput.current?.click();
                  }}
                />
                <GlassMenuItem
                  label="打开文件夹（批量）…"
                  onClick={() => {
                    close();
                    dirInput.current?.click();
                  }}
                />
                {hasDoc && hasBytes && (
                  <>
                    <GlassMenuSeparator />
                    <GlassMenuLabel>切换编码重解析</GlassMenuLabel>
                    <div className="flex flex-wrap gap-1 px-2.5 py-1">
                      {ENCODINGS.map((enc) => {
                        const active =
                          (enc === "auto" && !detectedEncoding) ||
                          detectedEncoding?.toLowerCase() === enc.toLowerCase();
                        return (
                          <button
                            key={enc}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              reloadWithEncoding(enc);
                              close();
                            }}
                            className={`whitespace-nowrap rounded-lg px-2 py-1 font-mono text-[11px] transition-colors ${
                              active
                                ? "bg-teal-500/15 font-semibold text-teal-800 dark:bg-teal-400/20 dark:text-teal-200"
                                : "bg-slate-900/[0.04] text-slate-600 hover:bg-slate-900/10 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/15"
                            }`}
                          >
                            {enc === "auto" ? "自动" : enc.toUpperCase()}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
                {hasDoc && (
                  <>
                    <GlassMenuSeparator />
                    <GlassMenuItem
                      danger
                      label="关闭当前字幕"
                      onClick={() => {
                        close();
                        handleCloseDoc();
                      }}
                    />
                  </>
                )}
              </>
            )}
          </GlassMenu>

          <GlassMenu
            label={copiedAll ? "已复制" : "导出"}
            disabled={!hasDoc}
            widthClass="w-72"
            icon={
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            }
          >
            {(close) => (
              <>
                <GlassMenuItem
                  label="导出双语"
                  description={`${baseForPreview}${previewSuffix("bilingual")}`}
                  onClick={() => {
                    close();
                    exportBilingual();
                  }}
                />
                <GlassMenuItem
                  label="导出仅译文"
                  description={`${baseForPreview}${previewSuffix("translated")}`}
                  onClick={() => {
                    close();
                    exportTranslated();
                  }}
                />
                <GlassMenuSeparator />
                <GlassMenuItem
                  label="复制全部译文"
                  onClick={() => {
                    void handleCopyAll();
                    close();
                  }}
                />
              </>
            )}
          </GlassMenu>

          <ThemeToggle />

          <button
            type="button"
            className="btn-secondary relative px-2.5"
            onClick={() => onOpenSettings()}
            title={apiReady ? `设置（${activeProfile.name}）` : "设置（未配置翻译服务）"}
            aria-label="设置"
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="m9 3-.6 2.2-2 .9-2.1-.6-2 3.5 1.5 1.6v2.8L2.3 15l2 3.5 2.1-.6 2 .9L9 21h4l.6-2.2 2-.9 2.1.6 2-3.5-1.5-1.6v-2.8L19.7 9l-2-3.5-2.1.6-2-.9L13 3Z" />
              <circle cx="11" cy="12" r="3" />
            </svg>
            <span className="hidden sm:inline">设置</span>
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                apiReady
                  ? "bg-emerald-500"
                  : "bg-amber-500 motion-safe:animate-pulse"
              }`}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
