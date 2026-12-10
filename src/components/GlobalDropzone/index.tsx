"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useDropzone } from "react-dropzone";
import { useAppStore } from "@/store";
import { useSubtitleLoaderContext } from "@/lib/SubtitleLoaderContext";
import { useFileIntake } from "@/lib/useFileIntake";
import { SUPPORTED_EXT } from "@/lib/useSubtitleLoader";

export function GlobalDropzone({ children }: { children: ReactNode }) {
  const hasDoc = useAppStore((s) => s.document != null);
  const fileName = useAppStore((s) => s.fileName);
  const { MAX_SIZE } = useSubtitleLoaderContext();
  const { accept } = useFileIntake();

  const [pending, setPending] = useState<File | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);
  const confirmDialogRef = useRef<HTMLDialogElement>(null);

  const validate = (file: File): string | null => {
    if (!SUPPORTED_EXT.test(file.name)) return "仅支持 .srt / .ass / .ssa / .vtt / .lrc";
    if (file.size > MAX_SIZE) return `单文件上限 ${MAX_SIZE / 1024 / 1024} MB`;
    return null;
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (files) => {
      if (files.length === 0) return;
      setDropError(null);
      if (files.length > 1) {
        void accept(files).then((r) => {
          if (r.accepted === 0) setDropError("未找到支持的字幕文件");
          else if (r.skipped > 0) setDropError(`已入队 ${r.accepted} 个，跳过 ${r.skipped} 个文件`);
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
    const t = setTimeout(() => setDropError(null), 3500);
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

      {isDragActive && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-6">
          <div className="glass-popover rounded-3xl border-2 border-dashed border-teal-500/70 px-10 py-10 text-center">
            <p className="text-base font-semibold text-slate-900 dark:text-white">
              {hasDoc ? "松开以替换当前文件" : "松开以打开字幕"}
            </p>
          </div>
        </div>
      )}

      {dropError && (
        <div
          role="alert"
          className="glass-popover fixed bottom-5 left-1/2 z-50 -translate-x-1/2 border-red-400/45 px-4 py-2 text-xs text-red-700 dark:text-red-300"
        >
          {dropError}
        </div>
      )}

      <dialog
        ref={confirmDialogRef}
        aria-labelledby="replace-dialog-title"
        {...({ closedby: "any" } as Record<string, string>)}
        onClose={() => {
          if (confirmDialogRef.current) confirmDialogRef.current.returnValue = "";
          setPending(null);
        }}
        className="glass-dialog m-auto w-[min(90vw,22rem)] rounded-2xl p-5"
      >
        <h1 id="replace-dialog-title" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          替换当前字幕？
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          用 <strong className="text-slate-900 dark:text-white">{pending?.name}</strong> 替换{" "}
          {fileName ?? "当前文件"}，未导出的译文将被清空。
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" autoFocus className="btn-secondary text-xs" onClick={() => setPending(null)}>
            取消
          </button>
          <button type="button" className="btn-primary text-xs" onClick={confirmReplace}>
            替换
          </button>
        </div>
      </dialog>
    </div>
  );
}
