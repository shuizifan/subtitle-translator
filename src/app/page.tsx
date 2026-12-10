"use client";

import { useCallback, useState } from "react";
import { useAppStore } from "@/store";
import { AutoHideHeader } from "@/components/AutoHideHeader";
import { Toolbar } from "@/components/Toolbar";
import { ControlBar } from "@/components/ControlBar";
import { SubtitleTable } from "@/components/SubtitleTable";
import { QualityPanel } from "@/components/QualityPanel";
import { QueuePanel } from "@/components/QueuePanel";
import { EmptyState } from "@/components/EmptyState";
import { SettingsDialog, type SettingsTab } from "@/components/SettingsDialog";
import { GlobalDropzone } from "@/components/GlobalDropzone";
import { SubtitleLoaderProvider } from "@/lib/SubtitleLoaderContext";
import { useUrlImport } from "@/lib/useUrlImport";

export default function Home() {
  const hasDoc = useAppStore((s) => s.document != null);
  const hasQueue = useAppStore((s) => s.queue.length > 0);
  const bilingualWarning = useAppStore((s) => s.bilingualWarning);
  const setBilingualWarning = useAppStore((s) => s.setBilingualWarning);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | undefined>(undefined);

  const openSettings = useCallback((tab?: SettingsTab) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const urlImport = useUrlImport();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const showBanner = urlImport?.imported && !bannerDismissed;

  return (
    <SubtitleLoaderProvider>
      <GlobalDropzone>
        <main className="min-h-screen">
          {(showBanner || bilingualWarning) && (
            <div className="workspace-shell space-y-2 pt-2.5">
              {showBanner && (
                <div className="glass-panel flex items-center justify-between gap-3 border-emerald-400/45 px-3.5 py-2 text-xs text-emerald-900 dark:text-emerald-200">
                  <span>✓ 已导入服务配置「{urlImport.profileName}」</span>
                  <button
                    type="button"
                    className="shrink-0 text-emerald-700 hover:opacity-75 dark:text-emerald-300"
                    onClick={() => setBannerDismissed(true)}
                    aria-label="关闭"
                  >
                    ✕
                  </button>
                </div>
              )}

              {bilingualWarning && (
                <div className="glass-panel flex items-center justify-between gap-3 border-amber-400/45 px-3.5 py-2 text-xs text-amber-900 dark:text-amber-200">
                  <span>⚠ 该文件疑似已是双语字幕，继续翻译将覆盖现有第二行。</span>
                  <button
                    type="button"
                    className="shrink-0 text-amber-700 hover:opacity-75 dark:text-amber-300"
                    onClick={() => setBilingualWarning(false)}
                    aria-label="关闭"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          )}

          <AutoHideHeader locked={settingsOpen}>
            <Toolbar onOpenSettings={openSettings} />
            {hasDoc && <ControlBar onOpenSettings={openSettings} />}
          </AutoHideHeader>

          {hasDoc ? (
            <>
              <QueuePanel />
              <QualityPanel />
              <SubtitleTable />
            </>
          ) : (
            <>
              {hasQueue && <QueuePanel />}
              <EmptyState />
            </>
          )}

          <SettingsDialog open={settingsOpen} initialTab={settingsTab} onClose={closeSettings} />
        </main>
      </GlobalDropzone>
    </SubtitleLoaderProvider>
  );
}
