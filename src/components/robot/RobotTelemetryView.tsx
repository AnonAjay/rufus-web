import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ComponentNodeId,
  ComponentStatusCallout,
  Rufus3DCanvas,
} from "./Rufus3DCanvas";
import "./RobotTelemetryView.css";

const API_BASE = "http://127.0.0.1:8000";

interface TelemetrySnapshot {
  mqttConnected: boolean;
  online: boolean;
  deviceId: string;
  ip?: string | null;
  rssi?: number | null;
  freeHeap?: number | null;
  uptimeSec?: number | null;
  oledOk?: boolean | null;
  micReady?: boolean | null;
  servosAttached?: boolean;
  servoAngles?: [number, number, number, number];
  activeMood?: string;
  activeStunt?: string;
  pingMs?: number | null;
  robotEnabled: boolean;
  robotTtsEnabled: boolean;
  lastAck?: {
    commandId?: string;
    stunt?: string;
    status?: string;
    at?: string;
  } | null;
}

export interface RobotTelemetryViewProps {
  onOpenStunts: () => void;
}

function formatUptime(sec?: number | null): string {
  if (sec == null || sec < 0) return "—";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

export const RobotTelemetryView: React.FC<RobotTelemetryViewProps> = ({
  onOpenStunts,
}) => {
  const [snap, setSnap] = useState<TelemetrySnapshot | null>(null);
  const [isPinging, setIsPinging] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const fetchTelemetry = useCallback(async () => {
    if (document.visibilityState === "hidden") return;
    try {
      const res = await fetch(`${API_BASE}/robot/status`);
      if (res.ok) {
        const data: TelemetrySnapshot = await res.json();
        setSnap(data);
        if (data.activeMood) {
          const ch = new BroadcastChannel("rufus_agent_sync");
          ch.postMessage({ type: "ROBOT_MOOD_SYNC", mood: data.activeMood });
          ch.close();
        }
      }
    } catch {
      // ignore offline backend during UI dev
    }
  }, []);

  // Poll ONLY while Robot Telemetry tab is active & visible
  useEffect(() => {
    fetchTelemetry();
    const timer = window.setInterval(fetchTelemetry, 4000);
    const onVis = () => {
      if (document.visibilityState === "visible") fetchTelemetry();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [fetchTelemetry]);

  const handlePing = async () => {
    setIsPinging(true);
    try {
      const res = await fetch(`${API_BASE}/robot/ping`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.detail || "Ping failed");
      } else if (data.ok) {
        showToast(`Pong ${data.pingMs} ms`);
        fetchTelemetry();
      } else {
        showToast(data.detail || "ESP32 ping timeout");
      }
    } finally {
      setIsPinging(false);
    }
  };

  const handleEmergencyDetach = async () => {
    try {
      const res = await fetch(`${API_BASE}/robot/detach`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.detail || "Detach failed");
      } else {
        showToast("Servos detached");
        fetchTelemetry();
      }
    } catch {
      showToast("Backend unreachable");
    }
  };

  const servoAngles: [number, number, number, number] =
    snap?.servoAngles && snap.servoAngles.length === 4
      ? snap.servoAngles
      : [90, 90, 90, 90];

  const isOnline = Boolean(snap?.online);

  const callouts: Record<ComponentNodeId, ComponentStatusCallout> = useMemo(
    () => ({
      brain: {
        id: "brain",
        title: "ESP32 Brain",
        pin: "Node32S • Wi-Fi STA + MQTT 1883",
        stateLabel: isOnline ? `${snap?.rssi ?? "—"} dBm` : "Offline",
        detail: snap?.ip
          ? `IP ${snap.ip} • Heap ${snap?.freeHeap != null ? `${Math.round(snap.freeHeap / 1024)} KB` : "—"}`
          : "Awaiting Wi-Fi / MQTT handshake",
        tone: isOnline ? "ok" : "warn",
      },
      oled: {
        id: "oled",
        title: '1.3" SH1106 OLED',
        pin: "I2C SDA 21 / SCL 22 • 0x3C",
        stateLabel:
          snap?.oledOk === false
            ? "Init Fail"
            : isOnline
            ? (snap?.activeMood || "idle").toUpperCase()
            : "Standby",
        detail: "RoboEyes synced with App & Island",
        tone: snap?.oledOk === false ? "warn" : isOnline ? "ok" : "muted",
      },
      speaker: {
        id: "speaker",
        title: "PAM8403 + 8Ω Speaker",
        pin: "GPIO 26 DAC2 • 8kHz PCM",
        stateLabel: snap?.robotTtsEnabled ? "TTS Ready" : "TTS Muted",
        detail: snap?.micReady ? "Mic: INMP441 Onboard" : "Input: Laptop / Headset Mic",
        tone: snap?.robotTtsEnabled && isOnline ? "ok" : "muted",
      },
      legs: {
        id: "legs",
        title: "4× SG90 Servos",
        pin: "FL 13 • FR 18 • BL 19 • BR 23",
        stateLabel: snap?.servosAttached
          ? `Active (${snap?.activeStunt || "move"})`
          : "Detached Safe",
        detail: `FL ${servoAngles[0]}° • FR ${servoAngles[1]}° • BL ${servoAngles[2]}° • BR ${servoAngles[3]}°`,
        tone: snap?.servosAttached ? "ok" : "muted",
      },
      power: {
        id: "power",
        title: "5V USB-C Rail",
        pin: "Regulated 5V • Common GND",
        stateLabel: isOnline ? "USB 5V OK" : "No Signal",
        detail: "1-servo staggered step prevents brownouts",
        tone: isOnline ? "ok" : "muted",
      },
    }),
    [isOnline, snap, servoAngles]
  );

  return (
    <div className="telemetry-view-container">
      {/* Apple / Focus-grade Top Header: Clean 28px Heading + Single Right Status Pill */}
      <div className="telemetry-top-nav">
        <div className="telemetry-title-cluster">
          <h1 className="telemetry-main-heading">Robot Telemetry</h1>
          {feedback && <span className="tel-toast">{feedback}</span>}
        </div>

        <div className="telemetry-unified-pill">
          <span className={`tel-dot ${isOnline ? "ok" : snap?.mqttConnected ? "idle" : "warn"}`} />
          <span className="tel-pill-primary">
            {isOnline ? "Online" : snap?.mqttConnected ? "Broker Ready" : "Offline"}
          </span>
          <span className="tel-sep">•</span>
          <span className="tel-pill-metric">
            {snap?.pingMs != null ? `${snap.pingMs} ms` : "— ms"}
          </span>
          <span className="tel-sep">•</span>
          <span className="tel-pill-metric">
            {snap?.rssi != null ? `${snap.rssi} dBm` : "— dBm"}
          </span>
          <span className="tel-sep">•</span>
          <span className="tel-pill-metric">
            {snap?.freeHeap != null ? `${Math.round(snap.freeHeap / 1024)} KB` : "— KB"}
          </span>
        </div>
      </div>

      {/* Borderless Centerpiece 3D Character Viewport */}
      <div className="telemetry-stage-wrap">
        <Rufus3DCanvas
          online={isOnline}
          activeMood={snap?.activeMood || "idle"}
          servoAngles={servoAngles}
          servosAttached={Boolean(snap?.servosAttached)}
          callouts={callouts}
        />
      </div>

      {/* Floating Minimal Bottom Control Pill Bar + Optional Details Drawer */}
      <div className="telemetry-dock-wrap">
        {showDetails && (
          <div className="telemetry-details-drawer">
            <div className="tel-detail-item">
              <span className="tel-detail-lbl">Device / IP</span>
              <span className="tel-detail-val">
                {snap?.deviceId || "rufus-001"} • {snap?.ip || "Awaiting ESP32"}
              </span>
            </div>
            <div className="tel-detail-item">
              <span className="tel-detail-lbl">Active Mood / Mic</span>
              <span className="tel-detail-val">
                {(snap?.activeMood || "idle").toUpperCase()} • {snap?.micReady ? "INMP441" : "Laptop Mic"}
              </span>
            </div>
            <div className="tel-detail-item">
              <span className="tel-detail-lbl">Servo Angles (FL/FR/BL/BR)</span>
              <span className="tel-detail-val">
                {servoAngles.map((a) => `${a}°`).join(" / ")} ({snap?.servosAttached ? "Active" : "Detached"})
              </span>
            </div>
            <div className="tel-detail-item">
              <span className="tel-detail-lbl">Uptime / Last Ack</span>
              <span className="tel-detail-val">
                {formatUptime(snap?.uptimeSec)} • {snap?.lastAck?.stunt ? `${snap.lastAck.stunt} (${snap.lastAck.status})` : "None"}
              </span>
            </div>
          </div>
        )}

        <div className="telemetry-pill-dock">
          <button
            type="button"
            className="dock-btn accent"
            onClick={handlePing}
            disabled={isPinging}
          >
            {isPinging ? "Pinging…" : "Ping"}
          </button>
          <span className="dock-divider" />
          <button
            type="button"
            className="dock-btn danger"
            onClick={handleEmergencyDetach}
          >
            Detach Servos
          </button>
          <span className="dock-divider" />
          <button type="button" className="dock-btn" onClick={onOpenStunts}>
            Stunts →
          </button>
          <span className="dock-divider" />
          <button
            type="button"
            className={`dock-btn icon-toggle ${showDetails ? "active" : ""}`}
            onClick={() => setShowDetails((prev) => !prev)}
            title="Toggle detailed hardware telemetry"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                transform: showDetails ? "rotate(180deg)" : "none",
                transition: "transform 0.2s ease",
              }}
            >
              <polyline points="18 15 12 9 6 15" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};
