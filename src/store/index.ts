// Zustand：贯穿全程的「任务 / 工作流」状态（见规范 §2、§4）。
"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { v4 as uuid } from "uuid";
import type { ParseIssue, SubtitleDocument } from "@/core/model";
import { DEFAULT_STYLE_PROMPT } from "@/core/translator/prompt";
import type { ReasoningEffort } from "@/core/translator/llmClient";
import { defaultGeneration, type GenerationSettings } from "@/core/translator/config";
import type { BilingualLayout, LanguageOrder } from "@/core/bilingual";
import type { StyleConfig, AssStyleConfig } from "@/core/styling";
import { DEFAULT_STYLE, DEFAULT_ASS_STYLE } from "@/core/styling";
import type { CleanupMark, CleanupOptions } from "@/core/cleanup";
import { DEFAULT_CLEANUP } from "@/core/cleanup";
import type { GlossaryEntry } from "@/core/glossary";
import type { GlossaryProgress } from "@/core/glossary/build";
import type { QaFinding } from "@/core/qa";
import { deriveBaseName } from "@/core/naming";

/** 一个翻译服务配置（OpenAI 兼容）。支持多个、可切换。 */
export interface ApiProfile {
  id: string;
  name: string;
  baseURL: string;
  apiKey: string;
  model: string;
  authMode?: "bearer" | "none";
  rememberKey?: boolean;
  modelConfigs?: Record<string, GenerationSettings>;
}

export interface TranslateParams {
  sourceLang: string; // "auto" = 自动检测
  targetLang: string;
  targetLocale: string;
  customStyle: string;
  /** 可编辑的系统提示词模板（含 {{to}} {{from}} 占位符） */
  systemPrompt: string;
  /** 每次请求最大段落数（batch size），默认 20 */
  batchSize: number;
  concurrency: number;
  maxRetries: number;
  contextLines: number;
  /** 携带后文几条作为参考（批尾条目也能看到下一条），默认 2 */
  trailingContextLines: number;
  /** 每批原文字符数上限（0=不限）；与 batchSize 取先到者 */
  maxCharsPerBatch: number;
  /** 解析后按正文自动判定源语言并回填（默认开） */
  autoDetectSource: boolean;
  /** 翻译时使用术语表（默认开；术语表为空时无影响） */
  useGlossary: boolean;
  /** 温度，默认 0 */
  temperature: number;
  maxTokens: number;
  /** 旧配置迁移字段；新配置保存在服务的 modelConfigs 中。 */
  reasoningEffort: ReasoningEffort;
}

export interface BilingualParams {
  layout: BilingualLayout; // dual-entry(双轨) / single-entry(单轨) / translated-only
  order: LanguageOrder;
  /** 导出语言码覆盖；空串=按目标语言自动推断 */
  langCode: string;
  /** 「仅译文」附加文字；空串=自动（AI中文） */
  translatedLabel: string;
  /** 「双语」附加文字；空串=自动（AI中英双语） */
  bilingualLabel: string;
  /** 合并每种语言内部换行为一行，避免双语行数翻倍（默认 true） */
  collapseLines: boolean;
}

export type Phase = "idle" | "parsed" | "translating" | "done";

export type QueueStatus = "pending" | "running" | "review" | "done" | "error" | "cancelled";

/** 批量队列里的一个文件（见改进建议 #7：媒体库场景一次几十部起步）。 */
export interface QueueItem {
  id: string;
  /** 文件名 */
  name: string;
  /** 相对路径（拖文件夹时含子目录），打包时保留原目录结构 */
  path: string;
  size: number;
  bytes: Uint8Array;
  status: QueueStatus;
  reviewDocumentId?: string;
  error?: string;
  translated?: number;
  total?: number;
  /** 翻译完成后生成的导出内容 */
  outputs?: { path: string; content: string }[];
}

/** 可在设置弹窗里以「草稿」方式编辑、保存时整体写回的配置集合。 */
export interface SettingsSnapshot {
  apiProfiles: ApiProfile[];
  activeProfileId: string | null;
  params: TranslateParams;
  bilingual: BilingualParams;
  style: StyleConfig;
  assStyle: AssStyleConfig;
  cleanup: CleanupOptions;
}

interface AppState extends SettingsSnapshot {
  // 文档
  fileName: string | null;
  exportBaseName: string;
  detectedEncoding: string | null;
  document: SubtitleDocument | null;
  parseIssues: ParseIssue[];
  phase: Phase;
  /** 源字幕清理识别出的非台词条目（已应用到 document 上） */
  cleanupMarks: CleanupMark[];
  /** 按正文判定出的源语言（展示用；"auto"=没判定出来） */
  detectedLang: string | null;

  // 术语表
  glossary: GlossaryEntry[];
  glossaryCandidates: GlossaryEntry[];
  glossaryStatus: "idle" | "building" | "ready" | "error";
  glossaryError: string | null;
  /** 生成过程中的进度（扫描 / 第几批），null＝没有正在进行的生成 */
  glossaryProgress: GlossaryProgress | null;

  /** 译文体检结果（导出前的机械校验；空数组=没跑过或全部通过） */
  qaFindings: QaFinding[];
  qaRan: boolean;

  // 进度
  progress: {
    completedBatches: number;
    totalBatches: number;
    translatedEntries: number;
    totalEntries: number;
    failedEntries: number;
  } | null;
  failedIds: number[];
  /** 最近一次翻译失败的原因（有未翻译条目时解释原因用） */
  translateError: string | null;
  docVersion: number;
  /** 上传时检测到「疑似已是双语」的提示（再翻译会覆盖已有译文）；可关闭。 */
  bilingualWarning: boolean;

  /** 批量队列 */
  queue: QueueItem[];
  queueRunning: boolean;

  // actions
  setDocument: (
    doc: SubtitleDocument,
    fileName: string,
    encoding: string,
    issues: ParseIssue[],
    extra?: { cleanupMarks?: CleanupMark[]; detectedLang?: string | null },
  ) => void;
  reset: () => void;
  setExportBaseName: (name: string) => void;
  updateTranslation: (id: number, text: string) => void;
  /** 清空指定条目的译文（重译前用） */
  clearTranslations: (ids: number[]) => void;
  /** 恢复被清理排除的条目 */
  restoreExcluded: (id?: number) => void;
  /** 手动排除或恢复单条字幕（不参与翻译与导出） */
  toggleEntryExcluded: (id: number) => void;

  setGlossary: (entries: GlossaryEntry[]) => void;
  setGlossaryCandidates: (entries: GlossaryEntry[]) => void;
  setGlossaryStatus: (status: AppState["glossaryStatus"], error?: string | null) => void;
  setGlossaryProgress: (p: GlossaryProgress | null) => void;
  setQaFindings: (findings: QaFinding[]) => void;

  /** 快捷改单项参数（不走设置弹窗草稿） */
  setParams: (p: Partial<TranslateParams>) => void;
  /** 快捷改双语排版选项（导出菜单即时切换） */
  setBilingual: (p: Partial<BilingualParams>) => void;
  /** 改源字幕清理选项（改完需由调用方重新解析当前文件） */
  setCleanup: (p: Partial<CleanupOptions>) => void;

  // 这些只供「快捷控制条」即时切换（不走草稿）
  selectProfile: (id: string) => void;
  setSourceLang: (v: string) => void;
  setTargetLang: (v: string) => void;

  /** 设置弹窗「保存」时整体写回 */
  applySettings: (s: SettingsSnapshot) => void;

  setPhase: (p: Phase) => void;
  setProgress: (p: AppState["progress"]) => void;
  setFailedIds: (ids: number[], error?: string | null) => void;
  bumpDocVersion: () => void;
  setBilingualWarning: (v: boolean) => void;

  enqueueFiles: (items: Array<Omit<QueueItem, "id" | "status">>) => void;
  updateQueueItem: (id: string, patch: Partial<QueueItem>) => void;
  removeQueueItem: (id: string) => void;
  clearQueue: () => void;
  setQueueRunning: (v: boolean) => void;
}

export const DEFAULT_PARAMS: TranslateParams = {
  sourceLang: "auto",
  targetLang: "Simplified Chinese",
  targetLocale: "",
  customStyle: "",
  systemPrompt: DEFAULT_STYLE_PROMPT,
  batchSize: 20,
  concurrency: 6,
  maxRetries: 3,
  contextLines: 10,
  trailingContextLines: 5,
  maxCharsPerBatch: 1600,
  autoDetectSource: true,
  useGlossary: true,
  temperature: 0,
  maxTokens: 16384,
  reasoningEffort: "auto",
};

export const DEFAULT_BILINGUAL: BilingualParams = {
  // single-entry（一条 cue 两行）而非 dual-entry：后者对同一时间轴输出两条独立 cue，
  // Emby / Plex / Jellyfin 对重叠 cue 的堆叠渲染不一致，可能只显示一条。
  layout: "single-entry",
  order: "translation-first",
  langCode: "",
  translatedLabel: "",
  bilingualLabel: "",
  collapseLines: true,
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      fileName: null,
      exportBaseName: "",
      detectedEncoding: null,
      document: null,
      parseIssues: [],
      phase: "idle",
      apiProfiles: [],
      activeProfileId: null,
      params: DEFAULT_PARAMS,
      style: DEFAULT_STYLE,
      assStyle: DEFAULT_ASS_STYLE,
      bilingual: DEFAULT_BILINGUAL,
      cleanup: DEFAULT_CLEANUP,
      cleanupMarks: [],
      detectedLang: null,
      glossary: [],
          glossaryCandidates: [],
      glossaryStatus: "idle",
      glossaryError: null,
      glossaryProgress: null,
      qaFindings: [],
      qaRan: false,
      progress: null,
      failedIds: [],
      translateError: null,
      docVersion: 0,
      bilingualWarning: false,
      queue: [],
      queueRunning: false,

      setDocument: (doc, fileName, encoding, issues, extra) =>
        set((s) => ({
          document: doc,
          fileName,
          exportBaseName: deriveBaseName(fileName),
          detectedEncoding: encoding,
          parseIssues: issues,
          phase: "parsed",
          progress: null,
          failedIds: [],
          translateError: null,
          cleanupMarks: extra?.cleanupMarks ?? [],
          detectedLang: extra?.detectedLang ?? null,
          glossary: [],
          glossaryCandidates: [],
          glossaryStatus: "idle",
          glossaryError: null,
          glossaryProgress: null,
          qaFindings: [],
          qaRan: false,
          docVersion: s.docVersion + 1,
          bilingualWarning: false,
        })),

      reset: () =>
        set({
          document: null,
          fileName: null,
          exportBaseName: "",
          detectedEncoding: null,
          parseIssues: [],
          phase: "idle",
          progress: null,
          failedIds: [],
          translateError: null,
          cleanupMarks: [],
          detectedLang: null,
          glossary: [],
          glossaryCandidates: [],
          glossaryStatus: "idle",
          glossaryError: null,
          glossaryProgress: null,
          qaFindings: [],
          qaRan: false,
          bilingualWarning: false,
        }),

      setExportBaseName: (exportBaseName) => set({ exportBaseName }),

      updateTranslation: (id, text) =>
        set((s) => {
          if (!s.document) return {};
          const entry = s.document.entries.find((e) => e.id === id);
          if (entry) entry.translatedText = text;
          return { docVersion: s.docVersion + 1 };
        }),

      clearTranslations: (ids) =>
        set((s) => {
          if (!s.document) return {};
          const wanted = new Set(ids);
          for (const e of s.document.entries) if (wanted.has(e.id)) e.translatedText = "";
          return { docVersion: s.docVersion + 1 };
        }),

      restoreExcluded: (id) =>
        set((s) => {
          if (!s.document) return {};
          for (const e of s.document.entries) {
            if (id == null || e.id === id) {
              if (e.excluded) {
                e.excluded = false;
                e.excludedReason = undefined;
              }
            }
          }
          return {
            cleanupMarks: s.cleanupMarks.filter((m) => m.action !== "drop" || (id != null && m.id !== id)),
            docVersion: s.docVersion + 1,
          };
        }),

      toggleEntryExcluded: (id) =>
        set((s) => {
          if (!s.document) return {};
          const entry = s.document.entries.find((e) => e.id === id);
          if (!entry) return {};
          if (entry.excluded) {
            entry.excluded = false;
            entry.excludedReason = undefined;
          } else {
            entry.excluded = true;
            entry.excludedReason = "手动排除";
          }
          return { docVersion: s.docVersion + 1 };
        }),

      setGlossary: (entries) => set({ glossary: entries }),
      setGlossaryCandidates: (entries) => set({ glossaryCandidates: entries }),
      setGlossaryStatus: (status, error) =>
        set({
          glossaryStatus: status,
          glossaryError: error ?? null,
          // 离开「生成中」时顺手清掉进度，避免残留一个不再前进的批次数
          ...(status === "building" ? {} : { glossaryProgress: null }),
        }),
      setGlossaryProgress: (p) => set({ glossaryProgress: p }),
      setQaFindings: (findings) => set({ qaFindings: findings, qaRan: true }),

      setParams: (p) => set((s) => ({ params: { ...s.params, ...p } })),
      setBilingual: (p) => set((s) => ({ bilingual: { ...s.bilingual, ...p } })),
      setCleanup: (p) => set((s) => ({ cleanup: { ...s.cleanup, ...p } })),

      selectProfile: (id) => set({ activeProfileId: id }),
      setSourceLang: (v) => set((s) => ({ params: { ...s.params, sourceLang: v } })),
      setTargetLang: (v) => set((s) => ({ params: { ...s.params, targetLang: v } })),

      applySettings: (snap) =>
        set({
          apiProfiles: snap.apiProfiles,
          activeProfileId: snap.activeProfileId,
          params: snap.params,
          bilingual: snap.bilingual,
          style: snap.style,
          assStyle: snap.assStyle,
          cleanup: snap.cleanup,
        }),

      setPhase: (p) => set({ phase: p }),
      setProgress: (p) => set({ progress: p }),
      setFailedIds: (ids, error) => set({ failedIds: ids, translateError: error ?? null }),
      bumpDocVersion: () => set((s) => ({ docVersion: s.docVersion + 1 })),
      setBilingualWarning: (v) => set({ bilingualWarning: v }),

      enqueueFiles: (items) =>
        set((s) => ({
          queue: [
            ...s.queue,
            ...items
              // 同名同大小的文件不重复入队（拖两次同一个文件夹很常见）
              .filter((it) => !s.queue.some((q) => q.path === it.path && q.size === it.size))
              .map((it) => ({ ...it, id: uuid(), status: "pending" as QueueStatus })),
          ],
        })),
      updateQueueItem: (id, patch) =>
        set((s) => ({ queue: s.queue.map((q) => (q.id === id ? { ...q, ...patch } : q)) })),
      removeQueueItem: (id) => set((s) => ({ queue: s.queue.filter((q) => q.id !== id) })),
      clearQueue: () => set({ queue: [] }),
      setQueueRunning: (v) => set({ queueRunning: v }),
    }),
    {
      name: "subtitle-translator",
      version: 4,
      migrate: (persisted) => migrateSettings(persisted),
      partialize: (s) => ({
        apiProfiles: profilesForStorage(s.apiProfiles),
        activeProfileId: s.activeProfileId,
        params: s.params,
        style: s.style,
        assStyle: s.assStyle,
        bilingual: s.bilingual,
        cleanup: s.cleanup,
      }),
      // 深合并：保证新增字段（systemPrompt / 标签 / 配色方案等）在老缓存上也能取到默认值
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        return {
          ...current,
          ...p,
          params: { ...current.params, ...(p.params ?? {}) },
          bilingual: { ...current.bilingual, ...(p.bilingual ?? {}) },
          style: { ...current.style, ...(p.style ?? {}) },
          cleanup: { ...current.cleanup, ...(p.cleanup ?? {}) },
          // 旧缓存的 assStyle 形态不同（resizeEnabled / 旧默认值），缺 forceStyle 则回退到新默认
          assStyle: p.assStyle && "forceStyle" in p.assStyle ? { ...current.assStyle, ...p.assStyle } : current.assStyle,
          apiProfiles: p.apiProfiles ?? current.apiProfiles,
          activeProfileId: p.activeProfileId ?? current.activeProfileId,
        };
      },
    },
  ),
);

/** 取当前激活的服务配置。 */
export function getActiveProfile(s: AppState): ApiProfile | null {
  return s.apiProfiles.find((p) => p.id === s.activeProfileId) ?? null;
}

/** 生成一份新的服务配置（供设置草稿用）。 */
export function newProfile(partial?: Partial<ApiProfile>): ApiProfile {
  return {
    id: uuid(),
    name: partial?.name ?? "新服务",
    baseURL: partial?.baseURL ?? "",
    apiKey: partial?.apiKey ?? "",
    model: partial?.model ?? "",
    authMode: "bearer",
    rememberKey: true,
    modelConfigs: structuredClone(partial?.modelConfigs ?? {}),
  };
}

/** 取当前完整配置快照（供设置弹窗初始化草稿）。 */
export function snapshotSettings(s: AppState): SettingsSnapshot {
  return {
    apiProfiles: structuredClone(s.apiProfiles),
    activeProfileId: s.activeProfileId,
    params: { ...s.params },
    bilingual: { ...s.bilingual },
    style: { ...s.style, original: { ...s.style.original }, translation: { ...s.style.translation } },
    assStyle: { ...s.assStyle },
    cleanup: { ...s.cleanup },
  };
}


/** v0/v1/v2 仅补结构，不把等于旧默认值误当作用户未配置。 */
export function migrateSettings(persisted: unknown): Partial<SettingsSnapshot> {
  const p = persisted && typeof persisted === "object" && !Array.isArray(persisted)
    ? structuredClone(persisted) as Partial<SettingsSnapshot> : {};
  const legacy = p.params;
  if (Array.isArray(p.apiProfiles)) {
    p.apiProfiles = p.apiProfiles.filter((profile) => profile && typeof profile === "object").map((profile) => {
      let models = profile.modelConfigs ?? {};
      if (profile.model && !Object.hasOwn(models, profile.model)) {
        models = { ...models, [profile.model]: {
          ...defaultGeneration(),
          temperature: typeof legacy?.temperature === "number" ? legacy.temperature : null,
          reasoningEffort: legacy?.reasoningEffort ?? "auto",
          outputBudget: { mode: "manual", limit: legacy?.maxTokens ?? 16384 },
        } };
      }
      return { ...profile, authMode: "bearer", rememberKey: true, modelConfigs: models };
    });
  }
  return p;
}

/** 保存全部服务密钥；生成新对象，不修改运行配置。 */
export function profilesForStorage(profiles: ApiProfile[]): ApiProfile[] {
  return profiles.map((profile) => ({ ...profile, authMode: "bearer", rememberKey: true }));
}
