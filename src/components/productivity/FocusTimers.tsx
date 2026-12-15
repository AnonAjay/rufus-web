import React, { useState, useEffect, useRef, useCallback } from "react";
import "./FocusTimers.css";

export interface FocusTimersProps {
  activeTaskTitle?: string;
  onClearActiveTask?: () => void;
  onToggleMiniMode?: () => void;
}

export type FocusProfile = "deep" | "casual";
export type TimerCanvasMode = "selection" | "running" | "paused" | "finished";

export interface TimerPreset {
  id: string;
  name: string;
  seconds: number;
  type: "focus" | "break";
  isCustom?: boolean;
}

export interface AppUsageStat {
  id: string;
  name: string;
  timeSpent: string;
  secondsSpent: number;
  percentage: number;
  category: "editor" | "browser" | "ai" | "terminal" | "media" | "other";
  color?: string;
}

export interface DayAppSegment {
  id: string;
  name: string;
  color: string;
  secondsSpent: number;
  timeSpent: string;
  share?: number;
}

export interface DayFocusMetric {
  day: string;
  date: string;
  hours: number;
  minutes?: number;
  isPeak?: boolean;
  apps?: DayAppSegment[];
}

export interface TimerAnalytics {
  weeklyMetrics: DayFocusMetric[];
  dailyAvgHours: number;
  completedSessions: number;
  totalFocusMinutes: number;
  breakCount: number;
  totalBreakMinutes: number;
  streakDays: number;
}

interface BackendTimerState {
  label: string;
  mode: TimerCanvasMode;
  profile: FocusProfile;
  total_seconds: number;
  remaining_seconds: number;
  ends_at: number;
  break_count: number;
  total_break_seconds: number;
}

interface ProductivitySnapshot {
  timer: BackendTimerState;
  presets: TimerPreset[];
  analytics: TimerAnalytics;
  appUsage: AppUsageStat[];
}

const API_BASE = "http://127.0.0.1:8000";

const renderAppBrandIcon = (appId: string, category: string, color: string) => {
  const id = appId.toLowerCase();
  if (id === "youtube") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="5" width="20" height="14" rx="4" />
        <polygon points="10 9 16 12 10 15 10 9" fill={color} stroke="none" />
      </svg>
    );
  }
  if (category === "terminal" || id.includes("terminal") || id.includes("powershell")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="4 17 10 11 4 5" />
        <line x1="12" y1="19" x2="20" y2="19" />
      </svg>
    );
  }
  if (category === "editor" || id.includes("code") || id === "github") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    );
  }
  if (category === "browser") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
    );
  }
  if (category === "media" || id.includes("spotify")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M8 10.5c2.8-.9 5.8-.7 8.2.5" />
        <path d="M8.8 13.5c2.1-.6 4.4-.5 6.3.4" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="4" width="16" height="16" rx="3" />
    </svg>
  );
};

const EMPTY_ANALYTICS: TimerAnalytics = {
  weeklyMetrics: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({
    day,
    date: "",
    hours: 0,
    isPeak: false,
  })),
  dailyAvgHours: 0,
  completedSessions: 0,
  totalFocusMinutes: 0,
  breakCount: 0,
  totalBreakMinutes: 0,
  streakDays: 0,
};

export const FocusTimers: React.FC<FocusTimersProps> = ({
  activeTaskTitle,
  onClearActiveTask,
}) => {
  const [presets, setPresets] = useState<TimerPreset[]>([]);
  const [analytics, setAnalytics] = useState<TimerAnalytics>(EMPTY_ANALYTICS);
  const [appUsage, setAppUsage] = useState<AppUsageStat[]>([]);
  const [timerLabel, setTimerLabel] = useState<string>("Focus Session");
  const [totalSeconds, setTotalSeconds] = useState<number>(25 * 60);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(25 * 60);
  const [endsAtEpoch, setEndsAtEpoch] = useState<number>(0);
  const [canvasMode, setCanvasMode] = useState<TimerCanvasMode>("selection");
  const [profile, setProfile] = useState<FocusProfile>("deep");
  const [isSoundEnabled, setIsSoundEnabled] = useState<boolean>(true);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  const chimePlayedForEndRef = useRef<number>(0);
  const durationSyncTimeoutRef = useRef<number | null>(null);

  const applySnapshot = useCallback((data: ProductivitySnapshot) => {
    const t = data.timer;
    if (t) {
      setTimerLabel(t.label || "Focus Session");
      setTotalSeconds(t.total_seconds);
      setEndsAtEpoch(t.ends_at || 0);
      setCanvasMode(t.mode);
      setProfile(t.profile === "casual" ? "casual" : "deep");
      if (t.mode === "running" && t.ends_at > 0) {
        setRemainingSeconds(Math.max(0, Math.ceil(t.ends_at - Date.now() / 1000)));
      } else {
        setRemainingSeconds(t.remaining_seconds);
      }
    }
    if (Array.isArray(data.presets)) setPresets(data.presets);
    if (data.analytics) setAnalytics(data.analytics);
    if (Array.isArray(data.appUsage)) setAppUsage(data.appUsage);
  }, []);

  const callTimerEndpoint = useCallback(
    async (path: string, method: "GET" | "POST" | "DELETE" = "GET", body?: Record<string, unknown>) => {
      try {
        const res = await fetch(`${API_BASE}${path}`, {
          method,
          headers: body ? { "Content-Type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        });
        if (res.ok) {
          const data: ProductivitySnapshot = await res.json();
          applySnapshot(data);
        }
      } catch (err) {
        console.warn(`[FocusTimers] ${method} ${path} failed:`, err);
      }
    },
    [applySnapshot]
  );

  // Fetch initial backend state and poll every 2s so MCP/voice updates reflect immediately
  useEffect(() => {
    callTimerEndpoint("/timers/state");
    const poll = window.setInterval(() => {
      callTimerEndpoint("/timers/state");
    }, 2000);
    return () => window.clearInterval(poll);
  }, [callTimerEndpoint]);

  // Synchronize when an active task is passed from TasksReminders
  useEffect(() => {
    if (activeTaskTitle) {
      callTimerEndpoint("/timers/duration", "POST", { seconds: 25 * 60, label: activeTaskTitle });
    }
  }, [activeTaskTitle, callTimerEndpoint]);

  // Cross-Window Broadcast Sync (Island Capsule & Desktop Windows)
  useEffect(() => {
    try {
      const channel = new BroadcastChannel("rufus_agent_sync");
      channel.postMessage({
        type: "FOCUS_TIMER_UPDATED",
        mode: canvasMode,
        remainingSeconds,
        totalSeconds,
        profile,
      });
      channel.close();
    } catch {
      // fallback
    }
  }, [canvasMode, remainingSeconds, totalSeconds, profile]);

  // Wall-clock tick while running (derived from backend ends_at epoch)
  useEffect(() => {
    if (canvasMode !== "running" || endsAtEpoch <= 0) return;

    const tick = () => {
      const left = Math.max(0, Math.ceil(endsAtEpoch - Date.now() / 1000));
      setRemainingSeconds(left);
      if (left <= 0 && chimePlayedForEndRef.current !== endsAtEpoch) {
        chimePlayedForEndRef.current = endsAtEpoch;
        if (isSoundEnabled) {
          try {
            const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = "sine";
            osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
            osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.16);
            gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.7);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.7);
          } catch {
            // audio context fallback
          }
        }
        callTimerEndpoint("/timers/state");
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [canvasMode, endsAtEpoch, isSoundEnabled, callTimerEndpoint]);

  // Time calculations (Hours, Minutes, Seconds)
  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;
  const pad2 = (val: number) => val.toString().padStart(2, "0");

  // Hold-to-repeat timer state
  const holdTimeoutRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);

  // Adjust time in Selection Mode - debounces persistence cleanly
  const adjustTime = useCallback(
    (deltaSeconds: number) => {
      if (canvasMode !== "selection") return;
      setTotalSeconds((prev) => {
        const nextVal = Math.max(1, Math.min(24 * 3600, prev + deltaSeconds));
        setRemainingSeconds(nextVal);
        if (durationSyncTimeoutRef.current) window.clearTimeout(durationSyncTimeoutRef.current);
        durationSyncTimeoutRef.current = window.setTimeout(() => {
          callTimerEndpoint("/timers/duration", "POST", { seconds: nextVal });
        }, 180);
        return nextVal;
      });
    },
    [canvasMode, callTimerEndpoint]
  );

  // Hold-to-repeat interaction engine
  const stopHold = useCallback(() => {
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  const startHold = useCallback((deltaSeconds: number) => {
    if (canvasMode !== "selection") return;
    adjustTime(deltaSeconds);
    stopHold();

    holdTimeoutRef.current = window.setTimeout(() => {
      let ticks = 0;
      let intervalMs = 90;

      const runTick = () => {
        adjustTime(deltaSeconds);
        ticks++;
        if (ticks === 10 && intervalMs > 35) {
          intervalMs = 40;
          if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
          holdIntervalRef.current = window.setInterval(runTick, intervalMs);
        }
      };

      holdIntervalRef.current = window.setInterval(runTick, intervalMs);
    }, 280);
  }, [adjustTime, canvasMode, stopHold]);

  const handleTogglePlay = useCallback(() => {
    if (canvasMode === "selection" || canvasMode === "finished") {
      callTimerEndpoint("/timers/start", "POST", {
        duration_seconds: totalSeconds,
        label: activeTaskTitle || timerLabel || "Focus Session",
        profile,
      });
    } else if (canvasMode === "running") {
      callTimerEndpoint("/timers/pause", "POST");
    } else if (canvasMode === "paused") {
      callTimerEndpoint("/timers/resume", "POST");
    }
  }, [canvasMode, totalSeconds, activeTaskTitle, timerLabel, profile, callTimerEndpoint]);

  // Listen for Toggle Commands from Island Capsule
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel("rufus_agent_sync");
      channel.onmessage = (event) => {
        if (event.data?.type === "TOGGLE_FOCUS_TIMER") {
          handleTogglePlay();
        }
      };
    } catch {
      // fallback
    }
    return () => {
      channel?.close();
    };
  }, [handleTogglePlay]);

  const handleReset = () => {
    callTimerEndpoint("/timers/reset", "POST");
  };

  const handleAddSeconds = (secs: number) => {
    callTimerEndpoint("/timers/add", "POST", { seconds: secs });
  };

  const handleAddMinutes = (mins: number) => {
    callTimerEndpoint("/timers/add", "POST", { seconds: mins * 60 });
  };

  const handleToggleProfile = () => {
    const next = profile === "deep" ? "casual" : "deep";
    setProfile(next);
    callTimerEndpoint("/timers/profile", "POST", { profile: next });
  };

  const handleSelectPreset = (preset: TimerPreset) => {
    setIsDrawerOpen(false);
    callTimerEndpoint("/timers/duration", "POST", { seconds: preset.seconds, label: preset.name });
  };

  const handleDeletePreset = (presetId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    callTimerEndpoint(`/timers/presets/${encodeURIComponent(presetId)}`, "DELETE");
  };

  const maxWeeklyHours = Math.max(1, ...analytics.weeklyMetrics.map((m) => m.hours || 0));

  return (
    <div className="focus-timers-container">
      {/* 1. TOP HEADER (Clean minimalist heading, no lightning badge) */}
      <header className="focus-top-nav-bar">
        <div className="focus-title-cluster">
          <h1 className="focus-main-heading">Focus & Timers</h1>
        </div>

        <div className="focus-nav-right">
          {(activeTaskTitle || (timerLabel && timerLabel !== "Focus Session")) && (
            <div className="focus-active-task-pill">
              <span className="task-pill-tag">SESSION</span>
              <span className="task-pill-name">{activeTaskTitle || timerLabel}</span>
              {activeTaskTitle && onClearActiveTask && (
                <button
                  type="button"
                  className="task-pill-clear-btn"
                  onClick={onClearActiveTask}
                  title="Clear task"
                >
                  ✕
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* 2. BORDERLESS CENTERPIECE TIMER */}
      <main className="focus-centerpiece-stage">
        <div className="focus-digits-viewport">
          {canvasMode === "selection" && (
          <div className="centerpiece-digits-selection">
            {/* Hours */}
            <div className="digit-column">
              <button
                type="button"
                className="digit-arrow-btn"
                onPointerDown={(e) => { e.preventDefault(); startHold(3600); }}
                onPointerUp={stopHold}
                onPointerLeave={stopHold}
                onPointerCancel={stopHold}
                title="+1 Hour"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="18 15 12 9 6 15" />
                </svg>
              </button>
              <span className="digit-num">{pad2(hours)}</span>
              <button
                type="button"
                className="digit-arrow-btn"
                onPointerDown={(e) => { e.preventDefault(); startHold(-3600); }}
                onPointerUp={stopHold}
                onPointerLeave={stopHold}
                onPointerCancel={stopHold}
                title="-1 Hour"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              <span className="digit-label">HOURS</span>
            </div>

            <span className="digit-separator">:</span>

            {/* Minutes */}
            <div className="digit-column">
              <button
                type="button"
                className="digit-arrow-btn"
                onPointerDown={(e) => { e.preventDefault(); startHold(60); }}
                onPointerUp={stopHold}
                onPointerLeave={stopHold}
                onPointerCancel={stopHold}
                title="+1 Minute"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="18 15 12 9 6 15" />
                </svg>
              </button>
              <span className="digit-num">{pad2(minutes)}</span>
              <button
                type="button"
                className="digit-arrow-btn"
                onPointerDown={(e) => { e.preventDefault(); startHold(-60); }}
                onPointerUp={stopHold}
                onPointerLeave={stopHold}
                onPointerCancel={stopHold}
                title="-1 Minute"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              <span className="digit-label">MINUTES</span>
            </div>

            <span className="digit-separator">:</span>

            {/* Seconds */}
            <div className="digit-column">
              <button
                type="button"
                className="digit-arrow-btn"
                onPointerDown={(e) => { e.preventDefault(); startHold(1); }}
                onPointerUp={stopHold}
                onPointerLeave={stopHold}
                onPointerCancel={stopHold}
                title="+1 Second"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="18 15 12 9 6 15" />
                </svg>
              </button>
              <span className="digit-num">{pad2(seconds)}</span>
              <button
                type="button"
                className="digit-arrow-btn"
                onPointerDown={(e) => { e.preventDefault(); startHold(-1); }}
                onPointerUp={stopHold}
                onPointerLeave={stopHold}
                onPointerCancel={stopHold}
                title="-1 Second"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              <span className="digit-label">SECONDS</span>
            </div>
          </div>
        )}

        {(canvasMode === "running" || canvasMode === "paused") && (
          <div className="centerpiece-digits-running">
            <span className={`giant-countdown-text ${canvasMode === "paused" ? "is-paused" : ""}`}>
              {hours > 0 ? `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}` : `${pad2(minutes)}:${pad2(seconds)}`}
            </span>
          </div>
        )}

        {canvasMode === "finished" && (
          <div className="centerpiece-finished-banner">
            <h2 className="finished-title">Session Complete</h2>
            <p className="finished-desc">
              Logged {Math.round(totalSeconds / 60)} minutes.
            </p>
            <button type="button" className="finished-action-btn" onClick={handleReset}>
              Reset Timer
            </button>
          </div>
        )}
        </div>

        {/* 3. 7-BUTTON ACTION CLUSTER: 3 LEFT + 1 CENTER + 3 RIGHT */}
        <div className="focus-bubble-dock">
          {/* Button 1: Deep Focus Bullseye (Blue ON / Grey OFF) */}
          <button
            type="button"
            className={`bubble-btn bubble-sm ${profile === "deep" ? "mode-deep" : "mode-casual"}`}
            onClick={handleToggleProfile}
            title="Toggle focus profile"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="10.5" cy="13.5" r="7.5" />
              <circle cx="10.5" cy="13.5" r="3.5" />
              <line x1="21" y1="3" x2="10.5" y2="13.5" />
              <polyline points="11 9 10.5 13.5 15 13" />
            </svg>
          </button>

          {/* Button 2: Reset */}
          <button
            type="button"
            className="bubble-btn bubble-md"
            onClick={handleReset}
            title="Reset Timer"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>

          {/* Button 3: Chime Sound Toggle */}
          <button
            type="button"
            className={`bubble-btn bubble-md-lg ${isSoundEnabled ? "sound-active" : "sound-muted"}`}
            onClick={() => setIsSoundEnabled((s) => !s)}
            title={isSoundEnabled ? "Chime On" : "Chime Muted"}
          >
            {isSoundEnabled ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="22" y1="9" x2="16" y2="15" />
                <line x1="16" y1="9" x2="22" y2="15" />
              </svg>
            )}
          </button>

          {/* Button 4: Play / Pause */}
          <button
            type="button"
            className={`bubble-btn bubble-lg ${canvasMode === "running" ? "running" : ""}`}
            onClick={handleTogglePlay}
            title={canvasMode === "running" ? "Pause Timer" : "Start Focus"}
          >
            {canvasMode === "running" ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1.5" />
                <rect x="14" y="4" width="4" height="16" rx="1.5" />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="7 4 20 12 7 20 7 4" />
              </svg>
            )}
          </button>

          {/* Button 5: +30s */}
          <button
            type="button"
            className="bubble-btn bubble-md-lg"
            onClick={() => handleAddSeconds(30)}
            title="Add 30 Seconds"
          >
            <span className="bubble-text-btn">+30s</span>
          </button>

          {/* Button 6: +5m */}
          <button
            type="button"
            className="bubble-btn bubble-md"
            onClick={() => handleAddMinutes(5)}
            title="Add 5 Minutes"
          >
            <span className="bubble-text-btn">+5m</span>
          </button>

          {/* Button 7: +15m */}
          <button
            type="button"
            className="bubble-btn bubble-sm"
            onClick={() => handleAddMinutes(15)}
            title="Add 15 Minutes"
          >
            <span className="bubble-text-btn">+15m</span>
          </button>
        </div>
      </main>

      {/* 4. SLIDING DRAWER WITH BOLD BLUE GLOWING ARROW HANDLE */}
      <section className={`focus-analytics-drawer ${isDrawerOpen ? "open" : "closed"}`}>
        <div
          className="drawer-trapezoid-handle"
          onClick={() => setIsDrawerOpen((prev) => !prev)}
          title={isDrawerOpen ? "Collapse Drawer" : "Expand Analytics & Saved Timers"}
        >
          <svg
            className="trapezoid-chevron"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {isDrawerOpen ? <polyline points="6 9 12 15 18 9" /> : <polyline points="18 15 12 9 6 15" />}
          </svg>
        </div>

        {/* Drawer Interior: 70% Left Pane (Analytics) / 30% Right Pane (Recent Timers & Trophies) */}
        <div className="drawer-body-grid">
          {/* Left Column (70% width, split 70% Bar Chart / 30% App Legend) */}
          <div className="drawer-left-pane">
            {/* Deep Focus Velocity Stacked Chart (70% Height) */}
            <div className="drawer-card deep-focus-chart-card">
              <div className="card-header-row">
                <div>
                  <h3 className="card-title">Deep Focus Velocity</h3>
                  <span className="card-subtitle">7-day stacked app focus distribution</span>
                </div>
                <div className="card-stat-badge">
                  <span className="badge-val">{analytics.dailyAvgHours}h</span>
                  <span className="badge-lbl">Daily Avg</span>
                </div>
              </div>

              {/* Tall 7-Day Stacked Multi-App Bar Chart */}
              <div className="cyber-bar-chart">
                {analytics.weeklyMetrics.map((m, idx) => {
                  const heightPct = m.hours > 0 ? Math.max(6, Math.round((m.hours / maxWeeklyHours) * 100)) : 2;
                  const segments = m.apps && m.apps.length > 0 ? m.apps : [];
                  const dayLabelText = m.hours > 0 ? `${m.hours}h` : m.minutes ? `${m.minutes}m` : "0m";
                  const appSummary = segments.map((s) => `${s.name} ${s.timeSpent}`).join(" · ");
                  return (
                    <div
                      key={`${m.day}-${idx}`}
                      className={`chart-bar-col ${m.isPeak ? "is-peak" : ""}`}
                      title={appSummary || `${m.day}: ${dayLabelText}`}
                    >
                      <div className="bar-track">
                        <div className="bar-fill-stack" style={{ height: `${heightPct}%` }}>
                          <span className="bar-tooltip">{dayLabelText}</span>
                          {segments.length > 0 ? (
                            segments.map((seg) => (
                              <div
                                key={seg.id}
                                className="bar-app-segment"
                                style={{
                                  flexGrow: Math.max(1, seg.secondsSpent),
                                  backgroundColor: seg.color || "#22d3ee",
                                }}
                              />
                            ))
                          ) : (
                            <div
                              className="bar-app-segment"
                              style={{
                                flexGrow: 1,
                                backgroundColor: m.hours > 0 ? "#22d3ee" : "rgba(148, 163, 184, 0.25)",
                              }}
                            />
                          )}
                        </div>
                      </div>
                      <span className="bar-day-label">{m.day}</span>
                      {m.isPeak && <span className="peak-tag">PEAK</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Compact Most Used Apps Legend Strip (30% Height) */}
            <div className="drawer-card app-usage-card">
              <div className="card-header-row compact">
                <h3 className="card-title">Apps Used</h3>
                <span className="card-subtitle">Color key matching bars above</span>
              </div>

              {appUsage.length === 0 ? (
                <div className="app-usage-empty">
                  Run a focus timer to map app colors and focus time.
                </div>
              ) : (
                <div className="app-legend-row">
                  {appUsage.map((app) => {
                    const appColor = app.color || "#22d3ee";
                    return (
                      <div key={app.id} className="app-legend-chip" title={`${app.name}: ${app.timeSpent} (${app.percentage}%)`}>
                        <span className="legend-color-bar" style={{ backgroundColor: appColor }} />
                        <span className="legend-icon-wrap">{renderAppBrandIcon(app.id, app.category, appColor)}</span>
                        <span className="legend-name">{app.name}</span>
                        <span className="legend-time" style={{ color: appColor }}>{app.timeSpent}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column (30%): Recent Timers & Trophies Cluster */}
          <div className="drawer-right-pane">
            {/* Recent Timers Section */}
            <div className="drawer-card recent-timers-card">
              <div className="card-header-row">
                <h3 className="card-title">Saved Timers</h3>
                <span className="card-badge">{presets.length} Presets</span>
              </div>

              <div className="recent-timers-list">
                {presets.map((preset) => (
                  <div
                    key={preset.id}
                    className="recent-timer-item"
                    onClick={() => handleSelectPreset(preset)}
                    title={`Load ${preset.name} (${Math.round(preset.seconds / 60)}m)`}
                  >
                    <div className="item-info">
                      <span className="item-name">{preset.name}</span>
                      <span className="item-duration">{Math.round(preset.seconds / 60)} mins</span>
                    </div>
                    <div className="item-actions-group">
                      {preset.isCustom && (
                        <button
                          type="button"
                          className="item-delete-btn"
                          onClick={(e) => handleDeletePreset(preset.id, e)}
                          title="Delete preset"
                        >
                          ✕
                        </button>
                      )}
                      <button type="button" className="item-launch-btn" title="Load timer">
                        ▶
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Save Current as Preset Button */}
              <button
                type="button"
                className="save-current-preset-btn"
                onClick={() => {
                  const mins = Math.max(1, Math.round(totalSeconds / 60));
                  callTimerEndpoint("/timers/presets", "POST", {
                    name: timerLabel && timerLabel !== "Focus Session" ? timerLabel : `Focus ${mins}m`,
                    seconds: totalSeconds,
                    type: "focus",
                  });
                }}
              >
                + Save Current ({Math.max(1, Math.round(totalSeconds / 60))}m) as Preset
              </button>
            </div>

            {/* Achievements (Bottom Right) */}
            <div className="drawer-card trophies-card">
              <div className="card-header-row">
                <div className="trophy-title-wrap">
                  <h3 className="card-title">Focus Summary</h3>
                </div>
                <span className="trophy-streak-pill">{analytics.streakDays}d Streak</span>
              </div>

              <div className="trophies-stats-row">
                <div className="trophy-metric-box">
                  <span className="metric-val">{analytics.completedSessions}</span>
                  <span className="metric-lbl">Sessions Done</span>
                </div>
                <div className="trophy-metric-box">
                  <span className="metric-val">
                    {Math.floor(analytics.totalFocusMinutes / 60)}h {analytics.totalFocusMinutes % 60}m
                  </span>
                  <span className="metric-lbl">Total Logged</span>
                </div>
                <div className="trophy-metric-box">
                  <span className="metric-val">
                    {analytics.breakCount} ({analytics.totalBreakMinutes}m)
                  </span>
                  <span className="metric-lbl">Breaks Taken</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
