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
          {/* 顶部通知胶囊栈 */}
          {(showBanner || bilingualWarning) && (
            <div className="workspace-shell space-y-2 pt-3">
              {showBanner && (
                <div className="glass-panel flex items-center justify-between gap-3 rounded-2xl border-emerald-400/45 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-900 sm:text-sm dark:border-emerald-400/35 dark:text-emerald-200">
                  <span>
                    ✓ 已从分享链接导入并启用 API 服务「<strong>{urlImport.profileName}</strong>」，可在设置中心查看或修改。
                  </span>
                  <button
                    type="button"
                    className="shrink-0 rounded-lg p-1 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
                    onClick={() => setBannerDismissed(true)}
                    aria-label="关闭导入提示"
                  >
                    ✕
                  </button>
                </div>
              )}

              {bilingualWarning && (
                <div className="glass-panel flex items-center justify-between gap-3 rounded-2xl border-amber-400/45 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 sm:text-sm dark:border-amber-400/35 dark:text-amber-200">
                  <span>
                    ⚠ 检测到该字幕<strong>可能已包含双语文本</strong>。继续翻译会用新 AI 译文替换现有第二行；若只需调整样式或命名，可直接点击右上角「导出」。
                  </span>
                  <button
                    type="button"
                    className="shrink-0 rounded-lg p-1 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300"
                    onClick={() => setBilingualWarning(false)}
                    aria-label="关闭双语警告"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 悬浮液态玻璃主控舱（滚动自适应折叠） */}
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
              <EmptyState onOpenSettings={openSettings} />
            </>
          )}

          <SettingsDialog open={settingsOpen} initialTab={settingsTab} onClose={closeSettings} />
        </main>
      </GlobalDropzone>
    </SubtitleLoaderProvider>
  );
}
