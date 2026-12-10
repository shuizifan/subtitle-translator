"use client";

import { useEffect, useRef } from "react";
import { getActiveProfile, useAppStore } from "@/store";
import { useFileIntake } from "@/lib/useFileIntake";
import { useExport } from "@/lib/useExport";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { GlassMenu, GlassMenuItem, GlassMenuSeparator } from "@/components/ui/GlassMenu";
import { siteConfig } from "@/config/site";
import { TranslationProgress } from "@/components/TranslationProgress";
import type { SettingsTab } from "@/components/SettingsDialog";

export function Toolbar({ onOpenSettings }: { onOpenSettings: (tab?: SettingsTab) => void }) {
  const document = useAppStore((s) => s.document);
  const hasDoc = document != null;
  const reset = useAppStore((s) => s.reset);
  const busy = useAppStore((s) => s.phase === "translating" || s.queueRunning || s.glossaryStatus === "building");
  const activeProfile = useAppStore(getActiveProfile);

  const { accept } = useFileIntake();
  const { exportTranslated, exportBilingual } = useExport();
  const fileInput = useRef<HTMLInputElement>(null);
  const dirInput = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);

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

  return (
    <header ref={headerRef} className="relative z-20 px-3.5 py-2 sm:px-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 lg:flex-nowrap lg:gap-4">
        {/* 品牌与格式微标 */}
        <div className="flex min-w-0 items-center gap-2.5">
          {siteConfig.logoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={siteConfig.logoSrc}
              alt={siteConfig.name}
              className="h-7 w-7 shrink-0 rounded-lg object-contain"
            />
          ) : (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-xs font-bold text-white">
              {siteConfig.logoText}
            </span>
          )}
          <span className="truncate text-sm font-semibold text-slate-900 sm:text-base dark:text-slate-100">
            {siteConfig.name}
          </span>
          {document && (
            <span className="rounded-md bg-slate-900/5 px-1.5 py-0.5 font-mono text-[11px] uppercase text-slate-500 dark:bg-white/10 dark:text-slate-300">
              {document.sourceFormat}
            </span>
          )}
        </div>

        {/* 中部：翻译进度 */}
        <div className="order-3 w-full min-w-0 lg:order-2 lg:mx-auto lg:w-auto lg:max-w-md lg:flex-1">
          <TranslationProgress />
        </div>

        {/* 右侧：打开 / 导出 / 主题 / 设置 */}
        <div className="order-2 ml-auto flex shrink-0 items-center gap-1.5 lg:order-3 lg:ml-0">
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

          <GlassMenu label="打开" disabled={busy} widthClass="min-w-36">
            {(close) => (
              <>
                <GlassMenuItem
                  label="打开文件"
                  onClick={() => {
                    close();
                    fileInput.current?.click();
                  }}
                />
                <GlassMenuItem
                  label="打开文件夹"
                  onClick={() => {
                    close();
                    dirInput.current?.click();
                  }}
                />
                {hasDoc && (
                  <>
                    <GlassMenuSeparator />
                    <GlassMenuItem
                      danger
                      label="关闭当前文件"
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

          <GlassMenu label="导出" disabled={!hasDoc} widthClass="min-w-36">
            {(close) => (
              <>
                <GlassMenuItem
                  label="导出双语"
                  onClick={() => {
                    close();
                    exportBilingual();
                  }}
                />
                <GlassMenuItem
                  label="导出仅译文"
                  onClick={() => {
                    close();
                    exportTranslated();
                  }}
                />
              </>
            )}
          </GlassMenu>

          <ThemeToggle />

          <button
            type="button"
            className="btn-secondary relative h-9 w-9 p-0"
            onClick={() => onOpenSettings()}
            title="设置"
            aria-label="设置"
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="m9 3-.6 2.2-2 .9-2.1-.6-2 3.5 1.5 1.6v2.8L2.3 15l2 3.5 2.1-.6 2 .9L9 21h4l.6-2.2 2-.9 2.1.6 2-3.5-1.5-1.6v-2.8L19.7 9l-2-3.5-2.1.6-2-.9L13 3Z" />
              <circle cx="11" cy="12" r="3" />
            </svg>
            {!apiReady && (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-500"
              />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
