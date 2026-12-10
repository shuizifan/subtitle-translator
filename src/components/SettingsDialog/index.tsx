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
import { SERVICE_PRESETS, type ServicePreset } from "@/core/translator/providerPresets";
import { DEFAULT_STYLE_PROMPT } from "@/core/translator/prompt";
import { LANGUAGE_CODES, autoDescriptor, buildExportSuffix } from "@/core/naming";
import {
  ASS_SIZE_PRESETS,
  COLOR_SCHEMES,
  TRANSLATION_WHITE,
  type AssStyleConfig,
  type StyleConfig,
} from "@/core/styling";
import { Tooltip } from "@/components/ui/Tooltip";
import { StagePreview } from "@/components/ui/StagePreview";

export type SettingsTab = "service" | "params" | "prompt" | "bilingual";

const TABS: { key: SettingsTab; label: string }[] = [
  { key: "service", label: "翻译服务" },
  { key: "params", label: "翻译参数" },
  { key: "prompt", label: "系统提示词" },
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

  // 渐进增强：为尚未支持 <dialog closedby="any"> 的浏览器提供精确坐标外部点击关闭（避免拖拽选字误关）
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
      className="glass-dialog m-auto max-h-[90dvh] w-[min(95vw,48rem)] overflow-hidden rounded-[28px]"
    >
      {draft && (
        <div className="flex max-h-[90dvh] flex-col">
          {/* 顶部栏 */}
          <div className="flex shrink-0 items-center justify-between border-b border-slate-200/70 px-5 py-4 dark:border-white/10">
            <div>
              <h1 id="settings-title" className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                设置中心
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                配置 AI 服务密钥、批次并发策略、提示词与双语字幕视觉样式
              </p>
            </div>
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-500/10 hover:text-slate-800 dark:hover:text-white"
              onClick={onClose}
              aria-label="关闭设置中心"
            >
              ✕
            </button>
          </div>

          {/* 单行可滚动液态标签页导航（不换行，具备明确下划线形状指示） */}
          <div
            ref={tablistRef}
            role="tablist"
            aria-label="设置分类"
            onKeyDown={onTabKeyDown}
            className="flex shrink-0 flex-nowrap gap-1 overflow-x-auto border-b border-slate-200/70 bg-white/35 px-4 pt-2 [scrollbar-width:none] dark:border-white/10 dark:bg-slate-900/35"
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
                  className={`shrink-0 whitespace-nowrap rounded-t-xl px-3.5 py-2.5 text-sm font-medium transition ${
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

          {/* 面板内容 */}
          <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-4 sm:p-6">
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

          {/* 底部保存栏 */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200/70 bg-white/40 px-5 py-3.5 dark:border-white/10 dark:bg-slate-900/40">
            <span className="mr-auto text-xs text-slate-500 dark:text-slate-400">
              点击保存后应用更改并持久化至本浏览器
            </span>
            <button type="button" className="btn-secondary" onClick={onClose}>
              取消
            </button>
            <button type="button" className="btn-primary px-5" onClick={save}>
              保存设置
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

  const addPresetProfile = (preset?: ServicePreset) => {
    const defaultGen = preset?.models.find((m) => m.id === preset.model)?.generation;
    const np = newProfile(
      preset
        ? {
            name: preset.name,
            baseURL: preset.baseURL,
            model: preset.model,
            modelConfigs: defaultGen ? { [preset.model]: { ...defaultGeneration(), ...defaultGen } } : {},
          }
        : { name: `自定义服务 ${draft.apiProfiles.length + 1}` },
    );
    patch({
      apiProfiles: [...draft.apiProfiles, np],
      activeProfileId: np.id,
    });
  };

  const removeProfile = (id: string) => {
    if (!window.confirm("确定删除这个翻译服务配置吗？")) return;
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
    <div className="space-y-4">
      {/* 一键预设快捷添加栏 */}
      <div className="glass-subtle p-3.5">
        <div className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
          一键添加主流 OpenAI 兼容服务预设
        </div>
        <div className="flex flex-wrap gap-2">
          {SERVICE_PRESETS.map((sp) => (
            <button
              key={sp.label}
              type="button"
              onClick={() => addPresetProfile(sp)}
              className="btn-secondary min-h-8 rounded-xl px-3 py-1 text-xs"
            >
              + {sp.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => addPresetProfile()}
            className="btn-secondary min-h-8 rounded-xl px-3 py-1 text-xs"
          >
            + 自定义端点
          </button>
        </div>
      </div>

      {draft.apiProfiles.length === 0 && (
        <div className="glass-subtle rounded-2xl p-6 text-center text-sm text-slate-500 dark:text-slate-400">
          尚未添加翻译服务。点击上方任意服务商按钮即可一键填入官方端点与推荐高速模型，随后粘贴 API Key 即可使用。
        </div>
      )}

      {draft.apiProfiles.map((p) => {
        const provider = matchProvider(p.baseURL);
        const isCustom = customModels[p.id] || !provider?.models.some((m) => m.id === p.model);
        const isActive = draft.activeProfileId === p.id;
        const showKey = !!visibleKeys[p.id];

        return (
          <div
            key={p.id}
            className={`rounded-2xl border p-4 transition sm:p-5 ${
              isActive
                ? "border-teal-500/50 bg-teal-500/[0.04] ring-1 ring-teal-500/20 dark:border-teal-400/45 dark:bg-teal-400/[0.05]"
                : "border-slate-200/80 bg-white/55 dark:border-white/10 dark:bg-white/[0.03]"
            }`}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <input
                  data-1p-ignore="true"
                  data-lpignore="true"
                  type="radio"
                  checked={isActive}
                  onChange={() => patch({ activeProfileId: p.id })}
                />
                <span>{isActive ? "当前启用服务" : "设为当前服务"}</span>
                {isActive && (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    Active
                  </span>
                )}
              </label>
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-xs text-red-600 hover:bg-red-500/10 dark:text-red-400"
                onClick={() => removeProfile(p.id)}
              >
                删除服务
              </button>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor={`provider-${p.id}`} className="label">
                  服务商模板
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
                  <option value="custom">自定义服务</option>
                  {SERVICE_PRESETS.map((sp) => (
                    <option key={sp.label} value={sp.label}>
                      {sp.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor={`name-${p.id}`} className="label">
                  显示名称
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
                  翻译模型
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
                  <option value="custom">自定义模型 ID…</option>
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
                    placeholder="输入完整模型 ID，例如 deepseek-flash"
                    value={p.model}
                    onChange={(e) => updateProfile(p.id, { model: e.target.value })}
                  />
                )}
                {provider?.note && <p className="mt-1.5 text-xs text-slate-500">{provider.note}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="label">
                  Base URL
                  <span className="ml-2 font-mono text-[11px] font-normal text-slate-400">
                    {endpointPreview(p.baseURL)}
                  </span>
                </label>
                <input
                  data-1p-ignore="true"
                  data-lpignore="true"
                  className="input font-mono text-xs sm:text-sm"
                  placeholder="https://api.deepseek.com/v1"
                  value={p.baseURL}
                  onChange={(e) => updateProfile(p.id, { baseURL: e.target.value })}
                />
              </div>

              <div className="sm:col-span-2">
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                    API Key
                  </label>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                      onClick={() => setVisibleKeys((v) => ({ ...v, [p.id]: !v[p.id] }))}
                    >
                      {showKey ? "隐藏密钥" : "显示密钥"}
                    </button>
                    <button
                      type="button"
                      className="text-slate-500 hover:text-red-600 disabled:opacity-40"
                      disabled={!p.apiKey}
                      onClick={() => {
                        if (window.confirm("清除这个服务的 API Key？")) updateProfile(p.id, { apiKey: "" });
                      }}
                    >
                      清除密钥
                    </button>
                  </div>
                </div>
                <input
                  data-1p-ignore="true"
                  data-lpignore="true"
                  className="input font-mono text-xs sm:text-sm"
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

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                className="btn-secondary min-h-9 text-xs"
                onClick={() => void test(p, "connectivity")}
                disabled={!p.baseURL || !p.apiKey || !p.model || results[p.id] === "loading"}
              >
                {results[p.id] === "loading" ? "测试中…" : "测试连通性"}
              </button>
              <button
                type="button"
                className="btn-secondary min-h-9 text-xs"
                onClick={() => void test(p, "protocol")}
                disabled={!p.baseURL || !p.apiKey || !p.model || results[p.id] === "loading"}
              >
                测试字幕协议
              </button>
              <button
                type="button"
                className="btn-secondary min-h-9 text-xs"
                onClick={() => void copyShareLink(p)}
                disabled={!p.baseURL}
              >
                {copied === p.id ? "✓ 已复制分享链接" : "复制配置分享链接"}
              </button>
              {results[p.id] && results[p.id] !== "loading" && (
                <span
                  className={`text-xs font-medium ${
                    (results[p.id] as { ok: boolean }).ok
                      ? "text-emerald-700 dark:text-emerald-300"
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

      <p className="text-xs text-slate-500 dark:text-slate-400">
        安全说明：API Key 保存在当前浏览器 localStorage；「复制配置分享链接」使用 URL 片段（#）承载密钥，不会随页面 GET 请求发往服务端，但请仅分享给受信任对象。
      </p>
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
    return `→ ${buildChatCompletionsUrl(baseURL)}`;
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
    <details className="glass-subtle mt-4 p-3">
      <summary className="cursor-pointer select-none text-xs font-semibold text-slate-700 dark:text-slate-200">
        模型高级生成参数（按模型独立记忆：温度 / 思考强度 / 输出预算）
      </summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">采样温度（Temperature）</label>
          <select
            className="input"
            value={settings.temperature == null ? "default" : "custom"}
            onChange={(e) => patch({ temperature: e.target.value === "default" ? null : 0 })}
          >
            <option value="default">不发送（使用服务默认）</option>
            <option value="custom">手动指定数值</option>
          </select>
          {settings.temperature != null && (
            <div className="mt-2">
              <Num
                label="temperature 数值"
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
          <label className="label">思考强度（Reasoning Effort）</label>
          <select
            className="input"
            value={settings.reasoningEffort}
            onChange={(e) => patch({ reasoningEffort: e.target.value as GenerationSettings["reasoningEffort"] })}
          >
            <option value="auto">默认（不覆盖）</option>
            {["none", "minimal", "low", "medium", "high", "xhigh", "max"].map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">输出 Token 预算模式</label>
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
            <option value="auto">自动（智能适配思考与译文长度）</option>
            <option value="manual">手动固定上限</option>
            <option value="provider-default">不发送（由服务端决定）</option>
          </select>
        </div>
        {settings.outputBudget.mode !== "provider-default" && (
          <Num
            label="输出上限（Max Tokens）"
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
    <div className="space-y-5">
      {/* 快捷吞吐档位 */}
      <div className="glass-subtle flex flex-wrap items-center justify-between gap-2 p-3">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">快捷调度预设</span>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            className="btn-secondary min-h-8 rounded-lg px-2.5 py-1 text-xs"
            onClick={() =>
              setParams({
                batchSize: 20,
                concurrency: 6,
                contextLines: 10,
                trailingContextLines: 5,
                maxCharsPerBatch: 1600,
              })
            }
          >
            均衡推荐（默认）
          </button>
          <button
            type="button"
            className="btn-secondary min-h-8 rounded-lg px-2.5 py-1 text-xs"
            onClick={() =>
              setParams({
                batchSize: 28,
                concurrency: 10,
                contextLines: 6,
                trailingContextLines: 3,
                maxCharsPerBatch: 2400,
              })
            }
          >
            高速大吞吐
          </button>
          <button
            type="button"
            className="btn-secondary min-h-8 rounded-lg px-2.5 py-1 text-xs"
            onClick={() =>
              setParams({
                batchSize: 14,
                concurrency: 4,
                contextLines: 16,
                trailingContextLines: 8,
                maxCharsPerBatch: 1200,
              })
            }
          >
            精译长上下文
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Num
          label="单批最大段落数"
          hint="每次请求发给模型的字幕条数（batch size）。越大越省请求，但过大易触发行错位。"
          value={params.batchSize}
          min={1}
          max={100}
          onChange={(v) => setParams({ batchSize: v })}
        />
        <Num
          label="并发请求数"
          hint="同时进行的翻译请求数。遇 429 限流会自动降速冷却并逐步恢复。"
          value={params.concurrency}
          min={1}
          max={20}
          onChange={(v) => setParams({ concurrency: v })}
        />
        <Num
          label="每批原文字符上限"
          hint="按原文字符数动态切批，与「单批最大段落数」取先到者（0=不限），防止长独白撑爆输出上限。"
          value={params.maxCharsPerBatch}
          min={0}
          max={20000}
          step={100}
          onChange={(v) => setParams({ maxCharsPerBatch: v })}
        />
        <Num
          label="异常最大重试次数"
          value={params.maxRetries}
          min={0}
          max={6}
          onChange={(v) => setParams({ maxRetries: v })}
        />
        <Num
          label="前文参考行数"
          hint="额外附带前文若干条作为只读语境参考，提升对白指代连贯性。"
          value={params.contextLines}
          min={0}
          max={30}
          onChange={(v) => setParams({ contextLines: v })}
        />
        <Num
          label="后文参考行数"
          hint="附带批尾之后的若干条原文，避免跨批次断句缺少后文语境。"
          value={params.trailingContextLines}
          min={0}
          max={30}
          onChange={(v) => setParams({ trailingContextLines: v })}
        />
      </div>

      <div className="glass-subtle space-y-2.5 p-3.5">
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
          <input
            data-1p-ignore="true"
            data-lpignore="true"
            type="checkbox"
            className="mt-1"
            checked={params.autoDetectSource}
            onChange={(e) => setParams({ autoDetectSource: e.target.checked })}
          />
          <span>
            解析后按正文自动识别源语言
            <Tooltip
              content={
                "内封字幕的文件名语言标签常常失真。\n按正文字符特征判定更准确，同时让双语文件名自动生成「AI中英双语」「AI中日双语」。"
              }
            />
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
          <input
            data-1p-ignore="true"
            data-lpignore="true"
            type="checkbox"
            className="mt-1"
            checked={params.useGlossary}
            onChange={(e) => setParams({ useGlossary: e.target.checked })}
          />
          <span>
            翻译时自动注入已确认的术语表
            <Tooltip
              content={
                "术语表在主界面「术语表」面板中抽取、审核与手动维护。\n启用后可跨批次锁定人名与专有名词译法。"
              }
            />
          </span>
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label">目标地区习惯 / 用词偏好（可选）</label>
          <input
            data-1p-ignore="true"
            data-lpignore="true"
            className="input"
            value={params.targetLocale}
            placeholder="留空默认跟随目标语言，例如：中国大陆自然口语 / 台湾繁中惯用语"
            onChange={(e) => setParams({ targetLocale: e.target.value })}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label">题材与自定义风格指令（可选追加）</label>
          <textarea
            data-1p-ignore="true"
            className="input min-h-[72px]"
            placeholder="例如：科幻硬核剧集，对白简练口语化；保留代码与缩写原文；医学术语采用标准译名…"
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
    <div className="space-y-3.5">
      <div className="glass-subtle p-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        <p>
          支持模板变量：<code className="rounded bg-slate-900/10 px-1.5 py-0.5 font-mono dark:bg-white/10">{"{{to}}"}</code>{" "}
          目标语言、<code className="rounded bg-slate-900/10 px-1.5 py-0.5 font-mono dark:bg-white/10">{"{{from}}"}</code>{" "}
          源语言。
        </p>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          引擎会在末尾自动附加结构化 JSON 对齐协议并校验行号完整性；请勿在提示词中要求合并或拆分字幕行。
        </p>
      </div>
      <textarea
        data-1p-ignore="true"
        className="input min-h-[240px] font-mono text-xs leading-relaxed"
        value={params.systemPrompt}
        onChange={(e) => setParams({ systemPrompt: e.target.value })}
      />
      <div className="flex justify-end">
        <button
          type="button"
          className="btn-secondary min-h-9 text-xs"
          onClick={() => setParams({ systemPrompt: DEFAULT_STYLE_PROMPT })}
        >
          恢复默认系统提示词
        </button>
      </div>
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
  const applyScheme = (name: string) => {
    const sc = COLOR_SCHEMES.find((s) => s.name === name);
    if (!sc) return;
    setStyle({
      scheme: sc.name,
      enableSrtColor: sc.enableSrtColor,
      original: { ...sc.original },
      translation: { ...sc.translation },
    });
  };

  const ORIG_FALLBACK = "#D4A52A";

  const toggleSrtColor = (checked: boolean) => {
    if (!checked) {
      setStyle({ enableSrtColor: false, scheme: COLOR_SCHEMES[0].name });
      return;
    }
    const hasColor = !!(style.original.primaryColor || style.translation.primaryColor);
    if (hasColor) {
      setStyle({ enableSrtColor: true });
    } else {
      const def = COLOR_SCHEMES[1];
      setStyle({
        enableSrtColor: true,
        scheme: def.name,
        original: { ...def.original },
        translation: { ...def.translation },
      });
    }
  };

  const swapColors = () => {
    const orig = style.original.primaryColor ?? ORIG_FALLBACK;
    const trans = style.translation.primaryColor ?? TRANSLATION_WHITE;
    setStyle({
      original: { ...style.original, primaryColor: trans },
      translation: { ...style.translation, primaryColor: orig },
      scheme: "自定义",
    });
  };

  const bilingualPreviewName = `Movie.2026${buildExportSuffix({
    type: "bilingual",
    sourceLang: params.sourceLang === "auto" ? "English" : params.sourceLang,
    targetLang: params.targetLang,
    langCode: bilingual.langCode,
    bilingualLabel: bilingual.bilingualLabel,
    translatedLabel: bilingual.translatedLabel,
    ext: "srt",
  })}`;
  const translatedPreviewName = `Movie.2026${buildExportSuffix({
    type: "translated",
    sourceLang: params.sourceLang === "auto" ? "English" : params.sourceLang,
    targetLang: params.targetLang,
    langCode: bilingual.langCode,
    bilingualLabel: bilingual.bilingualLabel,
    translatedLabel: bilingual.translatedLabel,
    ext: "srt",
  })}`;

  return (
    <div className="space-y-5">
      {/* 实时银幕双语预览 */}
      <StagePreview bilingual={bilingual} style={style} assStyle={assStyle} sourceFormat="ass" />

      {/* 布局与语序 */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label flex items-center">
            双语字幕结构
            <Tooltip
              content={
                "单轨（推荐）：译文与原文置于同一条字幕的上下两行，所有播放器渲染一致。\n\n双轨：同一时间轴输出两条独立字幕，部分播放器（Emby/Plex）可能只显示一条。"
              }
            />
          </label>
          <select
            className="input"
            value={bilingual.layout}
            onChange={(e) => setBilingual({ layout: e.target.value as BilingualParams["layout"] })}
          >
            <option value="single-entry">单轨（同条双行 · 推荐）</option>
            <option value="dual-entry">双轨（同轴双条）</option>
            <option value="translated-only">仅保留译文</option>
          </select>
        </div>

        <div>
          <label className="label">上下语言顺序</label>
          <select
            className="input"
            value={bilingual.order}
            disabled={bilingual.layout === "translated-only"}
            onChange={(e) => setBilingual({ order: e.target.value as BilingualParams["order"] })}
          >
            <option value="translation-first">译文在上 · 原文在下</option>
            <option value="original-first">原文在上 · 译文在下</option>
          </select>
        </div>
      </div>

      {bilingual.layout === "dual-entry" && (
        <p className="rounded-xl border border-amber-400/45 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          提示：双轨同时间轴输出两条字幕时，Emby / Plex / Jellyfin 对重叠字幕渲染行为不一，通常更推荐「单轨」。
        </p>
      )}

      <label className="glass-subtle flex cursor-pointer items-start gap-2.5 p-3 text-sm text-slate-700 dark:text-slate-200">
        <input
          data-1p-ignore="true"
          data-lpignore="true"
          type="checkbox"
          className="mt-1"
          checked={bilingual.collapseLines}
          onChange={(e) => setBilingual({ collapseLines: e.target.checked })}
        />
        <span>
          合并单语种内部多行为一行
          <Tooltip
            content={
              "源字幕常被硬折成 2~3 行；双语叠加后会膨胀到 4~6 行遮挡画面。\n开启后每种语言压成单行，双语稳定保持清爽 2 行。"
            }
          />
          <span className="ml-1.5 text-xs text-slate-400">（推荐开启）</span>
        </span>
      </label>

      {/* SRT & 双语配色方案 */}
      <div className="glass-subtle space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            双语色彩区分方案（译文纯白聚焦，原文柔和分色）
          </span>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <input
              data-1p-ignore="true"
              data-lpignore="true"
              type="checkbox"
              checked={style.enableSrtColor}
              onChange={(e) => toggleSrtColor(e.target.checked)}
            />
            <span>启用 &lt;font color&gt; 分色</span>
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          {COLOR_SCHEMES.map((s) => {
            const active = style.scheme === s.name && style.enableSrtColor === s.enableSrtColor;
            return (
              <button
                key={s.name}
                type="button"
                onClick={() => applyScheme(s.name)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-teal-500/50 bg-teal-500/15 text-teal-900 dark:border-teal-400/50 dark:text-teal-200"
                    : "border-slate-300/60 bg-white/60 text-slate-600 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-3 w-3 rounded-full border border-black/15"
                  style={{ backgroundColor: s.original.primaryColor ?? "#FFFFFF" }}
                />
                <span>{s.name}</span>
              </button>
            );
          })}
        </div>

        {style.enableSrtColor && (
          <div className="grid items-end gap-3 pt-1 sm:grid-cols-[1fr_auto_1fr]">
            <Color
              label="原文颜色"
              value={style.original.primaryColor ?? ORIG_FALLBACK}
              onChange={(c) => setStyle({ original: { ...style.original, primaryColor: c }, scheme: "自定义" })}
            />
            <button
              type="button"
              onClick={swapColors}
              title="一键调换原文与译文颜色"
              aria-label="调换原文与译文颜色"
              className="btn-secondary mb-0.5 h-10 w-10 px-0"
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

      {/* 媒体服务器命名规则 */}
      <div className="glass-subtle space-y-3.5 p-4">
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          媒体库导出命名规则（Plex / Emby / Jellyfin）
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <LabelField
            title="「双语」文件标识"
            value={bilingual.bilingualLabel}
            placeholder={`自动：${autoDescriptor("bilingual", params.sourceLang, params.targetLang)}`}
            presets={["AI中英双语", "AI机翻中英双语", "中英双语"]}
            onChange={(v) => setBilingual({ bilingualLabel: v })}
          />
          <LabelField
            title="「仅译文」文件标识"
            value={bilingual.translatedLabel}
            placeholder={`自动：${autoDescriptor("translated", params.sourceLang, params.targetLang)}`}
            presets={["AI中文", "AI机翻中文", "中文"]}
            onChange={(v) => setBilingual({ translatedLabel: v })}
          />
        </div>
        <div>
          <label className="label flex items-center">
            语言码后缀
            <Tooltip content={"媒体服务器依赖文件名尾部的语言码（如 .chs.srt）自动匹配字幕语言。\n留空将根据目标语言自动推断。"} />
          </label>
          <select
            className="input"
            value={bilingual.langCode}
            onChange={(e) => setBilingual({ langCode: e.target.value })}
          >
            <option value="">自动（随目标语言推断）</option>
            {LANGUAGE_CODES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="rounded-xl bg-slate-900/5 px-3 py-2 text-xs text-slate-600 dark:bg-black/25 dark:text-slate-300">
          <div>
            双语示例：<code className="font-mono text-teal-700 dark:text-teal-300">{bilingualPreviewName}</code>
          </div>
          <div className="mt-0.5">
            仅译文示例：<code className="font-mono">{translatedPreviewName}</code>
          </div>
        </div>
      </div>

      {/* ASS 专属字号比例 */}
      <div className="glass-subtle space-y-3 p-4">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <input
            data-1p-ignore="true"
            data-lpignore="true"
            type="checkbox"
            checked={assStyle.forceStyle}
            onChange={(e) => setAssStyle({ forceStyle: e.target.checked })}
          />
          <span>强制统一 ASS 样式（译文大、原文小 · 按画面高度百分比缩放）</span>
          <Tooltip
            content={
              "默认关闭＝无损保留源 ASS 字幕的全部字体、特效与字号。\n开启后统一套用「译文大、原文小」比例，适配手机与大屏电视一致观感。"
            }
          />
        </label>

        {assStyle.forceStyle && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">字号档位：</span>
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
                    className={`rounded-xl px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "bg-teal-600 text-white shadow-sm"
                        : "bg-white/70 text-slate-600 hover:bg-white dark:bg-white/10 dark:text-slate-300"
                    }`}
                  >
                    {p.label}（{p.translationPct}% / {p.originalPct}%）
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <PctField
                label="译文字号"
                value={assStyle.translationPct}
                onChange={(v) => setAssStyle({ translationPct: v })}
              />
              <PctField
                label="原文字号"
                value={assStyle.originalPct}
                onChange={(v) => setAssStyle({ originalPct: v })}
              />
            </div>

            <div>
              <label className="label">统一字体名称（可选）</label>
              <input
                data-1p-ignore="true"
                data-lpignore="true"
                className="input"
                value={assStyle.fontName}
                placeholder="留空＝沿用源 ASS 字体（例如可填 Microsoft YaHei）"
                onChange={(e) => setAssStyle({ fontName: e.target.value })}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PctField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <label className="label">{label}（占视频高度 %）</label>
      <div className="flex items-center gap-2">
        <input
          data-1p-ignore="true"
          data-lpignore="true"
          type="number"
          className="input w-24"
          min={1}
          max={20}
          step={0.1}
          value={value}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            if (!Number.isNaN(v)) onChange(Math.min(20, Math.max(1, v)));
          }}
        />
        <span className="text-xs text-slate-500 dark:text-slate-400">
          ≈ 1080p 画面 {Math.round((value / 100) * 1080)}px
        </span>
      </div>
    </div>
  );
}

function LabelField({
  title,
  value,
  placeholder,
  presets,
  onChange,
}: {
  title: string;
  value: string;
  placeholder: string;
  presets: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="label">{title}</label>
      <input
        data-1p-ignore="true"
        data-lpignore="true"
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <button
          type="button"
          className="rounded-lg bg-slate-900/5 px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-300"
          onClick={() => onChange("")}
        >
          自动推断
        </button>
        {presets.map((p) => (
          <button
            type="button"
            key={p}
            className="rounded-lg bg-slate-900/5 px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-300"
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

function Num({
  label,
  hint,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <label className="label flex items-center">
        <span>{label}</span>
        {hint && <Tooltip content={hint} />}
      </label>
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
      <div className="flex items-center gap-2">
        <input
          data-1p-ignore="true"
          data-lpignore="true"
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-11 shrink-0 cursor-pointer rounded-xl border border-slate-300/70 bg-white/70 p-1 dark:border-white/15 dark:bg-slate-800"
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
