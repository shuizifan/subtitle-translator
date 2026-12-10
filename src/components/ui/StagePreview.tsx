"use client";

import type { BilingualParams } from "@/store";
import { TRANSLATION_WHITE, type AssStyleConfig, type StyleConfig } from "@/core/styling";

interface StagePreviewProps {
  bilingual: BilingualParams;
  style: StyleConfig;
  assStyle: AssStyleConfig;
  sampleOriginal?: string;
  sampleTranslated?: string;
  sourceFormat?: string;
  compact?: boolean;
}

const DEFAULT_ORIG = "Every great story begins with a single spark\nin the quiet dark.";
const DEFAULT_TRANS = "每一个伟大的故事，\n都始于静谧夜色中的一束微光。";

/**
 * 实时播放器双语画面预览：直观展示单双轨、语序、折行合并、SRT 分色与 ASS 字号比例。
 */
export function StagePreview({
  bilingual,
  style,
  assStyle,
  sampleOriginal,
  sampleTranslated,
  sourceFormat = "srt",
  compact = false,
}: StagePreviewProps) {
  const hasSample = sampleOriginal !== undefined;
  const rawOrig = hasSample ? (sampleOriginal.trim() || DEFAULT_ORIG) : DEFAULT_ORIG;
  const rawTrans = hasSample
    ? (sampleTranslated?.trim() || "（此行尚未翻译 — 翻译或编辑后实时呈现双语效果）")
    : (sampleTranslated?.trim() || DEFAULT_TRANS);

  const origText = bilingual.collapseLines ? rawOrig.replace(/\s*\n+\s*/g, " ") : rawOrig;
  const transText = bilingual.collapseLines ? rawTrans.replace(/\s*\n+\s*/g, " ") : rawTrans;

  const origColor = style.enableSrtColor ? (style.original.primaryColor || "#D4A52A") : "#E2E8F0";
  const transColor = style.enableSrtColor ? (style.translation.primaryColor || TRANSLATION_WHITE) : "#FFFFFF";

  const isAss = sourceFormat === "ass";
  const transFontSize = isAss && assStyle.forceStyle
    ? `${Math.max(13, Math.min(24, Math.round(assStyle.translationPct * 2.5)))}px`
    : compact ? "15px" : "17px";
  const origFontSize = isAss && assStyle.forceStyle
    ? `${Math.max(11, Math.min(20, Math.round(assStyle.originalPct * 2.5)))}px`
    : compact ? "12.5px" : "13.5px";

  const lines =
    bilingual.layout === "translated-only"
      ? [{ key: "trans", text: transText, color: transColor, size: transFontSize, weight: 600 }]
      : bilingual.order === "translation-first"
        ? [
            { key: "trans", text: transText, color: transColor, size: transFontSize, weight: 600 },
            { key: "orig", text: origText, color: origColor, size: origFontSize, weight: 400 },
          ]
        : [
            { key: "orig", text: origText, color: origColor, size: origFontSize, weight: 400 },
            { key: "trans", text: transText, color: transColor, size: transFontSize, weight: 600 },
          ];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950 shadow-inner">
      {/* 模拟电影银幕微光 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(circle at 28% 28%, rgba(45,212,191,0.22), transparent 55%), radial-gradient(circle at 76% 36%, rgba(56,189,248,0.18), transparent 52%)",
        }}
      />

      <div className={`relative flex flex-col justify-between ${compact ? "min-h-[126px] p-3.5" : "min-h-[156px] p-4 sm:p-5"}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300/85">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
            银幕双语效果预览
          </span>
          <span className="rounded-full border border-white/10 bg-black/30 px-2.5 py-0.5 font-mono text-[10px] text-slate-300">
            {bilingual.layout === "single-entry"
              ? "单轨双行"
              : bilingual.layout === "dual-entry"
                ? "双轨同轴"
                : "仅译文"}
            {" · "}
            {bilingual.collapseLines ? "自动合行" : "保留原换行"}
            {style.enableSrtColor ? ` · ${style.scheme}` : " · 默认纯白"}
          </span>
        </div>

        <div
          className="mt-4 flex flex-col items-center justify-end gap-1 text-center"
          style={{ fontFamily: assStyle.forceStyle && assStyle.fontName ? assStyle.fontName : undefined }}
        >
          {lines.map((line, idx) => (
            <div
              key={line.key}
              className={`max-w-[92%] whitespace-pre-wrap rounded px-2 py-0.5 leading-snug ${
                bilingual.layout === "dual-entry" && idx === 0 ? "border border-dashed border-amber-400/35" : ""
              }`}
              style={{
                color: line.color,
                fontSize: line.size,
                fontWeight: line.weight,
                textShadow: "0 1px 3px rgba(0,0,0,0.95), 0 0 10px rgba(0,0,0,0.75)",
              }}
            >
              {line.text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
