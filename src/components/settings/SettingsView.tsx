import React, { useEffect, useMemo, useState } from "react";
import {
  ConnectionTestResult,
  ProviderConfig,
  useSettings,
} from "../../hooks/useSettings";
import { ProviderLogo } from "./ProviderLogo";
import "./SettingsView.css";

type SettingsSection = "engine" | "voice" | "persona" | "robot" | "island";

interface SettingsViewProps {
  sessionId: string;
  initialSection?: SettingsSection;
}

const PERSONA_OPTIONS = [
  {
    id: "auto",
    title: "Auto (Laya Smart)",
    desc: "Adapts tone dynamically per prompt.",
  },
  {
    id: "companion",
    title: "Companion",
    desc: "Warm, concise, voice-first 1–3 sentence replies.",
  },
  {
    id: "instructor",
    title: "Instructor",
    desc: "First-principles explanations with code & recall checks.",
  },
  {
    id: "researcher",
    title: "Researcher",
    desc: "Technical synthesis, benchmarks, and failure modes.",
  },
  {
    id: "coder",
    title: "Coding Assistant",
    desc: "Production code first, terse, edge-case focused.",
  },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  sessionId,
  initialSection = "engine",
}) => {
  const {
    settings,
    isLoading,
    fetchSettings,
    updateGeneral,
    updateProvider,
    testProvider,
    addCustomModel,
    deleteCustomModel,
    selectVoice,
  } = useSettings();

  const [section, setSection] = useState<SettingsSection>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);
  const [expandedProvider, setExpandedProvider] = useState<string | null>(null);
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});
  const [urlDrafts, setUrlDrafts] = useState<Record<string, string>>({});
  const [testResults, setTestResults] = useState<Record<string, ConnectionTestResult>>({});
  const [testingPid, setTestingPid] = useState<string | null>(null);

  const [newModelId, setNewModelId] = useState("");
  const [newModelName, setNewModelName] = useState("");
  const [newModelTools, setNewModelTools] = useState(true);

  const [personaNoteDraft, setPersonaNoteDraft] = useState("");
  const [robotDeviceDraft, setRobotDeviceDraft] = useState("rufus-001");
  const [robotStatus, setRobotStatus] = useState<{
    mqttConnected: boolean;
    online: boolean;
    lanHost: string;
    lastSeen: string | null;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      setPersonaNoteDraft(settings.personaCustomNote || "");
      setRobotDeviceDraft(settings.robotDeviceId || "rufus-001");
      const nextUrls: Record<string, string> = {};
      for (const p of settings.providers) {
        nextUrls[p.id] = p.baseUrl;
      }
      setUrlDrafts((prev) => ({ ...nextUrls, ...prev }));
    }
  }, [settings]);

  useEffect(() => {
    if (section !== "robot") return;
    let active = true;
    const loadRobot = async () => {
      try {
        const res = await fetch("http://127.0.0.1:8000/robot/status");
        if (res.ok && active) {
          setRobotStatus(await res.json());
        }
      } catch {
        // ignore
      }
    };
    loadRobot();
    return () => {
      active = false;
    };
  }, [section, settings?.robotDeviceId]);

  const showFlash = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 2600);
  };

  const modelsForDefaultProvider = useMemo(() => {
    if (!settings) return [];
    return settings.models.filter((m) => m.providerId === settings.defaultProvider);
  }, [settings]);

  const handleDefaultProviderChange = async (providerId: string) => {
    if (!settings) return;
    const candidates = settings.models.filter((m) => m.providerId === providerId);
    const nextModel = candidates[0]?.modelId || settings.defaultModel;
    await updateGeneral({ default_provider: providerId, default_model: nextModel });
    showFlash(`Default engine set to ${providerId}`);
  };

  const handleSaveProvider = async (p: ProviderConfig) => {
    const apiKey = (keyDrafts[p.id] || "").trim();
    const baseUrl = (urlDrafts[p.id] ?? p.baseUrl).trim();
    await updateProvider(p.id, {
      base_url: baseUrl,
      api_key: apiKey || undefined,
    });
    setKeyDrafts((prev) => ({ ...prev, [p.id]: "" }));
    showFlash(`${p.label} updated`);
  };

  const handleClearKey = async (p: ProviderConfig) => {
    await updateProvider(p.id, { clear_key: true });
    setKeyDrafts((prev) => ({ ...prev, [p.id]: "" }));
    showFlash(`${p.label} key removed`);
  };

  const handleTestProvider = async (providerId: string) => {
    setTestingPid(providerId);
    try {
      const res = await testProvider(providerId);
      setTestResults((prev) => ({ ...prev, [providerId]: res }));
    } finally {
      setTestingPid(null);
    }
  };

  const handleAddModel = async (e: React.FormEvent, providerId: string) => {
    e.preventDefault();
    if (!newModelId.trim()) return;
    await addCustomModel({
      provider_id: providerId,
      model_id: newModelId.trim(),
      display_name: newModelName.trim() || newModelId.trim(),
      supports_tools: newModelTools,
    });
    setNewModelId("");
    setNewModelName("");
    setNewModelTools(true);
    showFlash("Custom model added");
  };

  return (
    <div className="settings-canvas">
      <div className="settings-inner">
        <header className="settings-header">
          <div className="settings-header-top">
            <h1 className="settings-heading">Settings</h1>
            {statusNotice && <span className="settings-flash-pill">{statusNotice}</span>}
          </div>

          <div className="settings-segmented-bar" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={section === "engine"}
              className={`seg-pill ${section === "engine" ? "active" : ""}`}
              onClick={() => setSection("engine")}
            >
              AI Engine
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === "voice"}
              className={`seg-pill ${section === "voice" ? "active" : ""}`}
              onClick={() => setSection("voice")}
            >
              Voice & Audio
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === "persona"}
              className={`seg-pill ${section === "persona" ? "active" : ""}`}
              onClick={() => setSection("persona")}
            >
              Persona
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === "robot"}
              className={`seg-pill ${section === "robot" ? "active" : ""}`}
              onClick={() => setSection("robot")}
            >
              Robot
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === "island"}
              className={`seg-pill ${section === "island" ? "active" : ""}`}
              onClick={() => setSection("island")}
            >
              Island
            </button>
          </div>
        </header>

        {!settings && isLoading && <div className="settings-loading">Loading preferences…</div>}

        {settings && section === "engine" && (
          <div className="settings-stack">
            <section className="settings-group">
              <div className="settings-group-label">DEFAULT INFERENCE</div>
              <div className="settings-card">
                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Provider</span>
                    <span className="settings-row-sub">Global default unless overridden per chat</span>
                  </div>
                  <div className="settings-select-with-icon">
                    <ProviderLogo providerId={settings.defaultProvider} size={17} />
                    <select
                      className="settings-select"
                      value={settings.defaultProvider}
                      onChange={(e) => handleDefaultProviderChange(e.target.value)}
                    >
                      {settings.providers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Default Model</span>
                    <span className="settings-row-sub">
                      Used on startup and new sessions ({modelsForDefaultProvider.length} available)
                    </span>
                  </div>
                  <select
                    className="settings-select"
                    value={settings.defaultModel}
                    onChange={(e) => updateGeneral({ default_model: e.target.value })}
                  >
                    {modelsForDefaultProvider.map((m) => (
                      <option key={m.id} value={m.modelId}>
                        {m.displayName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Auto-Fallback to Ollama</span>
                    <span className="settings-row-sub">Route locally if a cloud request fails</span>
                  </div>
                  <button
                    type="button"
                    className={`settings-switch ${settings.autoFallbackOllama ? "on" : ""}`}
                    onClick={() =>
                      updateGeneral({ auto_fallback_ollama: !settings.autoFallbackOllama })
                    }
                    aria-pressed={settings.autoFallbackOllama}
                  >
                    <span className="settings-switch-knob" />
                  </button>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Request Timeout</span>
                    <span className="settings-row-sub">Infinite prevents slow local model aborts</span>
                  </div>
                  <select
                    className="settings-select"
                    value={String(settings.requestTimeoutSeconds)}
                    onChange={(e) =>
                      updateGeneral({ request_timeout_seconds: Number(e.target.value) })
                    }
                  >
                    <option value="0">Infinite (No Timeout)</option>
                    <option value="60">60 seconds</option>
                    <option value="180">180 seconds</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="settings-group">
              <div className="settings-group-header-row">
                <span className="settings-group-label">PROVIDERS, DPAPI KEYS & MODELS</span>
                <button
                  type="button"
                  className="settings-link-btn"
                  onClick={() => fetchSettings(true)}
                >
                  Refresh Ollama
                </button>
              </div>
              <div className="settings-card">
                {settings.providers.map((p) => {
                  const isOpen = expandedProvider === p.id;
                  const providerModels = settings.models.filter((m) => m.providerId === p.id);
                  const testRes = testResults[p.id];
                  const isReady = p.id === "ollama" ? Boolean(p.online) : p.hasKey;

                  return (
                    <div key={p.id} className="provider-accordion">
                      <button
                        type="button"
                        className="settings-row provider-row-btn"
                        onClick={() => setExpandedProvider(isOpen ? null : p.id)}
                      >
                        <div className="provider-row-left">
                          <div className="provider-logo-tile">
                            <ProviderLogo providerId={p.id} size={18} />
                          </div>
                          <div className="settings-row-info">
                            <span className="settings-row-title">{p.label}</span>
                            <span className="settings-row-sub">
                              {p.id === "ollama"
                                ? p.online
                                  ? `${providerModels.length} local models ready`
                                  : "Ollama not reachable on 11434"
                                : p.hasKey
                                  ? `Encrypted key (${p.maskedKey}) • ${providerModels.length} models`
                                  : `${providerModels.length} preset models • Key required`}
                            </span>
                          </div>
                        </div>
                        <div className="provider-right-meta">
                          <span className={`provider-status-pill ${isReady ? "ready" : "muted"}`}>
                            {p.id === "ollama"
                              ? p.online
                                ? "Online"
                                : "Offline"
                              : p.hasKey
                                ? "Ready"
                                : "No Key"}
                          </span>
                          <span className={`provider-chevron ${isOpen ? "open" : ""}`}>▾</span>
                        </div>
                      </button>

                      {isOpen && (
                        <div className="settings-provider-drawer">
                          <div className="settings-drawer-field">
                            <label className="settings-drawer-label">Endpoint URL</label>
                            <input
                              type="text"
                              className="settings-input"
                              value={urlDrafts[p.id] ?? p.baseUrl}
                              onChange={(e) =>
                                setUrlDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              placeholder="https://..."
                            />
                          </div>

                          {p.id !== "ollama" && (
                            <div className="settings-drawer-field">
                              <label className="settings-drawer-label">API Key (Windows DPAPI)</label>
                              <input
                                type="password"
                                className="settings-input"
                                value={keyDrafts[p.id] || ""}
                                onChange={(e) =>
                                  setKeyDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                                }
                                placeholder={
                                  p.hasKey ? `Saved (${p.maskedKey}) — paste to replace` : "Paste API key"
                                }
                              />
                            </div>
                          )}

                          <div className="settings-drawer-actions">
                            <div className="settings-btn-group">
                              <button
                                type="button"
                                className="settings-btn primary"
                                onClick={() => handleSaveProvider(p)}
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                className="settings-btn"
                                onClick={() => handleTestProvider(p.id)}
                                disabled={testingPid === p.id}
                              >
                                {testingPid === p.id ? "Testing…" : "Test Connection"}
                              </button>
                              {p.id !== "ollama" && p.hasKey && (
                                <button
                                  type="button"
                                  className="settings-btn danger"
                                  onClick={() => handleClearKey(p)}
                                >
                                  Clear Key
                                </button>
                              )}
                            </div>
                            {testRes && (
                              <span className={`test-result-pill ${testRes.ok ? "ok" : "fail"}`}>
                                {testRes.message}
                              </span>
                            )}
                          </div>

                          <div className="settings-models-block">
                            <div className="settings-drawer-label">Registered Models</div>
                            <div className="settings-model-chips">
                              {providerModels.map((m) => (
                                <div key={m.id} className="settings-model-chip">
                                  <span>{m.modelId}</span>
                                  {!m.isBuiltin && !m.id.startsWith("ollama-live-") && (
                                    <button
                                      type="button"
                                      className="chip-del-btn"
                                      onClick={() => deleteCustomModel(m.id)}
                                      title="Remove custom model"
                                    >
                                      ✕
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>

                            <form
                              className="add-custom-model-form"
                              onSubmit={(e) => handleAddModel(e, p.id)}
                            >
                              <input
                                type="text"
                                className="settings-input compact"
                                placeholder="Add model ID (e.g. gemini-2.5-flash)"
                                value={newModelId}
                                onChange={(e) => setNewModelId(e.target.value)}
                              />
                              <input
                                type="text"
                                className="settings-input compact short"
                                placeholder="Display label"
                                value={newModelName}
                                onChange={(e) => setNewModelName(e.target.value)}
                              />
                              <label className="tools-check-label">
                                <input
                                  type="checkbox"
                                  checked={newModelTools}
                                  onChange={(e) => setNewModelTools(e.target.checked)}
                                />
                                Tools
                              </label>
                              <button type="submit" className="settings-btn">
                                + Add
                              </button>
                            </form>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {settings && section === "voice" && (
          <div className="settings-stack">
            <section className="settings-group">
              <div className="settings-group-label">SPEECH ENGINES (LOCAL PRIVACY CORE)</div>
              <div className="settings-card">
                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Piper TTS Voice</span>
                    <span className="settings-row-sub">
                      Persisted across restarts for voice replies
                    </span>
                  </div>
                  <select
                    className="settings-select"
                    value={settings.defaultVoicePath}
                    onChange={(e) => selectVoice(sessionId, e.target.value)}
                  >
                    {settings.voices.length === 0 ? (
                      <option value={settings.defaultVoicePath}>Default ONNX Voice</option>
                    ) : (
                      settings.voices.map((v) => (
                        <option key={v.voice_path} value={v.voice_path}>
                          {v.display_name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Speech-to-Text Model</span>
                    <span className="settings-row-sub">In-memory WebM capture • Zero audio stored</span>
                  </div>
                  <span className="provider-status-pill ready">
                    faster-whisper ({settings.whisperModelSize})
                  </span>
                </div>
              </div>
            </section>
          </div>
        )}

        {settings && section === "persona" && (
          <div className="settings-stack">
            <section className="settings-group">
              <div className="settings-group-label">RESPONSE BEHAVIOR</div>
              <div className="persona-grid">
                {PERSONA_OPTIONS.map((opt) => {
                  const isActive = settings.activePersona === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`persona-card ${isActive ? "active" : ""}`}
                      onClick={() => updateGeneral({ active_persona: opt.id })}
                    >
                      <div className="persona-card-top">
                        <span className="persona-card-title">{opt.title}</span>
                        {isActive && <span className="persona-active-dot" />}
                      </div>
                      <span className="persona-card-desc">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="settings-group">
              <div className="settings-group-label">CUSTOM SYSTEM NOTE</div>
              <div className="settings-card">
                <div className="persona-note-wrap">
                  <textarea
                    className="settings-textarea"
                    rows={3}
                    placeholder="Optional instruction appended to every system prompt (e.g., Answer in concise bullet points)…"
                    value={personaNoteDraft}
                    onChange={(e) => setPersonaNoteDraft(e.target.value)}
                  />
                  <div className="persona-note-actions">
                    <button
                      type="button"
                      className="settings-btn primary"
                      onClick={async () => {
                        await updateGeneral({ persona_custom_note: personaNoteDraft });
                        showFlash("Behavior note saved");
                      }}
                    >
                      Save Note
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {settings && section === "robot" && (
          <div className="settings-stack">
            <section className="settings-group">
              <div className="settings-group-label">PHYSICAL COMPANION (ESP32 MQTT)</div>
              <div className="settings-card">
                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Enable Robot Companion</span>
                    <span className="settings-row-sub">
                      Forward privacy-safe notification alerts &amp; actions to ESP32 via MQTT
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`settings-switch ${settings.robotEnabled ? "on" : ""}`}
                    onClick={() => updateGeneral({ robot_enabled: !settings.robotEnabled })}
                    aria-pressed={settings.robotEnabled}
                  >
                    <span className="settings-switch-knob" />
                  </button>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Speak Replies on Robot Speaker</span>
                    <span className="settings-row-sub">
                      Stream Piper TTS audio to ESP32 DAC GPIO 26 when enabled
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`settings-switch ${settings.robotTtsEnabled ? "on" : ""}`}
                    onClick={() => updateGeneral({ robot_tts_enabled: !settings.robotTtsEnabled })}
                    aria-pressed={settings.robotTtsEnabled}
                  >
                    <span className="settings-switch-knob" />
                  </button>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">TTS Output Gate (Prevent Double Speech)</span>
                    <span className="settings-row-sub">
                      Route voice replies exclusively to the Robot when online, or fall back to Laptop
                    </span>
                  </div>
                  <select
                    className="settings-select"
                    value={settings.ttsOutputTarget || "auto"}
                    onChange={(e) =>
                      updateGeneral({ tts_output_target: e.target.value })
                    }
                  >
                    <option value="auto">Auto (Robot if Online)</option>
                    <option value="robot_only">Robot Only</option>
                    <option value="laptop_only">Laptop Only</option>
                  </select>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">ESP32 Device ID</span>
                    <span className="settings-row-sub">Matches RUFUS_DEVICE_ID in config.h</span>
                  </div>
                  <div className="settings-btn-group">
                    <input
                      type="text"
                      className="settings-input compact"
                      style={{ width: 130 }}
                      value={robotDeviceDraft}
                      onChange={(e) => setRobotDeviceDraft(e.target.value)}
                    />
                    <button
                      type="button"
                      className="settings-btn primary"
                      onClick={async () => {
                        await updateGeneral({ robot_device_id: robotDeviceDraft });
                        showFlash("Device ID saved");
                      }}
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="settings-group">
              <div className="settings-group-label">CONNECTION TELEMETRY</div>
              <div className="settings-card">
                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Mosquitto Broker (1883)</span>
                    <span className="settings-row-sub">
                      {robotStatus?.lanHost ? `Flash RUFUS_PC_HOST with ${robotStatus.lanHost.replace("http://", "").replace(":8000", "")}` : "Checking LAN IP…"}
                    </span>
                  </div>
                  <span className={`provider-status-pill ${robotStatus?.mqttConnected ? "ready" : "muted"}`}>
                    {robotStatus?.mqttConnected ? "Connected" : "Offline"}
                  </span>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">ESP32 Hardware Heartbeat</span>
                    <span className="settings-row-sub">
                      {robotStatus?.lastSeen ? `Last seen ${new Date(robotStatus.lastSeen).toLocaleTimeString()}` : "Awaiting ESP32 boot"}
                    </span>
                  </div>
                  <span className={`provider-status-pill ${robotStatus?.online ? "ready" : "muted"}`}>
                    {robotStatus?.online ? "Online" : "Standby"}
                  </span>
                </div>
              </div>
            </section>
          </div>
        )}

        {settings && section === "island" && (
          <div className="settings-stack">
            <section className="settings-group">
              <div className="settings-group-label">FLOATING ISLAND CAPSULE</div>
              <div className="settings-card">
                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Mute Island TTS Speech</span>
                    <span className="settings-row-sub">
                      Silence spoken laptop replies in Island Mode (synced with the pill mute toggle)
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`settings-switch ${settings.islandTtsMuted ? "on" : ""}`}
                    onClick={() => updateGeneral({ island_tts_muted: !settings.islandTtsMuted })}
                    aria-pressed={settings.islandTtsMuted}
                  >
                    <span className="settings-switch-knob" />
                  </button>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Show Alerts, Timers &amp; Reminders</span>
                    <span className="settings-row-sub">
                      Display compact app notifications and due reminders inside the floating pill
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`settings-switch ${settings.islandNotificationsEnabled ? "on" : ""}`}
                    onClick={() =>
                      updateGeneral({
                        island_notifications_enabled: !settings.islandNotificationsEnabled,
                      })
                    }
                    aria-pressed={settings.islandNotificationsEnabled}
                  >
                    <span className="settings-switch-knob" />
                  </button>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Show Music Player Bar</span>
                    <span className="settings-row-sub">
                      Detect active Windows media (Spotify, YouTube, Browser) with waveform &amp; playback controls
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`settings-switch ${settings.islandMusicEnabled ? "on" : ""}`}
                    onClick={() =>
                      updateGeneral({
                        island_music_enabled: !settings.islandMusicEnabled,
                      })
                    }
                    aria-pressed={settings.islandMusicEnabled}
                  >
                    <span className="settings-switch-knob" />
                  </button>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <span className="settings-row-title">Auto-Collapse Delay</span>
                    <span className="settings-row-sub">
                      How long compact replies stay open before snapping back to eyes
                    </span>
                  </div>
                  <select
                    className="settings-select"
                    value={String(settings.islandAutoCollapseSeconds ?? 6)}
                    onChange={(e) =>
                      updateGeneral({ island_auto_collapse_seconds: Number(e.target.value) })
                    }
                  >
                    <option value="4">4 seconds</option>
                    <option value="6">6 seconds</option>
                    <option value="10">10 seconds</option>
                    <option value="0">Manual close only</option>
                  </select>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
