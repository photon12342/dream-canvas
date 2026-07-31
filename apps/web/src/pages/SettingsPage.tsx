import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Save,
  ServerCog,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { api } from "../lib/api";
import type { ProviderConfig, ProviderInput, ProviderKind } from "../types";

type ProviderDraft = ProviderInput & {
  localId: string;
  hasApiKey?: boolean;
  apiKeyPreview?: string;
};

const presets: Array<Omit<ProviderDraft, "localId">> = [
  {
    name: "Agnes AI",
    kind: "agnes",
    baseUrl: "https://apihub.agnes-ai.com/v1",
    imageModel: "agnes-image-2.1-flash",
    videoModel: "agnes-video-v2.0",
    audioModel: "",
    enabled: false,
  },
  {
    name: "OpenAI Compatible",
    kind: "openai-compatible",
    baseUrl: "https://api.openai.com/v1",
    imageModel: "",
    videoModel: "",
    audioModel: "",
    enabled: false,
  },
  {
    name: "火山引擎 / 方舟",
    kind: "volcengine",
    baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    imageModel: "",
    videoModel: "",
    audioModel: "",
    enabled: false,
  },
  {
    name: "可灵 Kling",
    kind: "kling",
    baseUrl: "https://api.klingai.com",
    imageModel: "",
    videoModel: "",
    audioModel: "",
    enabled: false,
  },
  {
    name: "MiniMax",
    kind: "minimax",
    baseUrl: "https://api.minimax.chat/v1",
    imageModel: "",
    videoModel: "",
    audioModel: "",
    enabled: false,
  },
];

const kindLabel: Record<ProviderKind, string> = {
  agnes: "AGNES",
  "openai-compatible": "OPENAI",
  volcengine: "VOLC",
  kling: "KLING",
  minimax: "MINIMAX",
};

function fromProvider(provider: ProviderConfig): ProviderDraft {
  return {
    id: provider.id,
    localId: provider.id,
    name: provider.name,
    kind: provider.kind,
    baseUrl: provider.baseUrl,
    imageModel: provider.imageModel,
    videoModel: provider.videoModel,
    audioModel: provider.audioModel,
    enabled: provider.enabled,
    apiKey: "",
    apiKeyPreview: provider.apiKeyPreview,
    hasApiKey: provider.hasApiKey,
  };
}

export function SettingsPage() {
  const navigate = useNavigate();
  const [drafts, setDrafts] = useState<ProviderDraft[]>([]);
  const [activeId, setActiveId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .listProviders()
      .then((providers) => {
        const savedDrafts = providers.map(fromProvider);
        const missingPresets = presets
          .filter(
            (preset) =>
              !providers.some((provider) => provider.kind === preset.kind),
          )
          .map((preset, index) => ({
            ...preset,
            localId: `preset-${index}`,
          }));
        const nextDrafts = [...savedDrafts, ...missingPresets];
        setDrafts(nextDrafts);
        setActiveId(nextDrafts[0]?.localId ?? "");
      })
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false));
  }, []);

  const active = useMemo(
    () => drafts.find((draft) => draft.localId === activeId),
    [activeId, drafts],
  );

  function updateActive(patch: Partial<ProviderDraft>) {
    setDrafts((current) =>
      current.map((draft) =>
        draft.localId === activeId ? { ...draft, ...patch } : draft,
      ),
    );
  }

  function addProvider() {
    const localId = `new-${crypto.randomUUID()}`;
    const draft: ProviderDraft = {
      ...presets[0],
      localId,
      name: "新的 API 配置",
    };
    setDrafts((current) => [...current, draft]);
    setActiveId(localId);
    setMessage("");
  }

  async function saveActive() {
    if (!active) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const saved = await api.saveProvider({
        id: active.id,
        name: active.name,
        kind: active.kind,
        baseUrl: active.baseUrl,
        imageModel: active.imageModel,
        videoModel: active.videoModel,
        audioModel: active.audioModel,
        enabled: active.enabled,
        apiKey: active.apiKey,
      });
      const replacement = fromProvider(saved);
      setDrafts((current) =>
        current.map((draft) =>
          draft.localId === active.localId ? replacement : draft,
        ),
      );
      setActiveId(replacement.localId);
      setMessage("配置已安全保存");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function deleteActive() {
    if (!active) return;
    if (active.id) {
      const confirmed = window.confirm(`确定删除“${active.name}”吗？`);
      if (!confirmed) return;
      await api.deleteProvider(active.id);
    }
    setDrafts((current) =>
      current.filter((draft) => draft.localId !== active.localId),
    );
    const next = drafts.find((draft) => draft.localId !== active.localId);
    setActiveId(next?.localId ?? "");
  }

  return (
    <div className="settings-shell">
      <aside className="settings-sidebar">
        <BrandMark />
        <button
          className="settings-back"
          type="button"
          onClick={() => navigate("/")}
        >
          <ArrowLeft size={16} />
          返回项目
        </button>

        <div className="settings-sidebar-heading">
          <span>GENERATION ROUTES</span>
          <h1>API 配置</h1>
          <p>集中管理图片、视频和音频生成服务。</p>
        </div>

        <div className="provider-nav">
          {drafts.map((draft) => (
            <button
              type="button"
              key={draft.localId}
              className={draft.localId === activeId ? "is-active" : ""}
              onClick={() => {
                setActiveId(draft.localId);
                setMessage("");
                setError("");
              }}
            >
              <span>{kindLabel[draft.kind]}</span>
              <strong>{draft.name}</strong>
              <i className={draft.enabled ? "is-online" : ""} />
            </button>
          ))}
        </div>

        <button
          className="add-provider-button"
          type="button"
          onClick={addProvider}
        >
          <Plus size={15} />
          新增配置
        </button>

        <div className="settings-security-note">
          <ShieldCheck size={16} />
          <p>API Key 仅发送给本地后端，并使用 AES-256-GCM 加密后保存。</p>
        </div>
      </aside>

      <main className="settings-main">
        {loading ? (
          <div className="settings-loading">正在读取配置…</div>
        ) : active ? (
          <section className="provider-editor">
            <header>
              <div className="provider-monogram">
                {kindLabel[active.kind].slice(0, 2)}
              </div>
              <div>
                <span>PROVIDER CONFIGURATION</span>
                <h2>{active.name}</h2>
              </div>
              <label className="switch-control">
                <input
                  type="checkbox"
                  checked={active.enabled}
                  onChange={(event) =>
                    updateActive({ enabled: event.target.checked })
                  }
                />
                <span />
                {active.enabled ? "已启用" : "未启用"}
              </label>
            </header>

            <div className="settings-form-grid">
              <label>
                <span>配置名称</span>
                <input
                  value={active.name}
                  onChange={(event) =>
                    updateActive({ name: event.target.value })
                  }
                />
              </label>

              <label>
                <span>供应商类型</span>
                <select
                  value={active.kind}
                  onChange={(event) =>
                    updateActive({
                      kind: event.target.value as ProviderKind,
                    })
                  }
                >
                  <option value="agnes">Agnes AI</option>
                  <option value="openai-compatible">OpenAI Compatible</option>
                  <option value="volcengine">火山引擎 / 方舟</option>
                  <option value="kling">可灵 Kling</option>
                  <option value="minimax">MiniMax</option>
                </select>
              </label>

              <label className="form-span-two">
                <span>API Base URL</span>
                <div className="input-with-icon">
                  <ServerCog size={16} />
                  <input
                    type="url"
                    value={active.baseUrl}
                    onChange={(event) =>
                      updateActive({ baseUrl: event.target.value })
                    }
                    placeholder="https://api.example.com/v1"
                  />
                </div>
              </label>

              <label className="form-span-two">
                <span>
                  API Key
                  {active.hasApiKey && (
                    <small>
                      <Check size={11} /> 已配置 {active.apiKeyPreview}
                    </small>
                  )}
                </span>
                <div className="input-with-icon">
                  <KeyRound size={16} />
                  <input
                    type={showKey ? "text" : "password"}
                    value={active.apiKey ?? ""}
                    onChange={(event) =>
                      updateActive({ apiKey: event.target.value })
                    }
                    placeholder={
                      active.hasApiKey ? "留空可保留已有密钥" : "输入 API Key"
                    }
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    aria-label={showKey ? "隐藏 API Key" : "显示 API Key"}
                    onClick={() => setShowKey((current) => !current)}
                  >
                    {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
            </div>

            <div className="model-section">
              <header>
                <span>MODEL ROUTING</span>
                <h3>模型路由</h3>
                <p>不同媒体节点会自动读取对应模型。</p>
              </header>
              <div className="model-fields">
                <label>
                  <span>图片模型</span>
                  <input
                    value={active.imageModel}
                    onChange={(event) =>
                      updateActive({ imageModel: event.target.value })
                    }
                    placeholder="例如 image-model-v1"
                  />
                </label>
                <label>
                  <span>视频模型</span>
                  <input
                    value={active.videoModel}
                    onChange={(event) =>
                      updateActive({ videoModel: event.target.value })
                    }
                    placeholder="例如 video-model-v1"
                  />
                </label>
                <label>
                  <span>音频模型</span>
                  <input
                    value={active.audioModel}
                    onChange={(event) =>
                      updateActive({ audioModel: event.target.value })
                    }
                    placeholder="例如 audio-model-v1"
                  />
                </label>
              </div>
            </div>

            {(message || error) && (
              <div
                className={`settings-message ${error ? "is-error" : ""}`}
                role="status"
              >
                {error || message}
              </div>
            )}

            <footer className="settings-actions">
              <button
                type="button"
                className="delete-provider-button"
                onClick={() => void deleteActive()}
              >
                <Trash2 size={15} />
                删除配置
              </button>
              <button
                type="button"
                className="save-provider-button"
                onClick={() => void saveActive()}
                disabled={saving}
                data-testid="save-provider"
              >
                <Save size={15} />
                {saving ? "保存中…" : "保存配置"}
              </button>
            </footer>
          </section>
        ) : (
          <div className="settings-empty">
            <ServerCog size={32} />
            <h2>还没有 API 配置</h2>
            <p>添加一个供应商后，就可以把模型绑定到画布节点。</p>
            <button type="button" onClick={addProvider}>
              <Plus size={15} />
              新增配置
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
