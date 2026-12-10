"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

interface GlassMenuProps {
  label: ReactNode;
  ariaLabel?: string;
  icon?: ReactNode;
  disabled?: boolean;
  align?: "left" | "right";
  variant?: "secondary" | "primary" | "pill";
  widthClass?: string;
  children: (close: () => void) => ReactNode;
}

/**
 * 液态玻璃弹出菜单：支持键盘方向键导航、Home/End、Esc 返回焦点、Tab 自然离开、外部点击关闭与窄屏视口边界自适应防裁切。
 */
export function GlassMenu({
  label,
  ariaLabel,
  icon,
  disabled,
  align = "right",
  variant = "secondary",
  widthClass = "min-w-56",
  children,
}: GlassMenuProps) {
  const [open, setOpen] = useState(false);
  const [shiftX, setShiftX] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerId = useId();

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setShiftX(0);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
    }
  }, []);

  const getEnabledItems = () => {
    if (!menuRef.current) return [];
    return Array.from(
      menuRef.current.querySelectorAll<HTMLButtonElement>(
        'button[role^="menuitem"]:not([disabled]):not([aria-disabled="true"])',
      ),
    );
  };

  const openAndFocusFirst = () => {
    if (disabled) return;
    setShiftX(0);
    setOpen(true);
    requestAnimationFrame(() => {
      const items = getEnabledItems();
      items[0]?.focus({ preventScroll: true });
    });
  };

  // 视口边缘防溢出：窄屏（如 375px）下自动水平修正偏移，确保菜单完整落在屏幕内
  useLayoutEffect(() => {
    if (!open || !menuRef.current) return;
    const clamp = () => {
      const el = menuRef.current;
      if (!el) return;
      el.style.transform = "translateX(0px)";
      const rect = el.getBoundingClientRect();
      const pad = 10;
      let dx = 0;
      if (rect.left < pad) {
        dx = pad - rect.left;
      } else if (rect.right > window.innerWidth - pad) {
        dx = window.innerWidth - pad - rect.right;
      }
      setShiftX(Math.round(dx));
      el.style.transform = dx ? `translateX(${Math.round(dx)}px)` : "";
    };
    clamp();
    window.addEventListener("resize", clamp);
    return () => window.removeEventListener("resize", clamp);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setShiftX(0);
      }
    };
    const onFocusIn = (e: FocusEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setShiftX(0);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [open]);

  const onTriggerKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      openAndFocusFirst();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      close(true);
    }
  };

  const onMenuKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
      return;
    }
    if (e.key === "Tab") {
      setOpen(false);
      setShiftX(0);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = getEnabledItems();
    if (items.length === 0) return;
    e.preventDefault();
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? items.length - 1
          : idx < 0
            ? 0
            : (idx + (e.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
    items[next]?.focus({ preventScroll: true });
  };

  const triggerCls =
    variant === "primary"
      ? "btn-primary"
      : variant === "pill"
        ? "glass-pill h-9 px-3 hover:bg-white/90 dark:hover:bg-slate-800/90"
        : "btn-secondary";

  return (
    <div ref={rootRef} className="relative shrink-0" data-glass-menu-open={open ? "true" : "false"}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) {
            setShiftX(0);
            setOpen((v) => !v);
          }
        }}
        onKeyDown={onTriggerKeyDown}
        className={`${triggerCls} ${open ? "ring-2 ring-teal-500/35" : ""}`}
      >
        {icon}
        <span>{label}</span>
        <svg
          aria-hidden="true"
          width="12"
          height="12"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        >
          <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-labelledby={triggerId}
          onKeyDown={onMenuKeyDown}
          style={shiftX ? { transform: `translateX(${shiftX}px)` } : undefined}
          className={`glass-popover absolute top-full z-50 mt-2 max-w-[calc(100vw-1.25rem)] p-1.5 ${widthClass} ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {children(() => close(false))}
        </div>
      )}
    </div>
  );
}

export function GlassMenuItem({
  icon,
  label,
  description,
  badge,
  danger,
  disabled,
  checked,
  role = "menuitem",
  onClick,
}: {
  icon?: ReactNode;
  label: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
  role?: "menuitem" | "menuitemcheckbox" | "menuitemradio";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === "menuitem" ? undefined : checked}
      disabled={disabled}
      onClick={onClick}
      className={`group flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 ${
        danger
          ? "text-red-600 hover:bg-red-500/12 focus-visible:bg-red-500/12 dark:text-red-400"
          : "text-slate-700 hover:bg-teal-500/10 hover:text-slate-950 focus-visible:bg-teal-500/12 dark:text-slate-200 dark:hover:bg-teal-400/15 dark:hover:text-white"
      }`}
    >
      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-slate-400 group-hover:text-teal-600 dark:text-slate-400 dark:group-hover:text-teal-300">
        {role !== "menuitem" ? (
          checked ? (
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="m3.5 8.5 3 3 6-6.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : null
        ) : (
          icon
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="font-medium leading-5">{label}</span>
          {badge && (
            <span className="shrink-0 rounded-full bg-slate-900/5 px-2 py-0.5 text-[11px] font-normal text-slate-500 dark:bg-white/10 dark:text-slate-300">
              {badge}
            </span>
          )}
        </span>
        {description && (
          <span className="mt-0.5 block truncate text-xs font-normal text-slate-500 dark:text-slate-400">
            {description}
          </span>
        )}
      </span>
    </button>
  );
}

export function GlassMenuSeparator() {
  return <hr aria-hidden="true" className="my-1.5 border-slate-200/70 dark:border-slate-700/70" />;
}

export function GlassMenuLabel({ children }: { children: ReactNode }) {
  return (
    <div className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
      {children}
    </div>
  );
}
