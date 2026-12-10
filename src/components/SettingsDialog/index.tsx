"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  newProfile,
  snapshotSettings,
  useAppStore,
  type ApiProfile,
  type BilingualParams,
  type SettingsSnapshot,
  type TranslateParams,
} from "@/store";
import { testConnection } from "@/core/translator/llmClient";
import {
  defaultGeneration,
  resolveLlmConfig,
  buildChatCompletionsUrl,
  type GenerationSettings,
} from "@/core/translator/config";
import { buildProfileShareUrl, updateProfileSafely } from "@/core/translator/profileSharing";
import { SERVICE_PRESETS } from "@/core/translator/providerPresets";
import { DEFAULT_STYLE_PROMPT } from "@/core/translator/prompt";
import { LANGUAGE_CODES, autoDescriptor } from "@/core/naming";
import {
  ASS_SIZE_PRESETS,
  COLOR_SCHEMES,
  DEFAULT_STYLE,
  TRANSLATION_WHITE,
  type AssStyleConfig,
  type StyleConfig,
} from "@/core/styling";

export type SettingsTab = "service" | "params" | "prompt" | "bilingual";

const TABS: { key: SettingsTab; label: string }[] = [
  { key: "service", label: "服务" },
  { key: "params", label: "参数" },
  { key: "prompt", label: "提示词" },
  { key: "bilingual", label: "双语与导出" },
];

export function SettingsDialog({
  open,
  initialTab,
  onClose,
}: {
  open: boolean;
  initialTab?: SettingsTab;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<SettingsTab>("service");
  const [draft, setDraft] = useState<SettingsSnapshot | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const tablistRef = useRef<HTMLDivElement>(null);
  const applySettings = useAppStore((s) => s.applySettings);

  useEffect(() => {
    if (open) {
      setDraft(snapshotSettings(useAppStore.getState()));
      if (initialTab) setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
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

  const patch = (p: Partial<SettingsSnapshot>) => setDraft((d) => (d ? { ...d, ...p } : d));
  const setParams = (p: Partial<TranslateParams>) => {
    if (draft) patch({ params: { ...draft.params, ...p } });
  };
  const setBilingual = (p: Partial<BilingualParams>) => {
    if (draft) patch({ bilingual: { ...draft.bilingual, ...p } });
  };
  const setStyle = (p: Partial<StyleConfig>) => {
    if (draft) patch({ style: { ...draft.style, ...p } });
  };
  const setAssStyle = (p: Partial<AssStyleConfig>) => {
    if (draft) patch({ assStyle: { ...draft.assStyle, ...p } });
  };

  const save = () => {
    if (draft) applySettings(draft);
    onClose();
  };

  const onTabKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const idx = TABS.findIndex((t) => t.key === tab);
    const nextIdx =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? TABS.length - 1
          : (idx + (e.key === "ArrowLeft" ? -1 : 1) + TABS.length) % TABS.length;
    const nextKey = TABS[nextIdx].key;
    setTab(nextKey);
    requestAnimationFrame(() => {
      const btn = tablistRef.current?.querySelector<HTMLButtonElement>(`#settings-tab-${nextKey}`);
      btn?.focus({ preventScroll: true });
      btn?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-title"
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
      className="glass-dialog m-auto max-h-[88dvh] w-[min(94vw,40rem)] overflow-hidden rounded-2xl"
    >
      {draft && (
        <div className="flex max-h-[88dvh] flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-200/70 px-4 py-3 dark:border-white/10">
            <h1 id="settings-title" className="text-base font-semibold text-slate-900 dark:text-white">
              设置
            </h1>
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-500/10 hover:text-slate-700 dark:hover:text-white"
              onClick={onClose}
              aria-label="关闭"
            >
              ✕
            </button>
          </div>

          <div
            ref={tablistRef}
            role="tablist"
            aria-label="设置分类"
            onKeyDown={onTabKeyDown}
            className="flex shrink-0 flex-nowrap gap-1 overflow-x-auto border-b border-slate-200/70 px-3 pt-1.5 [scrollbar-width:none] dark:border-white/10"
          >
            {TABS.map(({ key, label }) => {
              const selected = tab === key;
              return (
                <button
                  key={key}
                  id={`settings-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setTab(key)}
                  className={`shrink-0 whitespace-nowrap rounded-t-lg px-3 py-2 text-sm font-medium transition-colors ${
                    selected
                      ? "text-teal-700 dark:text-teal-300"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-4 sm:p-5">
            {tab === "service" && (
              <div role="tabpanel" aria-labelledby="settings-tab-service">
                <ServiceTab draft={draft} patch={patch} />
              </div>
            )}
            {tab === "params" && (
              <div role="tabpanel" aria-labelledby="settings-tab-params">
                <ParamsTab params={draft.params} setParams={setParams} />
              </div>
            )}
            {tab === "prompt" && (
              <div role="tabpanel" aria-labelledby="settings-tab-prompt">
                <PromptTab params={draft.params} setParams={setParams} />
              </div>
            )}
            {tab === "bilingual" && (
              <div role="tabpanel" aria-labelledby="settings-tab-bilingual">
                <BilingualTab
                  bilingual={draft.bilingual}
                  setBilingual={setBilingual}
                  style={draft.style}
                  setStyle={setStyle}
                  assStyle={draft.assStyle}
                  setAssStyle={setAssStyle}
                  params={draft.params}
                />
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200/70 px-4 py-3 dark:border-white/10">
            <button type="button" className="btn-secondary" onClick={onClose}>
              取消
            </button>
            <button type="button" className="btn-primary px-4" onClick={save}>
              保存
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

function ServiceTab({
  draft,
  patch,
}: {
  draft: SettingsSnapshot;
  patch: (p: Partial<SettingsSnapshot>) => void;
}) {
  const [results, setResults] = useState<Record<string, { ok: boolean; message: string } | "loading">>({});
  const [copied, setCopied] = useState<string | null>(null);
  const [customModels, setCustomModels] = useState<Record<string, boolean>>({});
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});
  const testVersions = useRef<Record<string, number>>({});

  const copyShareLink = async (p: ApiProfile) => {
    try {
      await navigator.clipboard.writeText(buildProfileShareUrl(window.location.href, p));
      setCopied(p.id);
      setTimeout(() => setCopied(null), 2000);
    } catch (error) {
      setResults((r) => ({
        ...r,
        [p.id]: { ok: false, message: error instanceof Error ? error.message : "复制失败" },
      }));
    }
  };

  const updateProfile = (id: string, p: Partial<ApiProfile>, generation?: Partial<GenerationSettings>) => {
    testVersions.current[id] = (testVersions.current[id] ?? 0) + 1;
    patch({
      apiProfiles: draft.apiProfiles.map((x) => {
        if (x.id !== id) return x;
        const next = updateProfileSafely(x, p);
        if (generation && !Object.hasOwn(next.modelConfigs ?? {}, next.model)) {
          next.modelConfigs = { ...next.modelConfigs, [next.model]: { ...defaultGeneration(), ...generation } };
        }
        return next;
      }),
    });
    setResults((r) => {
      const next = { ...r };
      delete next[id];
      return next;
    });
  };

  const addPresetProfile = (preset?: (typeof SERVICE_PRESETS)[number]) => {
    const defaultGen = preset?.models.find((m) => m.id === preset.model)?.generation;
    const np = newProfile(
      preset
        ? {
            name: preset.name,
            baseURL: preset.baseURL,
            model: preset.model,
            modelConfigs: defaultGen ? { [preset.model]: { ...defaultGeneration(), ...defaultGen } } : {},
          }
        : { name: `服务 ${draft.apiProfiles.length + 1}` },
    );
    patch({
      apiProfiles: [...draft.apiProfiles, np],
      activeProfileId: np.id,
    });
  };

  const removeProfile = (id: string) => {
    if (!window.confirm("删除这个翻译服务？")) return;
    const left = draft.apiProfiles.filter((x) => x.id !== id);
    patch({
      apiProfiles: left,
      activeProfileId: draft.activeProfileId === id ? (left[0]?.id ?? null) : draft.activeProfileId,
    });
  };

  const test = async (p: ApiProfile, mode: "connectivity" | "protocol") => {
    const version = (testVersions.current[p.id] ?? 0) + 1;
    testVersions.current[p.id] = version;
    setResults((r) => ({ ...r, [p.id]: "loading" }));
    try {
      const res = await testConnection(resolveLlmConfig(p, draft.params), mode);
      if (testVersions.current[p.id] === version) setResults((r) => ({ ...r, [p.id]: res }));
    } catch (error) {
      if (testVersions.current[p.id] === version) {
        setResults((r) => ({
          ...r,
          [p.id]: { ok: false, message: error instanceof Error ? error.message : "测试失败" },
        }));
      }
    }
  };

  return (
    <div className="space-y-3.5">
      {draft.apiProfiles.map((p) => {
        const provider = matchProvider(p.baseURL);
        const isCustom = customModels[p.id] || !provider?.models.some((m) => m.id === p.model);
        const isActive = draft.activeProfileId === p.id;
        const showKey = !!visibleKeys[p.id];

        return (
          <div
            key={p.id}
            className={`rounded-2xl border p-4 ${
              isActive
                ? "border-teal-500/45 bg-teal-500/[0.03] dark:border-teal-400/40"
                : "border-slate-200/80 bg-white/50 dark:border-white/10 dark:bg-white/[0.02]"
            }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  data-1p-ignore="true"
                  data-lpignore="true"
                  type="radio"
                  checked={isActive}
                  onChange={() => patch({ activeProfileId: p.id })}
                />
                <span>使用此服务</span>
              </label>
              <button
                type="button"
                className="text-xs text-red-500 hover:underline"
                onClick={() => removeProfile(p.id)}
              >
                删除
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`provider-${p.id}`} className="label">
                  服务商
                </label>
                <select
                  id={`provider-${p.id}`}
                  className="input"
                  value={provider?.label ?? "custom"}
                  onChange={(e) => {
                    const selected = SERVICE_PRESETS.find((sp) => sp.label === e.target.value);
                    setCustomModels((old) => ({ ...old, [p.id]: !selected }));
                    if (selected) {
                      updateProfile(
                        p.id,
                        {
                          name: selected.name,
                          baseURL: selected.baseURL,
                          model: selected.model,
                          authMode: "bearer",
                        },
                        selected.models.find((m) => m.id === selected.model)?.generation,
                      );
                    } else {
                      updateProfile(p.id, { baseURL: "", model: "" });
                    }
                  }}
                >
                  <option value="custom">自定义</option>
                  {SERVICE_PRESETS.map((sp) => (
                    <option key={sp.label} value={sp.label}>
                      {sp.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor={`name-${p.id}`} className="label">
                  名称
                </label>
                <input
                  id={`name-${p.id}`}
                  data-1p-ignore="true"
                  className="input"
                  value={p.name}
                  onChange={(e) => updateProfile(p.id, { name: e.target.value })}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor={`model-${p.id}`} className="label">
                  模型
                </label>
                <select
                  id={`model-${p.id}`}
                  className="input"
                  value={isCustom ? "custom" : p.model}
                  onChange={(e) => {
                    const custom = e.target.value === "custom";
                    setCustomModels((old) => ({ ...old, [p.id]: custom }));
                    if (!custom) {
                      updateProfile(
                        p.id,
                        { model: e.target.value },
                        provider?.models.find((m) => m.id === e.target.value)?.generation,
                      );
                    }
                  }}
                >
                  <option value="custom">自定义模型</option>
                  {provider?.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                {isCustom && (
                  <input
                    aria-label="自定义模型 ID"
                    data-1p-ignore="true"
                    className="input mt-2 font-mono text-xs"
                    placeholder="输入模型 ID"
                    value={p.model}
                    onChange={(e) => updateProfile(p.id, { model: e.target.value })}
                  />
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="label" title={endpointPreview(p.baseURL)}>
                  Base URL
                </label>
                <input
                  data-1p-ignore="true"
                  data-lpignore="true"
                  className="input font-mono text-xs"
                  placeholder="https://api.deepseek.com"
                  value={p.baseURL}
                  onChange={(e) => updateProfile(p.id, { baseURL: e.target.value })}
                />
              </div>

              <div className="sm:col-span-2">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">API Key</label>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <button
                      type="button"
                      className="hover:text-slate-700 dark:hover:text-slate-200"
                      onClick={() => setVisibleKeys((v) => ({ ...v, [p.id]: !v[p.id] }))}
                    >
                      {showKey ? "隐藏" : "显示"}
                    </button>
                    {p.apiKey && (
                      <button
                        type="button"
                        className="hover:text-red-500"
                        onClick={() => updateProfile(p.id, { apiKey: "" })}
                      >
                        清空
                      </button>
                    )}
                  </div>
                </div>
                <input
                  data-1p-ignore="true"
                  data-lpignore="true"
                  className="input font-mono text-xs"
                  type={showKey ? "text" : "password"}
                  autoComplete="off"
                  placeholder="sk-..."
                  value={p.apiKey}
                  onChange={(e) => updateProfile(p.id, { apiKey: e.target.value })}
                />
              </div>
            </div>

            <GenerationFields
              profile={p}
              onChange={(generation) =>
                updateProfile(p.id, { modelConfigs: { ...p.modelConfigs, [p.model]: generation } })
              }
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn-secondary min-h-8 text-xs"
                onClick={() => void test(p, "connectivity")}
                disabled={!p.baseURL || !p.apiKey || !p.model || results[p.id] === "loading"}
              >
                {results[p.id] === "loading" ? "测试中…" : "测试连接"}
              </button>
              <button
                type="button"
                className="btn-secondary min-h-8 text-xs"
                onClick={() => void test(p, "protocol")}
                disabled={!p.baseURL || !p.apiKey || !p.model || results[p.id] === "loading"}
              >
                测试翻译
              </button>
              <button
                type="button"
                className="btn-secondary min-h-8 text-xs"
                onClick={() => void copyShareLink(p)}
                disabled={!p.baseURL}
              >
                {copied === p.id ? "✓ 已复制" : "分享配置"}
              </button>
              {results[p.id] && results[p.id] !== "loading" && (
                <span
                  className={`text-xs ${
                    (results[p.id] as { ok: boolean }).ok
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-red-600 dark:text-red-400"
                  }`}
                >
                  {(results[p.id] as { message: string }).message}
                </span>
              )}
            </div>
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {SERVICE_PRESETS.map((sp) => (
          <button
            key={sp.label}
            type="button"
            className="btn-secondary min-h-8 px-2.5 py-1 text-xs"
            onClick={() => addPresetProfile(sp)}
          >
            + {sp.label}
          </button>
        ))}
        <button
          type="button"
          className="btn-secondary min-h-8 px-2.5 py-1 text-xs"
          onClick={() => addPresetProfile()}
        >
          + 自定义
        </button>
      </div>
    </div>
  );
}

function matchProvider(baseURL: string) {
  try {
    const url = new URL(baseURL);
    return SERVICE_PRESETS.find((sp) => {
      const preset = new URL(sp.baseURL);
      if (url.protocol !== preset.protocol) return false;
      const path = url.pathname.replace(/\/+$/, "");
      if (sp.label === "DeepSeek") return url.host === preset.host && ["", "/v1"].includes(path);
      if (sp.label === "Moonshot") return ["api.moonshot.cn", "api.moonshot.ai"].includes(url.host) && path === "/v1";
      return url.host === preset.host && path === preset.pathname.replace(/\/+$/, "");
    });
  } catch {
    return undefined;
  }
}

function endpointPreview(baseURL: string): string {
  if (!baseURL) return "";
  try {
    return buildChatCompletionsUrl(baseURL);
  } catch (error) {
    return error instanceof Error ? error.message : "地址无效";
  }
}

function GenerationFields({
  profile,
  onChange,
}: {
  profile: ApiProfile;
  onChange: (settings: GenerationSettings) => void;
}) {
  const settings =
    profile.modelConfigs && Object.hasOwn(profile.modelConfigs, profile.model)
      ? profile.modelConfigs[profile.model]
      : defaultGeneration();
  const patch = (value: Partial<GenerationSettings>) => onChange({ ...settings, ...value });
  return (
    <details className="glass-subtle mt-3 p-2.5">
      <summary className="cursor-pointer select-none text-xs font-medium text-slate-600 dark:text-slate-300">
        模型参数
      </summary>
      <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
        <div>
          <label className="label">温度</label>
          <select
            className="input"
            value={settings.temperature == null ? "default" : "custom"}
            onChange={(e) => patch({ temperature: e.target.value === "default" ? null : 0 })}
          >
            <option value="default">默认</option>
            <option value="custom">自定义</option>
          </select>
          {settings.temperature != null && (
            <div className="mt-2">
              <Num
                label="temperature"
                value={settings.temperature}
                min={0}
                max={2}
                step={0.1}
                onChange={(temperature) => patch({ temperature })}
              />
            </div>
          )}
        </div>
        <div>
          <label className="label">思考强度</label>
          <select
            className="input"
            value={settings.reasoningEffort}
            onChange={(e) => patch({ reasoningEffort: e.target.value as GenerationSettings["reasoningEffort"] })}
          >
            <option value="auto">默认</option>
            {["none", "minimal", "low", "medium", "high", "xhigh", "max"].map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">输出预算</label>
          <select
            className="input"
            value={settings.outputBudget.mode}
            onChange={(e) =>
              patch({
                outputBudget: {
                  ...settings.outputBudget,
                  mode: e.target.value as GenerationSettings["outputBudget"]["mode"],
                },
              })
            }
          >
            <option value="auto">自动</option>
            <option value="manual">手动上限</option>
            <option value="provider-default">服务默认</option>
          </select>
        </div>
        {settings.outputBudget.mode !== "provider-default" && (
          <Num
            label="上限 (tokens)"
            value={settings.outputBudget.limit}
            min={64}
            max={64000}
            onChange={(limit) => patch({ outputBudget: { ...settings.outputBudget, limit } })}
          />
        )}
      </div>
    </details>
  );
}

function ParamsTab({
  params,
  setParams,
}: {
  params: TranslateParams;
  setParams: (p: Partial<TranslateParams>) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Num label="单批条数" value={params.batchSize} min={1} max={100} onChange={(v) => setParams({ batchSize: v })} />
        <Num label="并发数" value={params.concurrency} min={1} max={20} onChange={(v) => setParams({ concurrency: v })} />
        <Num
          label="单批字符上限 (0=不限)"
          value={params.maxCharsPerBatch}
          min={0}
          max={20000}
          step={100}
          onChange={(v) => setParams({ maxCharsPerBatch: v })}
        />
        <Num label="最大重试次数" value={params.maxRetries} min={0} max={6} onChange={(v) => setParams({ maxRetries: v })} />
        <Num label="前文参考行数" value={params.contextLines} min={0} max={30} onChange={(v) => setParams({ contextLines: v })} />
        <Num
          label="后文参考行数"
          value={params.trailingContextLines}
          min={0}
          max={30}
          onChange={(v) => setParams({ trailingContextLines: v })}
        />
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1 text-sm">
        <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700 dark:text-slate-200">
          <input
            data-1p-ignore="true"
            data-lpignore="true"
            type="checkbox"
            checked={params.autoDetectSource}
            onChange={(e) => setParams({ autoDetectSource: e.target.checked })}
          />
          <span>自动判定源语言</span>
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700 dark:text-slate-200">
          <input
            data-1p-ignore="true"
            data-lpignore="true"
            type="checkbox"
            checked={params.useGlossary}
            onChange={(e) => setParams({ useGlossary: e.target.checked })}
          />
          <span>使用术语表</span>
        </label>
      </div>

      <div className="space-y-3">
        <div>
          <label className="label">目标地区 / 用词习惯（可选）</label>
          <input
            data-1p-ignore="true"
            data-lpignore="true"
            className="input"
            value={params.targetLocale}
            placeholder="如：中国大陆通用"
            onChange={(e) => setParams({ targetLocale: e.target.value })}
          />
        </div>
        <div>
          <label className="label">附加风格指令（可选）</label>
          <textarea
            data-1p-ignore="true"
            className="input min-h-[60px]"
            placeholder="如：口语化、保留专名原文…"
            value={params.customStyle}
            onChange={(e) => setParams({ customStyle: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
}

function PromptTab({
  params,
  setParams,
}: {
  params: TranslateParams;
  setParams: (p: Partial<TranslateParams>) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>
          可用变量：<code>{"{{to}}"}</code> 目标语言、<code>{"{{from}}"}</code> 源语言
        </span>
        <button
          type="button"
          className="text-teal-700 hover:underline dark:text-teal-300"
          onClick={() => setParams({ systemPrompt: DEFAULT_STYLE_PROMPT })}
        >
          恢复默认
        </button>
      </div>
      <textarea
        data-1p-ignore="true"
        className="input min-h-[240px] font-mono text-xs leading-relaxed"
        value={params.systemPrompt}
        onChange={(e) => setParams({ systemPrompt: e.target.value })}
      />
    </div>
  );
}

function BilingualTab({
  bilingual,
  setBilingual,
  style,
  setStyle,
  assStyle,
  setAssStyle,
  params,
}: {
  bilingual: BilingualParams;
  setBilingual: (p: Partial<BilingualParams>) => void;
  style: StyleConfig;
  setStyle: (p: Partial<StyleConfig>) => void;
  assStyle: AssStyleConfig;
  setAssStyle: (p: Partial<AssStyleConfig>) => void;
  params: TranslateParams;
}) {
  const ORIG_FALLBACK = "#D4A52A";

  const applyScheme = (name: string) => {
    if (name === "自定义") {
      setStyle({
        scheme: "自定义",
        enableSrtColor: true,
        original: { primaryColor: style.original.primaryColor ?? ORIG_FALLBACK },
        translation: { primaryColor: style.translation.primaryColor ?? TRANSLATION_WHITE },
      });
      return;
    }
    const sc = COLOR_SCHEMES.find((s) => s.name === name);
    if (!sc) return;
    setStyle({
      scheme: sc.name,
      enableSrtColor: sc.enableSrtColor,
      original: { ...sc.original },
      translation: { ...sc.translation },
    });
  };

  const swapColors = () => {
    const orig = style.original.primaryColor ?? ORIG_FALLBACK;
    const trans = style.translation.primaryColor ?? TRANSLATION_WHITE;
    setStyle({
      enableSrtColor: true,
      original: { ...style.original, primaryColor: trans },
      translation: { ...style.translation, primaryColor: orig },
      scheme: "自定义",
    });
  };

  const noColorSchemeName = COLOR_SCHEMES.find((s) => !s.enableSrtColor)?.name ?? COLOR_SCHEMES[0].name;
  const activeSchemeValue = !style.enableSrtColor
    ? noColorSchemeName
    : COLOR_SCHEMES.some((s) => s.name === style.scheme)
      ? style.scheme
      : "自定义";

  const previewOrigColor = style.enableSrtColor ? (style.original.primaryColor ?? ORIG_FALLBACK) : "#E2E8F0";
  const previewTransColor = style.enableSrtColor ? (style.translation.primaryColor ?? TRANSLATION_WHITE) : "#FFFFFF";
  const previewLines =
    bilingual.layout === "translated-only"
      ? [{ key: "t", text: "这是一句双语字幕预览效果。", color: previewTransColor, main: true }]
      : bilingual.order === "translation-first"
        ? [
            { key: "t", text: "这是一句双语字幕预览效果。", color: previewTransColor, main: true },
            { key: "o", text: "This is a live bilingual subtitle preview.", color: previewOrigColor, main: false },
          ]
        : [
            { key: "o", text: "This is a live bilingual subtitle preview.", color: previewOrigColor, main: false },
            { key: "t", text: "这是一句双语字幕预览效果。", color: previewTransColor, main: true },
          ];

  return (
    <div className="space-y-4">
      {/* 轻量静态双语配色与顺序预览条（零滤镜开销） */}
      <div className="rounded-xl bg-slate-950 px-4 py-3 text-center">
        {previewLines.map((line) => (
          <div
            key={line.key}
            className={line.main ? "text-sm font-semibold leading-snug" : "text-xs leading-snug opacity-95"}
            style={{ color: line.color }}
          >
            {line.text}
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">双语布局</label>
          <select
            className="input"
            value={bilingual.layout}
            onChange={(e) => setBilingual({ layout: e.target.value as BilingualParams["layout"] })}
          >
            <option value="single-entry">单轨（同条两行，推荐）</option>
            <option value="dual-entry">双轨（同时间轴两条）</option>
            <option value="translated-only">仅译文</option>
          </select>
        </div>

        <div>
          <label className="label">语言顺序</label>
          <select
            className="input"
            value={bilingual.order}
            disabled={bilingual.layout === "translated-only"}
            onChange={(e) => setBilingual({ order: e.target.value as BilingualParams["order"] })}
          >
            <option value="translation-first">译文在上</option>
            <option value="original-first">原文在上</option>
          </select>
        </div>
      </div>

      <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          data-1p-ignore="true"
          data-lpignore="true"
          type="checkbox"
          checked={bilingual.collapseLines}
          onChange={(e) => setBilingual({ collapseLines: e.target.checked })}
        />
        <span>合并同语种内多行为单行</span>
      </label>

      {/* 整合为一个清爽的分色选择器，消除重复勾选框 */}
      <div>
        <label className="label">双语分色（&lt;font color&gt;）</label>
        <select className="input" value={activeSchemeValue} onChange={(e) => applyScheme(e.target.value)}>
          {COLOR_SCHEMES.map((s) => (
            <option key={s.name} value={s.name}>
              {s.name === DEFAULT_STYLE.scheme ? `${s.name}（默认）` : s.name}
            </option>
          ))}
          <option value="自定义">自定义颜色</option>
        </select>

        {style.enableSrtColor && (
          <div className="mt-2.5 grid items-end gap-2.5 sm:grid-cols-[1fr_auto_1fr]">
            <Color
              label="原文颜色"
              value={style.original.primaryColor ?? ORIG_FALLBACK}
              onChange={(c) => setStyle({ original: { ...style.original, primaryColor: c }, scheme: "自定义" })}
            />
            <button
              type="button"
              onClick={swapColors}
              title="调换颜色"
              aria-label="调换原文与译文颜色"
              className="btn-secondary h-9 w-9 p-0"
            >
              ⇄
            </button>
            <Color
              label="译文颜色"
              value={style.translation.primaryColor ?? TRANSLATION_WHITE}
              onChange={(c) =>
                setStyle({ translation: { ...style.translation, primaryColor: c }, scheme: "自定义" })
              }
            />
          </div>
        )}
      </div>

      {/* 进阶命名与 ASS 选项默认折叠，界面清爽克制 */}
      <details className="glass-subtle p-3">
        <summary className="cursor-pointer select-none text-xs font-medium text-slate-600 dark:text-slate-300">
          导出文件名后缀与语言码
        </summary>
        <div className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">双语后缀标识</label>
              <input
                data-1p-ignore="true"
                data-lpignore="true"
                className="input"
                value={bilingual.bilingualLabel}
                placeholder={`自动：${autoDescriptor("bilingual", params.sourceLang, params.targetLang)}`}
                onChange={(e) => setBilingual({ bilingualLabel: e.target.value })}
              />
            </div>
            <div>
              <label className="label">仅译文后缀标识</label>
              <input
                data-1p-ignore="true"
                data-lpignore="true"
                className="input"
                value={bilingual.translatedLabel}
                placeholder={`自动：${autoDescriptor("translated", params.sourceLang, params.targetLang)}`}
                onChange={(e) => setBilingual({ translatedLabel: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">媒体库语言码</label>
            <select
              className="input"
              value={bilingual.langCode}
              onChange={(e) => setBilingual({ langCode: e.target.value })}
            >
              <option value="">自动推断</option>
              {LANGUAGE_CODES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </details>

      <details className="glass-subtle p-3" open={assStyle.forceStyle}>
        <summary className="cursor-pointer select-none text-xs font-medium text-slate-600 dark:text-slate-300">
          ASS 字号与字体覆盖
        </summary>
        <div className="mt-3 space-y-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
            <input
              data-1p-ignore="true"
              data-lpignore="true"
              type="checkbox"
              checked={assStyle.forceStyle}
              onChange={(e) => setAssStyle({ forceStyle: e.target.checked })}
            />
            <span>强制统一 ASS 字号（译文大、原文小）</span>
          </label>

          {assStyle.forceStyle && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                {ASS_SIZE_PRESETS.map((p) => {
                  const active =
                    assStyle.translationPct === p.translationPct && assStyle.originalPct === p.originalPct;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() =>
                        setAssStyle({ translationPct: p.translationPct, originalPct: p.originalPct })
                      }
                      className={`rounded-lg px-2.5 py-1 text-xs ${
                        active
                          ? "bg-teal-600 text-white"
                          : "bg-white/70 text-slate-600 hover:bg-white dark:bg-white/10 dark:text-slate-300"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Num
                  label="译文字号 (%)"
                  value={assStyle.translationPct}
                  min={1}
                  max={20}
                  step={0.1}
                  onChange={(v) => setAssStyle({ translationPct: v })}
                />
                <Num
                  label="原文字号 (%)"
                  value={assStyle.originalPct}
                  min={1}
                  max={20}
                  step={0.1}
                  onChange={(v) => setAssStyle({ originalPct: v })}
                />
              </div>
              <div>
                <label className="label">统一字体（可选）</label>
                <input
                  data-1p-ignore="true"
                  data-lpignore="true"
                  className="input"
                  value={assStyle.fontName}
                  placeholder="留空沿用原字体"
                  onChange={(e) => setAssStyle({ fontName: e.target.value })}
                />
              </div>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}

function Num({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <input
        data-1p-ignore="true"
        data-lpignore="true"
        className="input tabular-nums"
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, step === 1 ? Math.round(n) : n)));
        }}
      />
    </div>
  );
}

function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-center gap-1.5">
        <input
          data-1p-ignore="true"
          data-lpignore="true"
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-slate-300/70 bg-white p-0.5 dark:border-white/15 dark:bg-slate-800"
        />
        <input
          data-1p-ignore="true"
          data-lpignore="true"
          className="input font-mono text-xs uppercase"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  );
}
