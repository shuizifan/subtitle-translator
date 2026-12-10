"use client";

import { useEffect, useRef, useState } from "react";
import { useAppStore } from "@/store";
import { useGlossaryBuilder, useTranslator } from "@/lib/useTranslator";
import { useSubtitleLoaderContext } from "@/lib/SubtitleLoaderContext";
import { inspectDocument, QA_LABEL } from "@/core/qa";
import { acceptNewGlossaryEntries, type GlossaryEntry } from "@/core/glossary";
import { useRequestDiagnostics, resetRequestDiagnostics } from "@/lib/requestDiagnostics";

type Section = "glossary" | "qa" | "cleanup" | "diagnostics" | null;

/**
 * 质检与诊断工作台：全片术语表 / 译文体检 / 源字幕清理 / API 请求诊断。
 */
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
  const phase = useAppStore((s) => s.phase);

  // 当批量队列因术语候选暂停待审核时，自动展开术语面板方便用户立即审核
  useEffect(() => {
    if (candidates.length > 0 && open === null) {
      setOpen("glossary");
    }
  }, [candidates.length, open]);

  const toggle = (s: Exclude<Section, null>) => setOpen((cur) => (cur === s ? null : s));

  const chip = (
    key: Exclude<Section, null>,
    icon: React.ReactNode,
    label: string,
    badge: string,
    badgeCls: string,
  ) => {
    const active = open === key;
    return (
      <button
        key={key}
        type="button"
        aria-expanded={active}
        onClick={() => toggle(key)}
        className={`glass-pill h-9 px-3 text-xs transition ${
          active
            ? "border-teal-500/45 bg-teal-500/15 text-teal-900 ring-1 ring-teal-500/25 dark:border-teal-400/40 dark:bg-teal-400/20 dark:text-teal-100"
            : "hover:bg-white/90 dark:hover:bg-slate-800/90"
        }`}
      >
        <span className="text-slate-500 dark:text-slate-300">{icon}</span>
        <span className="font-semibold">{label}</span>
        <span className={`rounded-full px-2 py-0.2 text-[11px] font-medium ${badgeCls}`}>{badge}</span>
      </button>
    );
  };

  return (
    <section className="workspace-shell pt-3.5" aria-label="质量与诊断工具">
      <div className="flex flex-wrap items-center gap-2">
        {chip(
          "glossary",
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>,
          "术语表",
          glossaryStatus === "building"
            ? glossaryProgress && glossaryProgress.total > 0
              ? `生成 ${glossaryProgress.done}/${glossaryProgress.total}`
              : "扫描中…"
            : candidates.length > 0
              ? `${candidates.length} 待审`
              : glossary.length > 0
                ? `${glossary.length} 条`
                : "未生成",
          glossaryStatus === "building"
            ? "bg-sky-500/15 text-sky-700 motion-safe:animate-pulse dark:text-sky-300"
            : candidates.length > 0
              ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
              : glossary.length > 0
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "bg-slate-500/10 text-slate-500 dark:bg-white/10 dark:text-slate-400",
        )}

        {chip(
          "qa",
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="12" r="9" />
          </svg>,
          "译文体检",
          qaRan ? (qaFindings.length > 0 ? `${qaFindings.length} 可疑` : "全部通过") : "未检查",
          qaFindings.length > 0
            ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
            : qaRan
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "bg-slate-500/10 text-slate-500 dark:bg-white/10 dark:text-slate-400",
        )}

        {chip(
          "cleanup",
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
          </svg>,
          "源字幕清理",
          cleanupMarks.length > 0 ? `${cleanupMarks.length} 条` : "无杂项",
          cleanupMarks.length > 0
            ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
            : "bg-slate-500/10 text-slate-500 dark:bg-white/10 dark:text-slate-400",
        )}

        {phase === "translating" && (
          <span className="text-xs text-slate-500 dark:text-slate-400">翻译进行中，部分修改暂锁定</span>
        )}

        {diagnostics.requests > 0 && (
          <div className="ml-auto">
            {chip(
              "diagnostics",
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>,
              "请求诊断",
              `${diagnostics.requests} 次${diagnostics.failedRequests ? ` · ${diagnostics.failedRequests} 异常` : ""}`,
              diagnostics.failedRequests
                ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                : "bg-slate-500/10 text-slate-600 dark:bg-white/10 dark:text-slate-300",
            )}
          </div>
        )}
      </div>

      {open === "glossary" && <GlossarySection onClose={() => setOpen(null)} />}
      {open === "qa" && <QaSection onClose={() => setOpen(null)} />}
      {open === "cleanup" && <CleanupSection onClose={() => setOpen(null)} />}
      {open === "diagnostics" && <RequestDiagnostics onClose={() => setOpen(null)} />}
    </section>
  );
}

function PanelShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="glass-panel mt-3 p-4 text-sm sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="收起面板"
          className="rounded-xl p-1.5 text-xs text-slate-400 transition hover:bg-slate-500/10 hover:text-slate-700 dark:hover:text-slate-200"
        >
          ✕
        </button>
      </div>
      {children}
    </div>
  );
}

function RequestDiagnostics({ onClose }: { onClose: () => void }) {
  const d = useRequestDiagnostics();
  const busy = useAppStore((s) => s.phase === "translating" || s.queueRunning || s.glossaryStatus === "building");
  if (!d.requests) return null;

  return (
    <PanelShell
      title="API 请求与 Token 用量诊断"
      subtitle="仅在当前页面内存记录脱敏调用统计（不保存字幕正文或密钥）；推理 Token 已包含在输出总量中。"
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="glass-subtle p-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">总调用 / 异常</div>
          <div className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {d.requests}
            {d.failedRequests > 0 && <span className="ml-1.5 text-xs font-medium text-amber-600">/ {d.failedRequests} 失败</span>}
          </div>
        </div>
        <div className="glass-subtle p-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">输入 Prompt Tokens</div>
          <div className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {d.promptTokens.toLocaleString("en-US")}
          </div>
        </div>
        <div className="glass-subtle p-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">输出 Completion Tokens</div>
          <div className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {d.completionTokens.toLocaleString("en-US")}
            {d.reasoningTokens > 0 && (
              <span className="ml-1 text-[11px] font-normal text-slate-500">
                (推理 {d.reasoningTokens.toLocaleString("en-US")})
              </span>
            )}
          </div>
        </div>
        <div className="glass-subtle p-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">最近一次耗时</div>
          <div className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {d.last?.durationMs != null ? `${d.last.durationMs} ms` : "—"}
          </div>
        </div>
      </div>

      {d.last && (
        <div className="glass-subtle mt-3 p-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              最近响应：<code>{d.last.finishReason ?? "未返回完成原因"}</code> · 请求 ID：
              <code className="ml-1">{d.last.requestId ?? "未提供"}</code>
              {d.unknownUsageRequests > 0 ? ` · ${d.unknownUsageRequests} 次未返回用量` : ""}
            </span>
            <button
              type="button"
              className="text-xs font-medium text-teal-700 hover:underline disabled:opacity-40 dark:text-teal-300"
              disabled={busy}
              onClick={resetRequestDiagnostics}
            >
              重置统计
            </button>
          </div>
          <pre className="mt-2 max-h-40 overflow-auto rounded-xl bg-slate-900/5 p-2.5 font-mono text-[11px] dark:bg-black/30">
            {JSON.stringify(d.last.sentParameters, null, 2)}
          </pre>
        </div>
      )}
    </PanelShell>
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

function Spinner() {
  return (
    <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-teal-500/30 border-t-teal-600 align-[-2px] dark:border-teal-400/30 dark:border-t-teal-300" />
  );
}

function GlossarySection({ onClose }: { onClose: () => void }) {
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
    <PanelShell
      title="全片专名术语表"
      subtitle="自动抽取人名、地名与专有术语候选，经人工审核确认后注入各翻译批次，保证跨批次译名统一且绝不覆盖手工词条。"
      onClose={onClose}
    >
      <div className="flex flex-wrap items-center gap-3">
        {status === "building" && queueRunning ? (
          <span className="text-xs text-slate-500">批量生成术语中，可在上方队列面板停止</span>
        ) : status === "building" ? (
          <button type="button" className="btn-danger min-h-9 text-xs" onClick={cancel}>
            取消生成
          </button>
        ) : (
          <button type="button" className="btn-primary min-h-9 text-xs" onClick={build} disabled={locked}>
            {candidates.length > 0 ? "重新抽取术语候选" : "智能抽取术语候选"}
          </button>
        )}

        <button
          type="button"
          className="btn-secondary min-h-9 text-xs"
          disabled={locked}
          onClick={add}
        >
          + 手动添加词条
        </button>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={useGlossary}
            disabled={locked}
            onChange={(e) => setParams({ useGlossary: e.target.checked })}
          />
          <span>翻译时启用术语表</span>
        </label>

        {glossary.length > 0 && (
          <button
            type="button"
            className="ml-auto text-xs text-slate-400 hover:text-red-600 hover:underline disabled:opacity-40"
            disabled={locked}
            onClick={() => setGlossary([])}
          >
            清空已确认词条
          </button>
        )}
      </div>

      {status === "building" && (
        <div className="glass-subtle mt-3.5 space-y-2 p-3">
          <p className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
            <Spinner />
            {progress && progress.phase === "requesting" && progress.total > 0 ? (
              <span>
                已抽出 <strong>{progress.candidates}</strong> 个专名线索，正在请求模型（第{" "}
                {Math.min(progress.done + 1, progress.total)}/{progress.total} 批）· 已获{" "}
                <strong>{progress.terms}</strong> 条候选 · {elapsed}s
              </span>
            ) : (
              <span>正在扫描全片专名线索…（{elapsed}s）</span>
            )}
          </p>
          {progress && progress.total > 0 && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-300/60 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-500 to-sky-500 transition-all duration-300"
                style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {error && <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">{error}</p>}

      {candidates.length > 0 && (
        <div className="mt-4 rounded-2xl border border-amber-400/45 bg-amber-500/[0.06] p-3.5 dark:border-amber-400/35">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-xs font-semibold text-amber-900 dark:text-amber-200">
              待审核候选（{candidates.length} 条 · 确认后生效）
            </strong>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-primary min-h-8 rounded-lg px-2.5 py-1 text-xs"
                disabled={locked}
                onClick={() => {
                  const accepted = acceptNewGlossaryEntries(glossary, candidates);
                  const existing = new Set(glossary.map((e) => e.term.trim().toLocaleLowerCase()));
                  setGlossary(accepted);
                  setCandidates(candidates.filter((e) => existing.has(e.term.trim().toLocaleLowerCase())));
                }}
              >
                接受全部新词（保留冲突）
              </button>
              <button
                type="button"
                className="btn-ghost min-h-8 text-xs"
                disabled={locked}
                onClick={() => setCandidates([])}
              >
                全部忽略
              </button>
            </div>
          </div>

          <div className="mt-3 max-h-72 space-y-2 overflow-auto pr-1">
            {candidates.map((candidate, i) => {
              const existingIndex = glossary.findIndex(
                (e) => e.term.trim().toLocaleLowerCase() === candidate.term.trim().toLocaleLowerCase(),
              );
              const existing = glossary[existingIndex];
              const evidence =
                document?.entries
                  .filter((e) => e.originalText.toLocaleLowerCase().includes(candidate.term.toLocaleLowerCase()))
                  .slice(0, 2) ?? [];
              return (
                <div key={`${candidate.term}-${i}`} className="glass-subtle rounded-xl p-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-900/5 px-2 py-0.5 font-mono text-xs font-semibold dark:bg-white/10">
                      {candidate.term}
                    </span>
                    <span className="text-xs text-slate-400">→</span>
                    <span className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                      {candidate.translation}
                    </span>
                    {existing && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-800 dark:text-amber-300">
                        当前已确认：{existing.translation}
                      </span>
                    )}
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        className="btn-secondary min-h-7 rounded-lg px-2.5 py-0.5 text-xs"
                        disabled={locked}
                        onClick={() => {
                          if (existing)
                            setGlossary(glossary.map((e, index) => (index === existingIndex ? { ...candidate } : e)));
                          else setGlossary(acceptNewGlossaryEntries(glossary, [candidate]));
                          setCandidates(candidates.filter((_, index) => index !== i));
                        }}
                      >
                        {existing ? "替换现有词条" : "接受"}
                      </button>
                      <button
                        type="button"
                        className="rounded-lg px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-500/10"
                        disabled={locked}
                        onClick={() => setCandidates(candidates.filter((_, index) => index !== i))}
                      >
                        {existing ? "保留原词" : "忽略"}
                      </button>
                    </div>
                  </div>
                  {evidence.map((e) => (
                    <p key={e.id} className="mt-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      #{e.id}：{e.originalText.slice(0, 180)}
                    </p>
                  ))}
                  {evidence.length === 0 && (
                    <p className="mt-1 text-[11px] text-amber-600">未匹配到直接原文片段，建议核实后再接受。</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {glossary.length > 0 ? (
        <div className="glass-subtle mt-3.5 max-h-72 divide-y divide-slate-200/60 overflow-auto dark:divide-white/10">
          {glossary.map((e, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 px-3 py-1.5">
              <input
                className="rounded-lg border border-transparent bg-transparent px-2 py-1 font-mono text-xs text-slate-800 hover:border-slate-300/70 focus:border-teal-500 focus:bg-white/80 focus:outline-none dark:text-slate-200 dark:hover:border-white/15 dark:focus:bg-slate-900/80"
                value={e.term}
                disabled={locked}
                placeholder="原文专名"
                onChange={(ev) => update(i, { term: ev.target.value })}
              />
              <input
                className="rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-slate-900 hover:border-slate-300/70 focus:border-teal-500 focus:bg-white/80 focus:outline-none dark:text-white dark:hover:border-white/15 dark:focus:bg-slate-900/80"
                value={e.translation}
                disabled={locked}
                placeholder="统一译名"
                onChange={(ev) => update(i, { translation: ev.target.value })}
              />
              <button
                type="button"
                className="rounded-lg p-1 text-xs text-slate-400 hover:bg-red-500/10 hover:text-red-500 disabled:opacity-40"
                disabled={locked}
                onClick={() => remove(i)}
                aria-label="删除词条"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      ) : (
        candidates.length === 0 &&
        status !== "building" && (
          <p className="mt-3 text-xs text-slate-400">当前暂无已确认词条，可点击上方抽取或手动添加。</p>
        )
      )}
    </PanelShell>
  );
}

function QaSection({ onClose }: { onClose: () => void }) {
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
    const translated = doc.entries.filter((e) => e.translatedText).length;
    if (translated === 0) {
      setHint("当前还没有已翻译条目，请先执行翻译再运行体检。");
      return;
    }
    setHint(null);
    setQaFindings(inspectDocument(doc, targetLang));
  };

  const counts = new Map<string, number>();
  for (const f of findings) for (const c of f.codes) counts.set(c, (counts.get(c) ?? 0) + 1);

  return (
    <PanelShell
      title="译文质量自动体检"
      subtitle="检测「模型原样复读原文」「目标为中文却不含汉字」「译文与原文长度比异常」等隐蔽问题，命中行将在表格中高亮并支持一键重译。"
      onClose={onClose}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" className="btn-primary min-h-9 text-xs" onClick={run} disabled={busy}>
          {ran ? "重新扫描体检" : "开始全片体检"}
        </button>
        {findings.length > 0 && (
          <button
            type="button"
            className="btn-secondary min-h-9 text-xs"
            disabled={busy}
            onClick={() => void retranslate(findings.map((f) => f.id))}
          >
            一键重译 {findings.length} 条可疑字幕
          </button>
        )}
      </div>

      {hint && <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">{hint}</p>}
      {!hint && ran && findings.length === 0 && (
        <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          ✓ 全片译文体检通过，未发现异常条目。
        </p>
      )}
      {findings.length > 0 && (
        <div className="glass-subtle mt-3.5 p-3">
          <div className="flex flex-wrap gap-2 text-xs">
            {[...counts.entries()].map(([code, n]) => (
              <span
                key={code}
                className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-medium text-amber-800 dark:text-amber-300"
              >
                {QA_LABEL[code as keyof typeof QA_LABEL]}：{n} 条
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            涉及行号（可在下方筛选栏切换至「体检可疑」逐条查看）：
            <span className="ml-1 font-mono">
              {findings
                .slice(0, 40)
                .map((f) => `#${f.id}`)
                .join("、")}
              {findings.length > 40 ? " …" : ""}
            </span>
          </p>
        </div>
      )}
    </PanelShell>
  );
}

function CleanupSection({ onClose }: { onClose: () => void }) {
  const busy = useAppStore((s) => s.phase === "translating" || s.queueRunning || s.glossaryStatus === "building");
  const marks = useAppStore((s) => s.cleanupMarks);
  const cleanup = useAppStore((s) => s.cleanup);
  const setCleanup = useAppStore((s) => s.setCleanup);
  const restoreExcluded = useAppStore((s) => s.restoreExcluded);
  const { reparse, hasBytes } = useSubtitleLoaderContext();
  useAppStore((s) => s.docVersion);

  const option = (key: keyof typeof cleanup, label: string) => {
    const checked = cleanup[key];
    return (
      <label
        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
          checked
            ? "border-teal-500/35 bg-teal-500/10 text-teal-900 dark:border-teal-400/35 dark:bg-teal-400/15 dark:text-teal-200"
            : "border-slate-300/50 bg-white/45 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
        }`}
      >
        <input
          type="checkbox"
          checked={checked}
          disabled={busy}
          onChange={(e) => {
            setCleanup({ [key]: e.target.checked });
            if (hasBytes) reparse();
          }}
        />
        <span>{label}</span>
      </label>
    );
  };

  const dropped = marks.filter((m) => m.action === "drop");

  return (
    <PanelShell
      title="源字幕杂项与水印清理"
      subtitle="自动识别压制组署名、字幕站水印、纯符号占位条以及乱码音符。被排除行在表格中置灰展示，不消耗 Token，可随时单条或批量恢复。"
      onClose={onClose}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        {option("removeWatermarks", "剔除压制组问候语 / 字幕站署名水印")}
        {option("removeSymbolOnly", "剔除纯符号无意义占位条（如 **）")}
        {option("fixMusicNotes", "将歌词行首尾半角 ? 还原为音符 ♪")}
        {option("stripFontTags", "剥离源内联 <font> 字体与超大字号")}
      </div>
      <p className="mt-2 text-[11px] text-slate-400">
        提示：切换上方开关将按最新规则重新解析当前源文件（会重置已有未导出的译文）。
      </p>

      {marks.length > 0 ? (
        <>
          <div className="glass-subtle mt-3 max-h-56 divide-y divide-slate-200/60 overflow-auto text-xs dark:divide-white/10">
            {marks.map((m) => (
              <div key={`${m.id}-${m.action}`} className="flex flex-wrap items-start gap-2 px-3 py-2 sm:flex-nowrap">
                <span className="w-11 shrink-0 font-mono text-slate-400">#{m.id}</span>
                <span className="shrink-0 rounded-full bg-sky-500/10 px-2 py-0.2 text-[11px] text-sky-700 dark:text-sky-300">
                  {m.reason}
                </span>
                <span className="min-w-0 flex-1 break-all text-slate-500 line-through decoration-slate-300 dark:text-slate-400">
                  {m.before.slice(0, 120)}
                </span>
                {m.after && (
                  <span className="min-w-0 flex-1 break-all font-medium text-slate-900 dark:text-slate-100">
                    → {m.after.slice(0, 120)}
                  </span>
                )}
              </div>
            ))}
          </div>
          {dropped.length > 0 && (
            <button
              type="button"
              className="btn-secondary mt-3 min-h-8 text-xs"
              disabled={busy}
              onClick={() => restoreExcluded()}
            >
              全部恢复参与翻译（共 {dropped.length} 条）
            </button>
          )}
        </>
      ) : (
        <p className="mt-3 text-xs text-slate-400">当前字幕很干净，未检测到需要清理的水印或异常符号。</p>
      )}
    </PanelShell>
  );
}
