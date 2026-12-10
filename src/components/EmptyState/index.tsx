"use client";

import { useRef } from "react";
import { getActiveProfile, useAppStore } from "@/store";
import { useSubtitleLoaderContext } from "@/lib/SubtitleLoaderContext";
import { useFileIntake } from "@/lib/useFileIntake";
import type { SettingsTab } from "@/components/SettingsDialog";

const FORMATS = ["SRT", "ASS / SSA", "WebVTT", "LRC"];

const FEATURES = [
  {
    title: "无损样式与标签保护",
    desc: "精准抽离并回填 ASS 特效与内联标签，排版不走样",
  },
  {
    title: "全片术语一致性",
    desc: "自动抽取专名候选，人工审核确认后跨批次统一译名",
  },
  {
    title: "行对齐校验与体检",
    desc: "结构化 ID 校验 + 漏译异常体检，问题行一键定位重译",
  },
  {
    title: "媒体库规范命名",
    desc: "原生契合 Plex / Emby / Jellyfin 双语识别，支持目录打包",
  },
];

/** 未载入文件时的液态玻璃欢迎工作台。支持点击选择文件、选择剧集目录或整页任意位置拖入。 */
export function EmptyState({ onOpenSettings }: { onOpenSettings: (tab?: SettingsTab) => void }) {
  const { reloadWithEncoding, error, lowConfidence } = useSubtitleLoaderContext();
  const { accept } = useFileIntake();
  const activeProfile = useAppStore(getActiveProfile);
  const fileInput = useRef<HTMLInputElement>(null);
  const dirInput = useRef<HTMLInputElement>(null);

  const apiReady = !!activeProfile && !!activeProfile.baseURL && !!activeProfile.apiKey.trim() && !!activeProfile.model;

  return (
    <div className="workspace-shell flex min-h-[calc(100dvh-var(--toolbar-height))] flex-col items-center justify-center py-8 sm:py-12">
      <div className="w-full max-w-3xl">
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
          multiple
          className="hidden"
          // @ts-expect-error 主流浏览器均支持递归目录上传
          webkitdirectory=""
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length) void accept(files);
            e.target.value = "";
          }}
        />

        {/* 主液态玻璃投放舱 */}
        <div className="glass-panel relative overflow-hidden p-6 sm:p-10">
          {/* 顶部装饰折射光带 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-gradient-to-r from-teal-400/25 via-sky-400/25 to-indigo-400/25 blur-3xl"
          />

          <div className="relative flex flex-col items-center text-center">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 via-sky-500 to-indigo-600 text-white shadow-glass-glow ring-1 ring-white/40">
              <svg aria-hidden="true" className="h-8 w-8" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4">
                <rect x="7" y="9" width="34" height="26" rx="6" />
                <path d="M14 19.5h20M14 26.5h11m5 0h4M17 40h14" strokeLinecap="round" />
              </svg>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              拖入字幕，开启双语智译
            </h1>
            <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              将单部字幕、多集文件或整季剧集文件夹拖入页面任意位置。自动探测字符编码、清洗水印并生成高质量双语字幕。
            </p>

            {/* 支持格式微标 */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {FORMATS.map((fmt) => (
                <span
                  key={fmt}
                  className="glass-subtle rounded-full px-3 py-1 font-mono text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  {fmt}
                </span>
              ))}
              <span className="glass-subtle rounded-full px-3 py-1 text-xs text-slate-500 dark:text-slate-400">
                单文件 ≤ 20 MB
              </span>
            </div>

            {/* 双通道导入主操作按钮 */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="btn-primary px-6 py-2.5 text-sm font-semibold"
              >
                <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                选择字幕文件
              </button>
              <button
                type="button"
                onClick={() => dirInput.current?.click()}
                className="btn-secondary px-5 py-2.5 text-sm"
              >
                <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                批量导入文件夹
              </button>
            </div>
          </div>

          {/* 服务连接就绪状态条 */}
          <div className="glass-subtle mt-8 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5 text-xs sm:text-sm">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  apiReady
                    ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
                    : "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.75)] motion-safe:animate-pulse"
                }`}
              />
              {apiReady ? (
                <span className="truncate text-slate-700 dark:text-slate-200">
                  翻译服务已就绪：
                  <strong className="font-semibold text-slate-900 dark:text-white">{activeProfile.name}</strong>
                  <span className="ml-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                    {activeProfile.model}
                  </span>
                </span>
              ) : (
                <span className="text-slate-600 dark:text-slate-300">
                  尚未配置 AI 翻译服务（支持 DeepSeek / OpenAI / Kimi / 智谱 / 本地 Ollama）
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onOpenSettings("service")}
              className="btn-secondary min-h-8 rounded-lg px-3 py-1 text-xs"
            >
              {apiReady ? "切换 / 配置服务" : "立即配置服务"}
            </button>
          </div>
        </div>

        {/* 编码低置信度提示与报错 */}
        {lowConfidence && (
          <div className="glass-panel mt-4 flex flex-wrap items-center justify-between gap-3 border-amber-400/45 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/35 dark:text-amber-200">
            <span>编码自动探测置信度较低，如遇乱码可手动指定编码：</span>
            <select
              aria-label="手动选择字幕编码"
              className="input w-auto py-1.5 text-xs font-mono"
              onChange={(e) => reloadWithEncoding(e.target.value)}
            >
              {["auto", "utf-8", "gbk", "gb18030", "big5", "shift_jis", "utf-16le", "utf-16be"].map((enc) => (
                <option key={enc} value={enc}>
                  {enc}
                </option>
              ))}
            </select>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="glass-panel mt-4 border-red-400/45 px-4 py-3 text-sm text-red-700 dark:border-red-400/35 dark:text-red-300"
          >
            ⚠ {error}
          </div>
        )}

        {/* 能力特性矩阵 */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((item) => (
            <div key={item.title} className="glass-panel rounded-2xl p-4">
              <h2 className="text-xs font-semibold text-slate-800 dark:text-slate-100">{item.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>

        <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
          字幕原文与译文仅保存在当前浏览器会话内存中，翻译完成后请及时导出下载。
        </p>
      </div>
    </div>
  );
}
