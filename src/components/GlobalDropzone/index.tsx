"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useDropzone } from "react-dropzone";
import { useAppStore } from "@/store";
import { useSubtitleLoaderContext } from "@/lib/SubtitleLoaderContext";
import { useFileIntake } from "@/lib/useFileIntake";
import { SUPPORTED_EXT } from "@/lib/useSubtitleLoader";

/**
 * 整页拖拽层：把字幕文件拖到页面任意位置即可上传。
 * - 尚未载入文件时：直接加载。
 * - 已有文件时：使用原生顶层 <dialog> 确认后再替换，避免误覆盖当前进度。
 */
export function GlobalDropzone({ children }: { children: ReactNode }) {
  const hasDoc = useAppStore((s) => s.document != null);
  const fileName = useAppStore((s) => s.fileName);
  const { MAX_SIZE } = useSubtitleLoaderContext();
  const { accept } = useFileIntake();

  const [pending, setPending] = useState<File | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);
  const confirmDialogRef = useRef<HTMLDialogElement>(null);

  const validate = (file: File): string | null => {
    if (!SUPPORTED_EXT.test(file.name)) return "文件类型不支持，目前支持 .srt / .ass / .ssa / .vtt / .lrc";
    if (file.size > MAX_SIZE) return `文件超过 ${MAX_SIZE / 1024 / 1024} MB 上限`;
    return null;
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (files) => {
      if (files.length === 0) return;
      setDropError(null);
      if (files.length > 1) {
        void accept(files).then((r) => {
          if (r.accepted === 0) setDropError("没有可用的字幕文件（支持 .srt / .ass / .ssa / .vtt / .lrc）");
          else if (r.skipped > 0) setDropError(`已加入 ${r.accepted} 个文件，跳过 ${r.skipped} 个不支持或过大的文件`);
        });
        return;
      }
      const file = files[0];
      if (hasDoc) {
        const err = validate(file);
        if (err) {
          setDropError(err);
          return;
        }
        setPending(file);
      } else {
        void accept([file]);
      }
    },
    noClick: true,
    noKeyboard: true,
    multiple: true,
  });

  useEffect(() => {
    if (!dropError) return;
    const t = setTimeout(() => setDropError(null), 4200);
    return () => clearTimeout(t);
  }, [dropError]);

  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    if (pending) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pending]);

  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const confirmReplace = () => {
    const file = pending;
    setPending(null);
    if (file) void accept([file]);
  };

  return (
    <div {...getRootProps()} className="min-h-screen">
      <input {...getInputProps()} />
      {children}

      {/* 整页液态玻璃拖拽遮罩 */}
      {isDragActive && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-6 backdrop-blur-xl">
          <div className="glass-panel flex max-w-lg flex-col items-center rounded-[32px] border-2 border-dashed border-teal-300/70 px-12 py-14 text-center shadow-2xl">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 via-sky-500 to-indigo-500 text-white shadow-lg">
              <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <p className="text-xl font-semibold text-slate-900 dark:text-white">
              {hasDoc ? "松开以替换当前字幕文件" : "松开以导入字幕文件"}
            </p>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              拖入多个文件或整个剧集文件夹将自动进入批量翻译队列
            </p>
          </div>
        </div>
      )}

      {/* 液态玻璃浮动告警 Toast */}
      {dropError && (
        <div
          role="alert"
          className="glass-popover fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 border-red-400/45 px-4 py-2.5 text-sm text-red-700 dark:border-red-400/35 dark:text-red-300"
        >
          <span aria-hidden="true">⚠</span>
          <span>{dropError}</span>
        </div>
      )}

      {/* 原生顶层 <dialog> 替换确认弹窗 */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby="replace-dialog-title"
        {...({ closedby: "any" } as Record<string, string>)}
        onClose={() => {
          if (confirmDialogRef.current) confirmDialogRef.current.returnValue = "";
          setPending(null);
        }}
        className="glass-dialog m-auto w-[min(92vw,26rem)] rounded-3xl p-6"
      >
        <h1 id="replace-dialog-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          替换当前字幕文件？
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          即将用 <span className="font-semibold text-slate-900 dark:text-white">{pending?.name}</span> 替换
          {fileName ? (
            <>
              当前的 <span className="font-semibold text-slate-900 dark:text-white">{fileName}</span>
            </>
          ) : (
            "当前文件"
          )}
          。当前未导出的翻译结果将被清空，此操作不可撤销。
        </p>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            autoFocus
            className="btn-secondary"
            onClick={() => setPending(null)}
          >
            取消
          </button>
          <button type="button" className="btn-primary" onClick={confirmReplace}>
            确认替换
          </button>
        </div>
      </dialog>
    </div>
  );
}
