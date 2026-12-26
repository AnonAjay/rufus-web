import React, { useCallback, useEffect, useState } from "react";
import { useSettings } from "../../hooks/useSettings";
import { RufusOledEyes } from "../robot/RufusOledEyes";
import { StuntMotionSvg } from "./StuntMotionSvg";
import "./StuntsView.css";

const API_BASE = "http://127.0.0.1:8000";
const CUSTOM_PRESETS_KEY = "rufus_custom_stunts_v1";

type StuntsPage = "legs" | "eyes";

interface RobotStatusSnapshot {
  mqttConnected: boolean;
  online: boolean;
  deviceId: string;
  robotEnabled: boolean;
  robotTtsEnabled: boolean;
  activeMood?: string;
  activeStunt?: string;
  lastAck?: {
    commandId?: string;
    stunt?: string;
    status?: string;
    at?: string;
  } | null;
}

interface CustomStuntPreset {
  id: string;
  name: string;
  fl: number;
  fr: number;
  bl: number;
  br: number;
  holdMs: number;
}

const BUILTIN_STUNTS = [
  { id: "stand", key: "1", label: "Stand", desc: "90° neutral stance" },
  { id: "sit", key: "2", label: "Sit", desc: "Lower hind legs" },
  { id: "paw-wave", key: "3", label: "Paw Wave", desc: "Front right wave" },
  { id: "play-bow", key: "4", label: "Play Bow", desc: "Stretch front low" },
  { id: "wag_tail", key: "5", label: "Wag", desc: "Playful body sway" },
  { id: "spin", key: "6", label: "Spin", desc: "Alternating pivot" },
  { id: "freeze", key: "7", label: "Freeze", desc: "Hold steady pose" },
];

const DISPLAY_MOODS = [
  { id: "idle", label: "Idle", desc: "Calm natural blink" },
  { id: "happy", label: "Happy", desc: "Joyful emerald arcs" },
  { id: "listening", label: "Listening", desc: "Wide attentive pulse" },
  { id: "thinking", label: "Thinking", desc: "Violet scanning gaze" },
  { id: "sleepy", label: "Sleepy", desc: "Low half-lidded rest" },
  { id: "confused", label: "Confused", desc: "Asymmetric curiosity" },
  { id: "alert", label: "Alert", desc: "Urgent banner chime" },
];

export const StuntsView: React.FC = () => {
  const { settings, updateGeneral } = useSettings();
  const [page, setPage] = useState<StuntsPage>("legs");
  const [status, setStatus] = useState<RobotStatusSnapshot | null>(null);
  const [activeMove, setActiveMove] = useState<string | null>(null);
  const [activeMood, setActiveMood] = useState<string>("idle");
  const [speakText, setSpeakText] = useState("Woof! Rufus hardware online.");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Slide-over MCP-style drawer for custom leg poses
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [fl, setFl] = useState(90);
  const [fr, setFr] = useState(90);
  const [bl, setBl] = useState(90);
  const [br, setBr] = useState(90);
  const [holdMs, setHoldMs] = useState(400);
  const [presetName, setPresetName] = useState("");
  const [customPresets, setCustomPresets] = useState<CustomStuntPreset[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(customPresets));
    } catch {
      // ignore storage errors
    }
  }, [customPresets]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2400);
  };

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/robot/status`);
      if (res.ok) {
        const data: RobotStatusSnapshot = await res.json();
        setStatus(data);
        if (data.activeMood) setActiveMood(data.activeMood);
      }
    } catch {
      // ignore offline backend during UI dev
    }
  }, []);

  useEffect(() => {
    loadStatus();
    const onFocus = () => loadStatus();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadStatus]);

  const triggerStunt = useCallback(
    async (stuntId: string) => {
      setBusyKey(`stunt:${stuntId}`);
      setActiveMove(stuntId);
      try {
        const res = await fetch(`${API_BASE}/stunts/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stunt_name: stuntId }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showToast(data.detail || "Failed to dispatch stunt");
        } else {
          showToast(`Executed ${stuntId}`);
          loadStatus();
        }
      } finally {
        setBusyKey(null);
      }
    },
    [loadStatus]
  );

  const triggerDetach = useCallback(async () => {
    setBusyKey("detach");
    setActiveMove("detach");
    try {
      const res = await fetch(`${API_BASE}/robot/detach`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.detail || "Detach failed");
      } else {
        showToast("Servos detached");
        loadStatus();
      }
    } finally {
      setBusyKey(null);
    }
  }, [loadStatus]);

  const triggerCustomPose = async (pose: {
    name: string;
    fl: number;
    fr: number;
    bl: number;
    br: number;
    holdMs: number;
  }) => {
    setBusyKey(`pose:${pose.name}`);
    setActiveMove(pose.name);
    try {
      const res = await fetch(`${API_BASE}/stunts/pose`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: pose.name,
          poses: [
            { fl: pose.fl, fr: pose.fr, bl: pose.bl, br: pose.br, hold_ms: pose.holdMs },
          ],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.detail || "Pose failed");
      } else {
        showToast(`Pose '${pose.name}' sent`);
        loadStatus();
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleSavePreset = () => {
    const clean = presetName.trim();
    if (!clean) {
      showToast("Enter a move name first");
      return;
    }
    const next: CustomStuntPreset = {
      id: `p-${Date.now()}`,
      name: clean.slice(0, 24),
      fl,
      fr,
      bl,
      br,
      holdMs,
    };
    setCustomPresets((prev) =>
      [next, ...prev.filter((x) => x.name.toLowerCase() !== clean.toLowerCase())].slice(0, 9)
    );
    setPresetName("");
    setIsDrawerOpen(false);
    showToast(`Added '${next.name}'`);
  };

  const triggerMood = async (mode: string) => {
    setBusyKey(`mood:${mode}`);
    setActiveMood(mode);
    try {
      const res = await fetch(`${API_BASE}/robot/display`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          content: mode === "alert" ? "Test Alert" : "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.detail || "Failed to update OLED");
      } else {
        showToast(`OLED → ${mode}`);
        try {
          const ch = new BroadcastChannel("rufus_agent_sync");
          ch.postMessage({ type: "ROBOT_MOOD_SYNC", mood: mode });
          ch.close();
        } catch {
          // ignore
        }
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleSpeak = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!speakText.trim()) return;
    setBusyKey("speak");
    try {
      const res = await fetch(`${API_BASE}/robot/speak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: speakText.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.detail || "Failed to stream TTS");
      } else {
        showToast("Streaming speech to GPIO 26");
      }
    } finally {
      setBusyKey(null);
    }
  };

  // Keyboard hotkeys on Legs page + Escape to close drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isDrawerOpen) {
        setIsDrawerOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (page !== "legs") return;

      if (e.code === "Space") {
        e.preventDefault();
        triggerDetach();
        return;
      }
      const slot = BUILTIN_STUNTS.find((s) => s.key === e.key);
      if (slot) {
        e.preventDefault();
        triggerStunt(slot.id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [page, isDrawerOpen, triggerStunt, triggerDetach]);

  const robotEnabled = settings?.robotEnabled ?? status?.robotEnabled ?? false;
  const robotTtsEnabled = settings?.robotTtsEnabled ?? status?.robotTtsEnabled ?? false;

  return (
    <div className="stunts-view-container">
      <div className="stunts-scroll-canvas">
        <div className="stunts-inner">
          {/* Header matching SettingsView */}
          <header className="stunts-header">
            <div className="stunts-header-top">
              <div className="stunts-title-cluster">
                <h1 className="stunts-heading">Robot Stunts</h1>
                {feedback && <span className="stunts-flash-pill">{feedback}</span>}
              </div>

              <div className="stunts-status-pill">
                <span
                  className={`st-dot ${
                    status?.online ? "ok" : status?.mqttConnected ? "idle" : "warn"
                  }`}
                />
                <span className="st-primary">
                  {status?.online
                    ? "Online"
                    : status?.mqttConnected
                    ? "Broker Ready"
                    : "Offline"}
                </span>
                <span className="st-sep">•</span>
                <span className="st-mono">
                  {status?.lastAck?.stunt
                    ? `${status.lastAck.stunt} (${status.lastAck.status})`
                    : "No Ack"}
                </span>
                <button
                  type="button"
                  className="st-refresh-btn"
                  onClick={loadStatus}
                  title="Refresh robot status"
                >
                  ↻
                </button>
              </div>
            </div>

            <div className="stunts-segmented-bar" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={page === "legs"}
                className={`st-seg-pill ${page === "legs" ? "active" : ""}`}
                onClick={() => setPage("legs")}
              >
                Legs
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={page === "eyes"}
                className={`st-seg-pill ${page === "eyes" ? "active" : ""}`}
                onClick={() => {
                  setIsDrawerOpen(false);
                  setPage("eyes");
                }}
              >
                Eyes &amp; Audio
              </button>
            </div>
          </header>

          {/* PAGE 1: LEGS (3x3 Animated Rufus Flashcards) */}
          {page === "legs" && (
            <div className="flashcard-grid-3x3">
              {BUILTIN_STUNTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`stunt-flashcard ${activeMove === s.id ? "active" : ""}`}
                  disabled={busyKey === `stunt:${s.id}`}
                  onClick={() => triggerStunt(s.id)}
                >
                  <div className="flashcard-top">
                    <span className="flashcard-keycap">{s.key}</span>
                  </div>
                  <StuntMotionSvg stuntId={s.id} />
                  <div className="flashcard-foot">
                    <span className="flashcard-title">{s.label}</span>
                    <span className="flashcard-sub">{s.desc}</span>
                  </div>
                </button>
              ))}

              <button
                type="button"
                className={`stunt-flashcard danger ${activeMove === "detach" ? "active" : ""}`}
                disabled={busyKey === "detach"}
                onClick={triggerDetach}
              >
                <div className="flashcard-top">
                  <span className="flashcard-keycap danger">SPC</span>
                </div>
                <StuntMotionSvg stuntId="detach" />
                <div className="flashcard-foot">
                  <span className="flashcard-title">Detach</span>
                  <span className="flashcard-sub">Cut servo PWM</span>
                </div>
              </button>

              {customPresets.map((p) => (
                <div
                  key={p.id}
                  className={`stunt-flashcard custom ${activeMove === p.name ? "active" : ""}`}
                >
                  <div className="flashcard-top">
                    <span className="flashcard-keycap">CUSTOM</span>
                    <button
                      type="button"
                      className="flashcard-del"
                      onClick={() =>
                        setCustomPresets((prev) => prev.filter((x) => x.id !== p.id))
                      }
                      title="Delete move"
                    >
                      ×
                    </button>
                  </div>
                  <button
                    type="button"
                    className="flashcard-custom-hit"
                    onClick={() => triggerCustomPose(p)}
                  >
                    <StuntMotionSvg
                      stuntId="custom"
                      customAngles={[p.fl, p.fr, p.bl, p.br]}
                    />
                    <div className="flashcard-foot">
                      <span className="flashcard-title">{p.name}</span>
                      <span className="flashcard-sub">
                        {p.fl}°/{p.fr}°/{p.bl}°/{p.br}°
                      </span>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* PAGE 2: EYES & AUDIO (3x3 Shared Hero/Island OLED Flashcards + TTS) */}
          {page === "eyes" && (
            <div className="eyes-page-stack">
              <div className="flashcard-grid-3x3">
                {DISPLAY_MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`stunt-flashcard eye-card ${
                      activeMood === m.id ? "active" : ""
                    }`}
                    disabled={busyKey === `mood:${m.id}`}
                    onClick={() => triggerMood(m.id)}
                  >
                    <div className="flashcard-eye-stage">
                      <RufusOledEyes mood={m.id} size="md" framed={true} />
                    </div>
                    <div className="flashcard-foot">
                      <span className="flashcard-title">{m.label}</span>
                      <span className="flashcard-sub">{m.desc}</span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Clean Apple-Settings Audio & Companion Card */}
              <section className="stunts-audio-group">
                <div className="stunts-group-label">ROBOT AUDIO &amp; TTS ROUTING</div>
                <div className="stunts-settings-card">
                  <div className="stunts-setting-row">
                    <div>
                      <div className="st-row-title">Enable Robot Companion</div>
                      <div className="st-row-sub">
                        Forward alerts &amp; actions to ESP32 via MQTT
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`st-switch ${robotEnabled ? "on" : ""}`}
                      onClick={() => updateGeneral({ robot_enabled: !robotEnabled })}
                      aria-pressed={robotEnabled}
                    >
                      <span className="st-switch-knob" />
                    </button>
                  </div>

                  <div className="stunts-setting-row">
                    <div>
                      <div className="st-row-title">Speak Replies on Robot Speaker</div>
                      <div className="st-row-sub">
                        Stream Piper TTS answers to ESP32 DAC GPIO 26
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`st-switch ${robotTtsEnabled ? "on" : ""}`}
                      onClick={() => updateGeneral({ robot_tts_enabled: !robotTtsEnabled })}
                      aria-pressed={robotTtsEnabled}
                    >
                      <span className="st-switch-knob" />
                    </button>
                  </div>

                  <form className="stunts-speak-row" onSubmit={handleSpeak}>
                    <input
                      type="text"
                      className="studio-input"
                      value={speakText}
                      onChange={(e) => setSpeakText(e.target.value)}
                      placeholder="Type phrase for Rufus to speak on hardware speaker..."
                    />
                    <button
                      type="submit"
                      className="studio-btn primary"
                      disabled={busyKey === "speak" || !speakText.trim()}
                    >
                      {busyKey === "speak" ? "Sending…" : "Speak"}
                    </button>
                  </form>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Right (+) Create Button on Legs Page */}
      {page === "legs" && (
        <button
          type="button"
          className="stunts-create-fab"
          onClick={() => setIsDrawerOpen(true)}
          title="Create custom leg movement"
        >
          <span className="fab-plus">+</span>
        </button>
      )}

      {/* MCP-Style Right Slide-Over Drawer for Creating Custom Leg Movements */}
      {isDrawerOpen && (
        <>
          <div className="stunts-drawer-backdrop" onClick={() => setIsDrawerOpen(false)} />
          <aside className="stunts-inspector-drawer" role="dialog" aria-label="Create Leg Move">
            <div className="st-drawer-header">
              <div>
                <div className="st-drawer-title">Custom Movement Studio</div>
                <div className="st-drawer-sub">4× SG90 Servos • Brownout-safe 2° step</div>
              </div>
              <button
                type="button"
                className="st-drawer-close"
                onClick={() => setIsDrawerOpen(false)}
                title="Close"
              >
                ×
              </button>
            </div>

            <div className="st-drawer-body">
              <div className="st-drawer-preview-box">
                <StuntMotionSvg stuntId="custom" customAngles={[fl, fr, bl, br]} />
                <div className="quick-pose-pills">
                  <button
                    type="button"
                    className="mini-pose-btn"
                    onClick={() => { setFl(90); setFr(90); setBl(90); setBr(90); }}
                  >
                    90° Reset
                  </button>
                  <button
                    type="button"
                    className="mini-pose-btn"
                    onClick={() => { setFl(135); setFr(45); setBl(90); setBr(90); }}
                  >
                    Low Bow
                  </button>
                  <button
                    type="button"
                    className="mini-pose-btn"
                    onClick={() => { setFl(90); setFr(90); setBl(135); setBr(45); }}
                  >
                    Sit Pose
                  </button>
                </div>
              </div>

              <div className="servo-sliders-grid">
                {[
                  { label: "Front Left (FL)", pin: "GPIO 13", val: fl, set: setFl },
                  { label: "Front Right (FR)", pin: "GPIO 18", val: fr, set: setFr },
                  { label: "Back Left (BL)", pin: "GPIO 19", val: bl, set: setBl },
                  { label: "Back Right (BR)", pin: "GPIO 23", val: br, set: setBr },
                ].map((s) => (
                  <div key={s.label} className="servo-slider-row">
                    <div className="slider-top">
                      <span className="slider-lbl">{s.label}</span>
                      <span className="slider-pin">{s.pin}</span>
                      <span className="slider-val">{s.val}°</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={160}
                      step={2}
                      value={s.val}
                      onChange={(e) => s.set(Number(e.target.value))}
                      className="apple-range"
                    />
                  </div>
                ))}

                <div className="servo-slider-row">
                  <div className="slider-top">
                    <span className="slider-lbl">Pose Hold</span>
                    <span className="slider-pin">22ms/step</span>
                    <span className="slider-val">{holdMs} ms</span>
                  </div>
                  <input
                    type="range"
                    min={150}
                    max={1500}
                    step={50}
                    value={holdMs}
                    onChange={(e) => setHoldMs(Number(e.target.value))}
                    className="apple-range"
                  />
                </div>
              </div>

              <div className="st-drawer-field">
                <label className="st-drawer-lbl">MOVE NAME</label>
                <input
                  type="text"
                  className="studio-input"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="e.g. Peek, Salute, Stretch"
                />
              </div>
            </div>

            <div className="st-drawer-footer">
              <button
                type="button"
                className="studio-btn"
                disabled={busyKey === "pose:custom"}
                onClick={() =>
                  triggerCustomPose({
                    name: presetName.trim() || "custom",
                    fl,
                    fr,
                    bl,
                    br,
                    holdMs,
                  })
                }
              >
                {busyKey === "pose:custom" ? "Running…" : "Test Live"}
              </button>
              <button
                type="button"
                className="studio-btn primary"
                onClick={handleSavePreset}
              >
                Save Flashcard
              </button>
            </div>
          </aside>
        </>
      )}
    </div>
  );
};
