"use client";

import { useId, useState, type ReactNode } from "react";

/** 悬停与键盘聚焦均可达的液态玻璃提示框。 */
export function Tooltip({ content, children }: { content: ReactNode; children?: ReactNode }) {
  const [show, setShow] = useState(false);
  const tipId = useId();

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onFocus={() => setShow(true)}
      onBlur={() => setShow(false)}
    >
      {children ?? (
        <button
          type="button"
          aria-label="查看说明"
          aria-describedby={show ? tipId : undefined}
          className="ml-1 inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-slate-400/70 bg-white/60 text-[10px] font-bold text-slate-500 transition hover:border-teal-500 hover:text-teal-700 dark:border-slate-500 dark:bg-slate-800/60 dark:text-slate-400 dark:hover:border-teal-400 dark:hover:text-teal-300"
        >
          ?
        </button>
      )}
      {show && (
        <span
          id={tipId}
          role="tooltip"
          className="glass-popover pointer-events-none absolute left-1/2 top-full z-50 mt-2 w-64 max-w-[82vw] -translate-x-1/2 whitespace-pre-line px-3.5 py-2.5 text-xs font-normal leading-relaxed text-slate-700 dark:text-slate-200"
        >
          {content}
        </span>
      )}
    </span>
  );
}
