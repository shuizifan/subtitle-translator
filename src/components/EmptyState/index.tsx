"use client";

import { useRef } from "react";
import { useSubtitleLoaderContext } from "@/lib/SubtitleLoaderContext";
import { useFileIntake } from "@/lib/useFileIntake";

export function EmptyState() {
  const { reloadWithEncoding, error, lowConfidence } = useSubtitleLoaderContext();
  const { accept } = useFileIntake();
  const fileInput = useRef<HTMLInputElement>(null);
  const dirInput = useRef<HTMLInputElement>(null);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-var(--toolbar-height))] max-w-xl flex-col items-center justify-center px-4 py-8">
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
        // @ts-expect-error webkitdirectory
        webkitdirectory=""
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) void accept(files);
          e.target.value = "";
        }}
      />

      <div className="glass-panel flex w-full flex-col items-center px-6 py-14 text-center sm:px-10 sm:py-16">
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 via-sky-500 to-indigo-600 text-white shadow-glass-glow ring-1 ring-white/40">
          <svg aria-hidden="true" className="h-7 w-7" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4">
            <rect x="7" y="9" width="34" height="26" rx="5" />
            <path d="M14 19.5h20M14 26.5h11m5 0h4M17 40h14" strokeLinecap="round" />
          </svg>
        </div>

        <p className="text-lg font-semibold text-slate-900 dark:text-white">
          拖入字幕文件或文件夹
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {["SRT", "ASS / SSA", "VTT", "LRC"].map((fmt) => (
            <span key={fmt} className="glass-subtle rounded-full px-2.5 py-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-300">
              {fmt}
            </span>
          ))}
        </div>

        <div className="mt-6 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="btn-primary px-5"
          >
            选择文件
          </button>
          <button
            type="button"
            onClick={() => dirInput.current?.click()}
            className="btn-secondary px-4"
          >
            选择文件夹
          </button>
        </div>
      </div>

      {lowConfidence && (
        <div className="glass-panel mt-3 flex w-full flex-wrap items-center justify-between gap-2 border-amber-400/45 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          <span>若显示乱码可切换编码：</span>
          <select
            aria-label="选择字幕编码"
            className="input w-auto py-1 font-mono text-xs"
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
          className="glass-panel mt-3 w-full border-red-400/45 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}
    </div>
  );
}
