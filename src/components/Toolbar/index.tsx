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
  const bilingual = useAppStore((s) => s.bilingual);
  const setBilingual = useAppStore((s) => s.setBilingual);
  const reset = useAppStore((s) => s.reset);
  const busy = useAppStore((s) => s.phase === "translating" || s.queueRunning || s.glossaryStatus === "building");
  const activeProfile = useAppStore(getActiveProfile);
  useAppStore((s) => s.params);
  useAppStore((s) => s.docVersion);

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
    if (hasTranslated && !window.confirm("关闭当前字幕将清空未导出的译文，确定返回首页吗？")) return;
    reset();
  };

  const handleCopyTranslatedText = async () => {
    if (!document) return;
    const lines = document.entries
      .filter((e) => !e.excluded && (e.translatedText?.trim() || e.originalText.trim()))
      .map((e) => e.translatedText?.trim() || e.originalText.trim());
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      // Clipboard may be restricted in non-secure contexts
    }
  };

  const baseForPreview = exportBaseName.trim() || "subtitle";

  return (
    <header ref={headerRef} className="relative z-20 px-3.5 py-2.5 sm:px-5 sm:py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 lg:flex-nowrap lg:gap-4">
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
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {siteConfig.name}
            </span>
            {document && (
              <span className="hidden items-center gap-1 rounded-full border border-teal-500/25 bg-teal-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-teal-800 sm:inline-flex dark:border-teal-400/25 dark:bg-teal-400/15 dark:text-teal-200">
                {document.sourceFormat}
                {detectedEncoding ? <span className="font-normal opacity-75">· {detectedEncoding}</span> : null}
              </span>
            )}
          </div>
        </div>

        {/* 中部：翻译实时液态进度舱 */}
        <div className="order-3 w-full min-w-0 lg:order-2 lg:mx-auto lg:w-auto lg:max-w-md lg:flex-1">
          <TranslationProgress />
        </div>

        {/* 右侧：文件菜单 / 导出菜单 / 主题分段开关 / 设置中心 */}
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
            // @ts-expect-error 非标准属性，主流浏览器均支持递归选择剧集目录
            webkitdirectory=""
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length) void accept(files);
              e.target.value = "";
            }}
          />

          {/* 文件菜单 */}
          <GlassMenu
            label="文件"
            ariaLabel="打开与管理字幕文件"
            disabled={busy}
            widthClass="w-72"
            icon={
              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
              </svg>
            }
          >
            {(close) => (
              <>
                <GlassMenuLabel>导入字幕</GlassMenuLabel>
                <GlassMenuItem
                  label="打开字幕文件…"
                  description="支持 SRT / ASS / SSA / VTT / LRC（可多选）"
                  icon={
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  }
                  onClick={() => {
                    close();
                    fileInput.current?.click();
                  }}
                />
                <GlassMenuItem
                  label="打开剧集文件夹…"
                  description="自动扫描子目录字幕并加入批量队列"
                  icon={
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  }
                  onClick={() => {
                    close();
                    dirInput.current?.click();
                  }}
                />

                {hasDoc && hasBytes && (
                  <>
                    <GlassMenuSeparator />
                    <GlassMenuLabel>字符编码重解析</GlassMenuLabel>
                    <div className="flex flex-wrap gap-1.5 px-2.5 py-1.5">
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
                            className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-center font-mono text-[11px] transition ${
                              active
                                ? "bg-teal-500/15 font-semibold text-teal-800 dark:bg-teal-400/20 dark:text-teal-200"
                                : "bg-slate-900/[0.04] text-slate-600 hover:bg-slate-900/10 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/15"
                            }`}
                          >
                            {enc === "auto" ? "自动探测" : enc.toUpperCase()}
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
                      description="清空当前工作区并返回欢迎页"
                      icon={
                        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      }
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

          {/* 导出与双语排版菜单 */}
          <GlassMenu
            label={copiedAll ? "已复制" : "导出"}
            ariaLabel="导出字幕与快捷双语设置"
            disabled={!hasDoc}
            widthClass="w-80"
            icon={
              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
            }
          >
            {(close) => (
              <>
                <GlassMenuLabel>立即导出下载</GlassMenuLabel>
                <GlassMenuItem
                  label="导出双语字幕"
                  badge={bilingual.layout === "dual-entry" ? "双轨" : "单轨推荐"}
                  description={`${baseForPreview}${previewSuffix("bilingual")}`}
                  icon={
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M4 6h16M4 12h16M4 18h10" strokeLinecap="round" />
                    </svg>
                  }
                  onClick={() => {
                    close();
                    exportBilingual();
                  }}
                />
                <GlassMenuItem
                  label="导出仅译文字幕"
                  badge="纯译文"
                  description={`${baseForPreview}${previewSuffix("translated")}`}
                  icon={
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M4 7h16M4 13h12" strokeLinecap="round" />
                    </svg>
                  }
                  onClick={() => {
                    close();
                    exportTranslated();
                  }}
                />
                <GlassMenuItem
                  label="复制全部译文纯文本"
                  description="按时间顺序复制全部非排除行文本"
                  icon={
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <rect x="9" y="9" width="13" height="13" rx="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                  }
                  onClick={() => {
                    void handleCopyTranslatedText();
                    close();
                  }}
                />

                <GlassMenuSeparator />
                <GlassMenuLabel>快捷双语排版</GlassMenuLabel>
                <GlassMenuItem
                  role="menuitemradio"
                  checked={bilingual.order === "translation-first"}
                  label="译文在上 · 原文在下"
                  onClick={() => setBilingual({ order: "translation-first" })}
                />
                <GlassMenuItem
                  role="menuitemradio"
                  checked={bilingual.order === "original-first"}
                  label="原文在上 · 译文在下"
                  onClick={() => setBilingual({ order: "original-first" })}
                />
                <GlassMenuItem
                  role="menuitemcheckbox"
                  checked={bilingual.collapseLines}
                  label="合并同语种内多行为单行"
                  onClick={() => setBilingual({ collapseLines: !bilingual.collapseLines })}
                />

                <GlassMenuSeparator />
                <GlassMenuItem
                  label="双语配色、语言码与 ASS 字号…"
                  icon={
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <circle cx="12" cy="12" r="3" />
                      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                    </svg>
                  }
                  onClick={() => {
                    close();
                    onOpenSettings("bilingual");
                  }}
                />
              </>
            )}
          </GlassMenu>

          <ThemeToggle />

          <button
            type="button"
            className="btn-secondary relative px-3"
            onClick={() => onOpenSettings()}
            title={apiReady ? `设置（当前服务：${activeProfile.name}）` : "设置（尚未配置翻译服务）"}
            aria-label="打开设置中心"
          >
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="m9 3-.6 2.2-2 .9-2.1-.6-2 3.5 1.5 1.6v2.8L2.3 15l2 3.5 2.1-.6 2 .9L9 21h4l.6-2.2 2-.9 2.1.6 2-3.5-1.5-1.6v-2.8L19.7 9l-2-3.5-2.1.6-2-.9L13 3Z" />
              <circle cx="11" cy="12" r="3" />
            </svg>
            <span className="hidden sm:inline">设置</span>
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                apiReady
                  ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.7)]"
                  : "bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.75)] motion-safe:animate-pulse"
              }`}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
