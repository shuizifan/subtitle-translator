"use client";

import { useEffect, useRef, useState } from "react";
import { useAppStore } from "@/store";
import { useGlossaryBuilder, useTranslator } from "@/lib/useTranslator";
import { useSubtitleLoaderContext } from "@/lib/SubtitleLoaderContext";
import { inspectDocument, QA_LABEL } from "@/core/qa";
import { acceptNewGlossaryEntries, type GlossaryEntry } from "@/core/glossary";
import { useRequestDiagnostics, resetRequestDiagnostics } from "@/lib/requestDiagnostics";

type Section = "glossary" | "qa" | "cleanup" | "diagnostics" | null;

export function QualityPanel() {
  const [open, setOpen] = useState<Section>(null);
  const diagnostics = useRequestDiagnostics();
  const glossary = useAppStore((s) => s.glossary);
  const candidates = useAppStore((s) => s.glossaryCandidates);
  const glossaryStatus = useAppStore((s) => s.glossaryStatus);
  const glossaryProgress = useAppStore((s) => s.glossaryProgress);
  const qaFindings = useAppStore((s) => s.qaFindings);
  const qaRan = useAppStore((s) => s.qaRan);
  const cleanupMarks = useAppStore((s) => s.cleanupMarks);

  useEffect(() => {
    if (candidates.length > 0 && open === null) setOpen("glossary");
  }, [candidates.length, open]);

  const toggle = (s: Exclude<Section, null>) => setOpen((cur) => (cur === s ? null : s));

  const chip = (key: Exclude<Section, null>, label: string, badge: string, tone: string) => {
    const active = open === key;
    return (
      <button
        key={key}
        type="button"
        aria-expanded={active}
        onClick={() => toggle(key)}
        className={`glass-pill h-8 px-2.5 text-xs ${
          active
            ? "border-teal-500/45 bg-teal-500/12 text-teal-900 dark:border-teal-400/40 dark:bg-teal-400/15 dark:text-teal-100"
            : "hover:bg-white dark:hover:bg-slate-800"
        }`}
      >
        <span>{label}</span>
        <span className={tone}>{badge}</span>
      </button>
    );
  };

  return (
    <section className="workspace-shell pt-3" aria-label="字幕工具">
      <div className="flex flex-wrap items-center gap-1.5">
        {chip(
          "glossary",
          "术语表",
          glossaryStatus === "building"
            ? glossaryProgress && glossaryProgress.total > 0
              ? `${glossaryProgress.done}/${glossaryProgress.total}`
              : "扫描中"
            : candidates.length > 0
              ? `${candidates.length} 待审`
              : glossary.length > 0
                ? `${glossary.length}`
                : "空",
          candidates.length > 0
            ? "text-amber-600 dark:text-amber-300"
            : glossary.length > 0
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-slate-400",
        )}

        {chip(
          "qa",
          "体检",
          qaRan ? (qaFindings.length > 0 ? `${qaFindings.length} 异常` : "通过") : "未检",
          qaFindings.length > 0
            ? "text-amber-600 dark:text-amber-300"
            : qaRan
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-slate-400",
        )}

        {chip(
          "cleanup",
          "源清理",
          cleanupMarks.length > 0 ? `${cleanupMarks.length}` : "0",
          cleanupMarks.length > 0 ? "text-teal-600 dark:text-teal-300" : "text-slate-400",
        )}

        {diagnostics.requests > 0 && (
          <div className="ml-auto">
            {chip(
              "diagnostics",
              "请求统计",
              `${diagnostics.requests} 次${diagnostics.failedRequests ? ` / ${diagnostics.failedRequests} 异常` : ""}`,
              diagnostics.failedRequests ? "text-amber-600 dark:text-amber-300" : "text-slate-400",
            )}
          </div>
        )}
      </div>

      {open === "glossary" && <GlossarySection />}
      {open === "qa" && <QaSection />}
      {open === "cleanup" && <CleanupSection />}
      {open === "diagnostics" && <RequestDiagnostics />}
    </section>
  );
}

function RequestDiagnostics() {
  const d = useRequestDiagnostics();
  const busy = useAppStore((s) => s.phase === "translating" || s.queueRunning || s.glossaryStatus === "building");
  if (!d.requests) return null;

  return (
    <div className="glass-panel mt-2.5 p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
        <span>
          调用 <strong>{d.requests}</strong> 次
          {d.failedRequests > 0 ? `（失败 ${d.failedRequests}）` : ""} · 输入{" "}
          <strong>{d.promptTokens.toLocaleString("en-US")}</strong> · 输出{" "}
          <strong>{d.completionTokens.toLocaleString("en-US")}</strong>
          {d.reasoningTokens > 0 ? `（含思考 ${d.reasoningTokens.toLocaleString("en-US")}）` : ""}
          {d.last?.durationMs != null ? ` · 最近 ${d.last.durationMs}ms` : ""}
        </span>
        <button
          type="button"
          className="text-slate-400 hover:text-slate-700 hover:underline disabled:opacity-40 dark:hover:text-slate-200"
          disabled={busy}
          onClick={resetRequestDiagnostics}
        >
          清空统计
        </button>
      </div>
      {d.last && (
        <pre className="glass-subtle mt-2 max-h-32 overflow-auto p-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
          {JSON.stringify(d.last.sentParameters, null, 2)}
        </pre>
      )}
    </div>
  );
}

function useElapsed(running: boolean): number {
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0);
  useEffect(() => {
    if (!running) return;
    startedAt.current = Date.now();
    setElapsed(0);
    const t = setInterval(() => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [running]);
  return elapsed;
}

function GlossarySection() {
  const glossary = useAppStore((s) => s.glossary);
  const candidates = useAppStore((s) => s.glossaryCandidates);
  const setCandidates = useAppStore((s) => s.setGlossaryCandidates);
  const document = useAppStore((s) => s.document);
  const queueRunning = useAppStore((s) => s.queueRunning);
  const status = useAppStore((s) => s.glossaryStatus);
  const progress = useAppStore((s) => s.glossaryProgress);
  const error = useAppStore((s) => s.glossaryError);
  const setGlossary = useAppStore((s) => s.setGlossary);
  const useGlossary = useAppStore((s) => s.params.useGlossary);
  const setParams = useAppStore((s) => s.setParams);
  const phase = useAppStore((s) => s.phase);
  const { build, cancel } = useGlossaryBuilder();
  const elapsed = useElapsed(status === "building");
  const locked = phase === "translating" || queueRunning || status === "building";

  const update = (i: number, p: Partial<GlossaryEntry>) =>
    setGlossary(glossary.map((e, idx) => (idx === i ? { ...e, ...p } : e)));
  const remove = (i: number) => setGlossary(glossary.filter((_, idx) => idx !== i));
  const add = () => setGlossary([...glossary, { term: "", translation: "" }]);

  return (
    <div className="glass-panel mt-2.5 p-3.5 text-xs">
      <div className="flex flex-wrap items-center gap-2.5">
        {status === "building" && !queueRunning ? (
          <button type="button" className="btn-danger min-h-8 text-xs" onClick={cancel}>
            取消抽取
          </button>
        ) : (
          <button type="button" className="btn-primary min-h-8 text-xs" onClick={build} disabled={locked}>
            {candidates.length > 0 ? "重新抽取" : "自动抽取专名"}
          </button>
        )}
        <button type="button" className="btn-secondary min-h-8 text-xs" disabled={locked} onClick={add}>
          + 添加词条
        </button>
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={useGlossary}
            disabled={locked}
            onChange={(e) => setParams({ useGlossary: e.target.checked })}
          />
          <span>启用</span>
        </label>
        {glossary.length > 0 && (
          <button
            type="button"
            className="ml-auto text-slate-400 hover:text-red-500 hover:underline disabled:opacity-40"
            disabled={locked}
            onClick={() => setGlossary([])}
          >
            清空
          </button>
        )}
      </div>

      {status === "building" && (
        <p className="mt-2.5 text-slate-500 dark:text-slate-400">
          {progress && progress.phase === "requesting" && progress.total > 0
            ? `正在生成候选（${Math.min(progress.done + 1, progress.total)}/${progress.total} 批）· ${elapsed}s`
            : `正在扫描专名… ${elapsed}s`}
        </p>
      )}
      {error && <p className="mt-2 text-amber-600 dark:text-amber-300">{error}</p>}

      {candidates.length > 0 && (
        <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-500/5 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-amber-900 dark:text-amber-200">待确认候选 ({candidates.length})</strong>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-secondary min-h-7 px-2.5 py-0.5 text-xs"
                disabled={locked}
                onClick={() => {
                  const accepted = acceptNewGlossaryEntries(glossary, candidates);
                  const existing = new Set(glossary.map((e) => e.term.trim().toLocaleLowerCase()));
                  setGlossary(accepted);
                  setCandidates(candidates.filter((e) => existing.has(e.term.trim().toLocaleLowerCase())));
                }}
              >
                全部接受
              </button>
              <button
                type="button"
                className="text-slate-400 hover:underline"
                disabled={locked}
                onClick={() => setCandidates([])}
              >
                全部忽略
              </button>
            </div>
          </div>
          <div className="mt-2 max-h-60 space-y-1.5 overflow-auto">
            {candidates.map((candidate, i) => {
              const existingIndex = glossary.findIndex(
                (e) => e.term.trim().toLocaleLowerCase() === candidate.term.trim().toLocaleLowerCase(),
              );
              const existing = glossary[existingIndex];
              const evidence =
                document?.entries
                  .filter((e) => e.originalText.toLocaleLowerCase().includes(candidate.term.toLocaleLowerCase()))
                  .slice(0, 1) ?? [];
              return (
                <div key={`${candidate.term}-${i}`} className="glass-subtle flex flex-wrap items-center gap-2 px-2.5 py-1.5">
                  <span className="font-mono font-medium">{candidate.term}</span>
                  <span className="text-slate-400">→</span>
                  <span className="font-medium text-teal-700 dark:text-teal-300">{candidate.translation}</span>
                  {existing && <span className="text-amber-600">（已有：{existing.translation}）</span>}
                  {evidence[0] && (
                    <span className="min-w-0 flex-1 truncate text-slate-400">
                      #{evidence[0].id} {evidence[0].originalText}
                    </span>
                  )}
                  <div className="ml-auto flex items-center gap-2">
                    <button
                      type="button"
                      className="font-medium text-teal-700 hover:underline dark:text-teal-300"
                      disabled={locked}
                      onClick={() => {
                        if (existing)
                          setGlossary(glossary.map((e, index) => (index === existingIndex ? { ...candidate } : e)));
                        else setGlossary(acceptNewGlossaryEntries(glossary, [candidate]));
                        setCandidates(candidates.filter((_, index) => index !== i));
                      }}
                    >
                      {existing ? "替换" : "接受"}
                    </button>
                    <button
                      type="button"
                      className="text-slate-400 hover:underline"
                      disabled={locked}
                      onClick={() => setCandidates(candidates.filter((_, index) => index !== i))}
                    >
                      忽略
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {glossary.length > 0 && (
        <div className="glass-subtle mt-3 max-h-60 divide-y divide-slate-200/60 overflow-auto dark:divide-white/10">
          {glossary.map((e, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 px-2.5 py-1">
              <input
                className="rounded border border-transparent bg-transparent px-1.5 py-1 font-mono text-xs text-slate-800 hover:border-slate-300 focus:border-teal-500 focus:bg-white focus:outline-none dark:text-slate-200 dark:hover:border-white/15 dark:focus:bg-slate-900"
                value={e.term}
                disabled={locked}
                placeholder="原文"
                onChange={(ev) => update(i, { term: ev.target.value })}
              />
              <input
                className="rounded border border-transparent bg-transparent px-1.5 py-1 text-xs text-slate-900 hover:border-slate-300 focus:border-teal-500 focus:bg-white focus:outline-none dark:text-white dark:hover:border-white/15 dark:focus:bg-slate-900"
                value={e.translation}
                disabled={locked}
                placeholder="译名"
                onChange={(ev) => update(i, { translation: ev.target.value })}
              />
              <button
                type="button"
                className="px-1 text-slate-400 hover:text-red-500 disabled:opacity-40"
                disabled={locked}
                onClick={() => remove(i)}
                aria-label="删除"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function QaSection() {
  const busy = useAppStore((s) => s.phase === "translating" || s.queueRunning || s.glossaryStatus === "building");
  const findings = useAppStore((s) => s.qaFindings);
  const ran = useAppStore((s) => s.qaRan);
  const setQaFindings = useAppStore((s) => s.setQaFindings);
  const targetLang = useAppStore((s) => s.params.targetLang);
  useAppStore((s) => s.docVersion);
  const { retranslate } = useTranslator();
  const [hint, setHint] = useState<string | null>(null);

  const run = () => {
    const doc = useAppStore.getState().document;
    if (!doc) return;
    if (!doc.entries.some((e) => e.translatedText)) {
      setHint("暂无译文可检查");
      return;
    }
    setHint(null);
    setQaFindings(inspectDocument(doc, targetLang));
  };

  const counts = new Map<string, number>();
  for (const f of findings) for (const c of f.codes) counts.set(c, (counts.get(c) ?? 0) + 1);

  return (
    <div className="glass-panel mt-2.5 flex flex-wrap items-center gap-3 p-3.5 text-xs">
      <button type="button" className="btn-primary min-h-8 text-xs" onClick={run} disabled={busy}>
        {ran ? "重新检查" : "检查漏译与异常行"}
      </button>
      {findings.length > 0 && (
        <button
          type="button"
          className="btn-secondary min-h-8 text-xs"
          disabled={busy}
          onClick={() => void retranslate(findings.map((f) => f.id))}
        >
          重译 {findings.length} 条异常
        </button>
      )}
      {hint && <span className="text-amber-600">{hint}</span>}
      {!hint && ran && findings.length === 0 && (
        <span className="text-emerald-600 dark:text-emerald-400">✓ 全部通过</span>
      )}
      {findings.length > 0 && (
        <span className="text-slate-500 dark:text-slate-400">
          {[...counts.entries()]
            .map(([code, n]) => `${QA_LABEL[code as keyof typeof QA_LABEL]} ${n}`)
            .join(" · ")}
          {" （"}
          {findings
            .slice(0, 20)
            .map((f) => `#${f.id}`)
            .join("、")}
          {findings.length > 20 ? "…" : ""}
          {"）"}
        </span>
      )}
    </div>
  );
}

function CleanupSection() {
  const busy = useAppStore((s) => s.phase === "translating" || s.queueRunning || s.glossaryStatus === "building");
  const marks = useAppStore((s) => s.cleanupMarks);
  const cleanup = useAppStore((s) => s.cleanup);
  const setCleanup = useAppStore((s) => s.setCleanup);
  const restoreExcluded = useAppStore((s) => s.restoreExcluded);
  const { reparse, hasBytes } = useSubtitleLoaderContext();
  useAppStore((s) => s.docVersion);

  const option = (key: keyof typeof cleanup, label: string) => (
    <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-700 dark:text-slate-200">
      <input
        type="checkbox"
        checked={cleanup[key]}
        disabled={busy}
        onChange={(e) => {
          setCleanup({ [key]: e.target.checked });
          if (hasBytes) reparse();
        }}
      />
      <span>{label}</span>
    </label>
  );

  const dropped = marks.filter((m) => m.action === "drop");

  return (
    <div className="glass-panel mt-2.5 p-3.5 text-xs">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {option("removeWatermarks", "去水印署名")}
        {option("removeSymbolOnly", "去纯符号行")}
        {option("fixMusicNotes", "修复 ? 音符")}
        {option("stripFontTags", "剥离 <font>")}
        {dropped.length > 0 && (
          <button
            type="button"
            className="ml-auto text-teal-700 hover:underline disabled:opacity-40 dark:text-teal-300"
            disabled={busy}
            onClick={() => restoreExcluded()}
          >
            恢复全部排除行 ({dropped.length})
          </button>
        )}
      </div>

      {marks.length > 0 && (
        <div className="glass-subtle mt-2.5 max-h-48 divide-y divide-slate-200/60 overflow-auto dark:divide-white/10">
          {marks.map((m) => (
            <div key={`${m.id}-${m.action}`} className="flex items-center gap-2 px-2.5 py-1.5">
              <span className="w-10 shrink-0 font-mono text-slate-400">#{m.id}</span>
              <span className="shrink-0 text-slate-500">{m.reason}</span>
              <span className="min-w-0 flex-1 truncate text-slate-400 line-through">{m.before}</span>
              {m.after && <span className="min-w-0 flex-1 truncate text-slate-800 dark:text-slate-100">{m.after}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
