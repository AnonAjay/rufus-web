import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow, LogicalPosition, LogicalSize, currentMonitor, Window } from "@tauri-apps/api/window";
import {
  IslandCapsule,
  CapsuleMode,
  CapsuleFace,
  CapsuleIconKind,
  ActionBadgeInfo,
  MediaPlaybackInfo,
} from "./components/capsule/IslandCapsule";
import { useAgentChat } from "./hooks/useAgentChat";
import { useAudioRecorder } from "./hooks/useAudioRecorder";
import { useSettings } from "./hooks/useSettings";
import { playNotificationDing } from "./utils/notificationSound";
import { AppNotification } from "./hooks/useNotifications";
import "./App.css";

const API_BASE = "http://127.0.0.1:8000";

const EMOTION_FACES = new Set<string>([
  "happy",
  "sad",
  "angry",
  "surprised",
  "fear",
  "disgust",
  "sleepy",
  "confused",
  "alert",
]);

interface FocusData {
  active: boolean;
  remainingSeconds: number;
  isPaused: boolean;
  mode: string;
  label: string;
}

interface ActiveAnswer {
  messageId: string;
  title?: string;
  text: string;
  summary: string;
  isLong: boolean;
  badge: ActionBadgeInfo | null;
  iconKind: CapsuleIconKind;
  hasPendingApproval: boolean;
}

function inferIconFromActions(actions?: string[]): CapsuleIconKind {
  if (!actions || actions.length === 0) return null;
  const joined = actions.join(" ").toLowerCase();
  if (joined.includes("whatsapp")) return "whatsapp";
  if (joined.includes("spotify")) return "spotify";
  if (joined.includes("timer") || joined.includes("focus") || joined.includes("clock")) return "timer";
  if (joined.includes("task") || joined.includes("reminder")) return "reminder";
  if (joined.includes("webcam") || joined.includes("camera") || joined.includes("screen")) return "vision";
  if (joined.includes("stunt") || joined.includes("robot")) return "robot";
  return null;
}

export const CapsuleApp: React.FC = () => {
  const [isHovered, setIsHovered] = useState(false);
  const [focusData, setFocusData] = useState<FocusData>({
    active: false,
    remainingSeconds: 25 * 60,
    isPaused: false,
    mode: "selection",
    label: "",
  });
  const [media, setMedia] = useState<MediaPlaybackInfo | null>(null);
  const [dismissedTrackKey, setDismissedTrackKey] = useState<string>("");
  const [activeAnswer, setActiveAnswer] = useState<ActiveAnswer | null>(null);
  const [activeAlert, setActiveAlert] = useState<AppNotification | null>(null);
  const [emotionMood, setEmotionMood] = useState<string>("idle");

  const { settings, updateGeneral } = useSettings();
  const isTtsMuted = Boolean(settings?.islandTtsMuted);
  const notificationsEnabled = settings?.islandNotificationsEnabled ?? true;
  const musicEnabled = settings?.islandMusicEnabled ?? true;
  const collapseMs = Math.max(0, Number(settings?.islandAutoCollapseSeconds ?? 6)) * 1000;

  const { messages, isLoading, sendVoiceMessage, decideApproval, stopTtsPlayback } = useAgentChat(
    "rufus-capsule-session",
    { clientMode: "island", muteTts: isTtsMuted }
  );
  const { isRecording, waveformBars, startRecording, stopRecording } = useAudioRecorder();

  const broadcastRef = useRef<BroadcastChannel | null>(null);
  const autoCollapseTimerRef = useRef<number | null>(null);
  const lastProcessedMsgIdRef = useRef<string | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const pttHoldActiveRef = useRef<boolean>(false);
  const hasGlobalPttRef = useRef<boolean>(false);
  const isHoveredRef = useRef(false);
  isHoveredRef.current = isHovered;
  const isLoadingRef = useRef(isLoading);
  isLoadingRef.current = isLoading;
  const isRecordingRef = useRef(isRecording);
  isRecordingRef.current = isRecording;
  const notificationsEnabledRef = useRef(notificationsEnabled);
  notificationsEnabledRef.current = notificationsEnabled;

  // Fetch backend single-timer state directly (works even when FocusTimers tab is unmounted)
  const syncTimerFromBackend = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/timers/state`);
      if (!res.ok) return;
      const snap = await res.json();
      const t = snap?.timer;
      if (t) {
        const mode = String(t.mode || "selection");
        setFocusData({
          active: mode === "running" || mode === "paused",
          remainingSeconds: Number(t.remaining_seconds ?? t.remainingSeconds ?? 0),
          isPaused: mode === "paused",
          mode,
          label: String(t.label || ""),
        });
      }
    } catch {
      // Ignore when backend offline
    }
  }, []);

  useEffect(() => {
    syncTimerFromBackend();
  }, [syncTimerFromBackend]);

  // Smooth 1s countdown tick + gentle 12s backend drift sync while timer is active
  useEffect(() => {
    if (!focusData.active || focusData.isPaused) return;
    const tick = window.setInterval(() => {
      setFocusData((prev) => {
        if (!prev.active || prev.isPaused) return prev;
        if (prev.remainingSeconds <= 1) {
          syncTimerFromBackend();
          return { ...prev, remainingSeconds: 0 };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    const resync = window.setInterval(syncTimerFromBackend, 12000);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(resync);
    };
  }, [focusData.active, focusData.isPaused, syncTimerFromBackend]);

  // Poll Windows GSMTC + PyCaw audio peak when Island Music Player is enabled
  useEffect(() => {
    if (!musicEnabled) {
      setMedia(null);
      return;
    }
    let alive = true;
    let timerId: number | null = null;

    const pollMedia = async () => {
      let nextDelay = 3000;
      try {
        const res = await fetch(`${API_BASE}/media/now-playing`);
        if (res.ok && alive) {
          const data = await res.json();
          const info: MediaPlaybackInfo = {
            active: Boolean(data.active),
            status: String(data.status || "none"),
            title: String(data.title || ""),
            artist: String(data.artist || ""),
            source: String(data.source || "media"),
            audioPeak: Number(data.audio_peak || 0),
          };
          setMedia(info);
          if (!info.active) {
            setDismissedTrackKey("");
          }
          if (info.active && info.status === "playing") {
            nextDelay = 1200;
          }
        }
      } catch {
        // Ignore offline errors
      }
      if (alive) {
        timerId = window.setTimeout(pollMedia, nextDelay);
      }
    };

    pollMedia();
    return () => {
      alive = false;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [musicEnabled]);

  useEffect(() => {
    if (isTtsMuted) {
      stopTtsPlayback();
    }
  }, [isTtsMuted, stopTtsPlayback]);

  const currentTrackKey = media?.active ? `${media.title}|${media.artist}` : "";
  const showMusicInPill = Boolean(
    musicEnabled && media?.active && currentTrackKey && dismissedTrackKey !== currentTrackKey
  );

  const visibleMedia: MediaPlaybackInfo | null = showMusicInPill ? media : null;

  const updateWindowGeometry = useCallback(async (width: number, height: number) => {
    try {
      const win = getCurrentWindow();
      await win.setSize(new LogicalSize(width, height));

      const monitor = await currentMonitor();
      if (monitor) {
        const scale = monitor.scaleFactor || 1;
        const monWidth = monitor.size.width / scale;
        const x = Math.max(0, Math.round((monWidth - width) / 2));
        await win.setPosition(new LogicalPosition(x, 14));
      }
    } catch (err) {
      console.warn("[CapsuleApp] Geometry update failed:", err);
    }
  }, []);

  const currentMode: CapsuleMode = useMemo(() => {
    if (isRecording) return "listening";
    if (isLoading) return "processing";
    if (activeAlert) return "notification";
    if (activeAnswer) {
      if (activeAnswer.badge?.type === "blocked") return "action_blocked";
      if (activeAnswer.badge?.type === "executing") return "action_executing";
      if (activeAnswer.isLong) return "answering_long";
      return "answering_short";
    }
    if (isHovered) return "hover";
    return "ambient";
  }, [isRecording, isLoading, activeAlert, activeAnswer, isHovered]);

  // Action/system faces always stay cyan (#00e5ff); only explicit emotions shift eye hue.
  const currentFace: CapsuleFace = useMemo(() => {
    if (isRecording) return "listening";
    if (isLoading) return "processing";
    if (activeAnswer?.badge?.type === "blocked") return "blocked";
    if (activeAnswer) {
      if (EMOTION_FACES.has(emotionMood)) return emotionMood as CapsuleFace;
      return "speaking";
    }
    if (activeAlert) return "idle";
    if (EMOTION_FACES.has(emotionMood)) return emotionMood as CapsuleFace;
    return "idle";
  }, [isRecording, isLoading, activeAnswer, activeAlert, emotionMood]);

  const getTargetDimensions = useCallback(
    (
      mode: CapsuleMode,
      isFocus: boolean,
      hasMusic: boolean
    ): { width: number; height: number } => {
      switch (mode) {
        case "processing":
          return { width: 78, height: 44 };
        case "ambient":
          if (isFocus) return { width: 150, height: 44 };
          if (hasMusic) return { width: 126, height: 44 };
          return { width: 78, height: 44 };
        case "hover":
          if (isFocus) return { width: 328, height: 52 };
          if (hasMusic) return { width: 354, height: 54 };
          return { width: 212, height: 50 };
        case "listening":
          return { width: 274, height: 58 };
        case "answering_short":
        case "action_executing":
        case "action_blocked":
        case "notification":
          return { width: 358, height: 96 };
        case "answering_long":
          return { width: 358, height: 108 };
        default:
          return { width: 78, height: 44 };
      }
    },
    []
  );

  useEffect(() => {
    const { width, height } = getTargetDimensions(
      currentMode,
      focusData.active,
      Boolean(visibleMedia)
    );
    updateWindowGeometry(width, height);
  }, [currentMode, focusData.active, visibleMedia, getTargetDimensions, updateWindowGeometry]);

  const clearAutoCollapse = useCallback(() => {
    if (autoCollapseTimerRef.current) {
      window.clearTimeout(autoCollapseTimerRef.current);
      autoCollapseTimerRef.current = null;
    }
  }, []);

  const scheduleAutoCollapse = useCallback(
    (pinned: boolean) => {
      clearAutoCollapse();
      if (pinned || collapseMs <= 0) return;
      autoCollapseTimerRef.current = window.setTimeout(() => {
        if (!isHoveredRef.current) {
          setActiveAnswer(null);
          setActiveAlert(null);
        }
      }, collapseMs);
    },
    [clearAutoCollapse, collapseMs]
  );

  useEffect(() => {
    document.documentElement.classList.add("capsule-active");
    document.body.classList.add("capsule-active");

    const channel = new BroadcastChannel("rufus_agent_sync");
    broadcastRef.current = channel;

    channel.onmessage = (event) => {
      const data = event.data;
      if (!data) return;

      if (data.type === "FOCUS_TIMER_UPDATED") {
        setFocusData((prev) => ({
          active: data.mode === "running" || data.mode === "paused",
          remainingSeconds: data.remainingSeconds ?? 25 * 60,
          isPaused: data.mode === "paused",
          mode: data.mode ?? "selection",
          label: data.label ?? prev.label,
        }));
      } else if (data.type === "SHOW_CAPSULE") {
        setActiveAnswer(null);
        setActiveAlert(null);
        setIsHovered(false);
        syncTimerFromBackend();
      } else if (data.type === "ROBOT_MOOD_SYNC" && data.mood) {
        const next = String(data.mood).toLowerCase().trim();
        setEmotionMood(EMOTION_FACES.has(next) ? next : "idle");
      } else if (data.type === "PRODUCTIVITY_SYNC") {
        syncTimerFromBackend();
      }
    };

    return () => {
      document.documentElement.classList.remove("capsule-active");
      document.body.classList.remove("capsule-active");
      channel.close();
    };
  }, [syncTimerFromBackend]);

  // SSE subscription for timers, reminders & app alerts inside Island
  useEffect(() => {
    const es = new EventSource(`${API_BASE}/notifications/stream`);
    es.addEventListener("notification", (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data);
        const notif: AppNotification | undefined = payload?.notification;
        const dnd = Boolean(payload?.dndEnabled);
        if (!notif || seenNotifIdsRef.current.has(notif.id)) return;
        seenNotifIdsRef.current.add(notif.id);

        if (notif.kind === "timer") {
          syncTimerFromBackend();
        }
        if (!notificationsEnabledRef.current) return;
        if (dnd && !notif.bypassDnd) return;

        setActiveAnswer(null);
        setActiveAlert(notif);
        if (notif.kind === "timer" || notif.kind === "reminder") {
          playNotificationDing();
        }
        scheduleAutoCollapse(notif.kind === "reminder");
      } catch {
        // Ignore malformed SSE payload
      }
    });
    return () => es.close();
  }, [scheduleAutoCollapse, syncTimerFromBackend]);

  useEffect(() => {
    if (messages.length === 0) return;

    const lastMsg = messages[messages.length - 1];
    if (lastMsg.sender !== "rufus" || !lastMsg.isLive || lastMsg.id === lastProcessedMsgIdRef.current) {
      return;
    }
    lastProcessedMsgIdRef.current = lastMsg.id;

    let badge: ActionBadgeInfo | null = null;
    const isBlocked =
      (lastMsg.actions && lastMsg.actions.some((a) => a.toLowerCase().includes("blocked"))) ||
      lastMsg.text.toLowerCase().includes("blocked by permissions") ||
      lastMsg.text.toLowerCase().includes("permission denied");

    if (isBlocked) {
      const actionName = lastMsg.actions?.[0]?.replace(/^Blocked:\s*/i, "") || "Action";
      badge = { type: "blocked", name: actionName, details: lastMsg.text };
    } else if (lastMsg.actions && lastMsg.actions.length > 0) {
      badge = { type: "executing", name: lastMsg.actions[0], details: lastMsg.text };
    }

    if (lastMsg.actions?.some((a) => a.toLowerCase().includes("timer"))) {
      syncTimerFromBackend();
    }

    if (lastMsg.actions?.some((a) => a.toLowerCase().includes("scanned webcam"))) {
      fetch(`${API_BASE}/vision/status`)
        .then((r) => (r.ok ? r.json() : null))
        .then((st) => {
          const emo = String(st?.last_observation?.emotion || "").toLowerCase();
          if (EMOTION_FACES.has(emo)) setEmotionMood(emo);
        })
        .catch(() => {});
    }

    const pendingHitl = lastMsg.authorization?.status === "pending";
    const hitlTitle = pendingHitl ? lastMsg.authorization?.task : undefined;
    const displayText =
      pendingHitl && lastMsg.authorization?.editableText
        ? `"${lastMsg.authorization.editableText}"`
        : lastMsg.text.replace(/\s*Please authorize below\.?$/i, "").trim() || lastMsg.text;
    const isLong = !pendingHitl && (displayText.length >= 135 || displayText.includes("```"));
    const iconKind = inferIconFromActions(lastMsg.actions);

    setActiveAlert(null);
    setActiveAnswer({
      messageId: lastMsg.id,
      title: hitlTitle,
      text: displayText,
      summary: displayText.slice(0, 105).trim(),
      isLong,
      badge,
      iconKind,
      hasPendingApproval: pendingHitl,
    });

    scheduleAutoCollapse(pendingHitl);
  }, [messages, scheduleAutoCollapse, syncTimerFromBackend]);

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
    clearAutoCollapse();
  }, [clearAutoCollapse]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    if (activeAlert) {
      scheduleAutoCollapse(activeAlert.kind === "reminder");
    } else if (activeAnswer) {
      scheduleAutoCollapse(activeAnswer.hasPendingApproval);
    }
  }, [activeAlert, activeAnswer, scheduleAutoCollapse]);

  const handleStartVoice = useCallback(async () => {
    if (isLoadingRef.current || isRecordingRef.current) return;
    clearAutoCollapse();
    setActiveAnswer(null);
    setActiveAlert(null);
    await startRecording();
  }, [clearAutoCollapse, startRecording]);

  const handleCancelVoice = useCallback(async () => {
    await stopRecording();
    clearAutoCollapse();
    setActiveAnswer(null);
    setActiveAlert(null);
  }, [clearAutoCollapse, stopRecording]);

  const handleSubmitVoice = useCallback(async () => {
    const blob = await stopRecording();
    if (blob) {
      await sendVoiceMessage(blob);
      broadcastRef.current?.postMessage({ type: "VOICE_ACTION_TRIGGERED" });
      syncTimerFromBackend();
    }
  }, [sendVoiceMessage, stopRecording, syncTimerFromBackend]);

  const handleToggleMic = useCallback(async () => {
    if (isRecordingRef.current) {
      await handleSubmitVoice();
    } else {
      await handleStartVoice();
    }
  }, [handleStartVoice, handleSubmitVoice]);

  const handleToggleTtsMute = useCallback(async () => {
    const nextMuted = !isTtsMuted;
    if (nextMuted) {
      stopTtsPlayback();
    }
    try {
      await updateGeneral({ island_tts_muted: nextMuted });
    } catch {
      // Ignore transient offline error
    }
  }, [isTtsMuted, stopTtsPlayback, updateGeneral]);

  const handleToggleFocusPause = useCallback(async () => {
    const endpoint = focusData.isPaused ? "resume" : "pause";
    try {
      await fetch(`${API_BASE}/timers/${endpoint}`, { method: "POST" });
      broadcastRef.current?.postMessage({ type: "TOGGLE_FOCUS_TIMER" });
      await syncTimerFromBackend();
    } catch {
      // Ignore offline error
    }
  }, [focusData.isPaused, syncTimerFromBackend]);

  const handleAddFocusMinutes = useCallback(
    async (minutes: number) => {
      try {
        await fetch(`${API_BASE}/timers/adjust`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seconds: minutes * 60 }),
        });
        await syncTimerFromBackend();
      } catch {
        // Ignore offline error
      }
    },
    [syncTimerFromBackend]
  );

  const handleStopFocusTimer = useCallback(async () => {
    try {
      await fetch(`${API_BASE}/timers/reset`, { method: "POST" });
      await syncTimerFromBackend();
    } catch {
      // Ignore offline error
    }
  }, [syncTimerFromBackend]);

  const handleMediaControl = useCallback(async (action: "play_pause" | "next" | "prev") => {
    try {
      const res = await fetch(`${API_BASE}/media/control`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        const data = await res.json();
        setMedia({
          active: Boolean(data.active),
          status: String(data.status || "none"),
          title: String(data.title || ""),
          artist: String(data.artist || ""),
          source: String(data.source || "media"),
          audioPeak: Number(data.audio_peak || 0),
        });
      }
    } catch {
      // Ignore offline error
    }
  }, []);

  const handleOpenMusicBar = useCallback(async () => {
    setDismissedTrackKey("");
    if (!media?.active) {
      await handleMediaControl("play_pause");
    }
  }, [media?.active, handleMediaControl]);

  const handleExitMusicBar = useCallback(() => {
    setDismissedTrackKey(currentTrackKey || "__dismissed__");
    setIsHovered(false);
  }, [currentTrackKey]);

  const handleOpenIslandSettings = useCallback(async () => {
    broadcastRef.current?.postMessage({ type: "OPEN_ISLAND_SETTINGS" });
    try {
      const mainWin = await Window.getByLabel("main");
      if (mainWin) {
        await mainWin.unminimize();
        await mainWin.show();
        await mainWin.setFocus();
      }
      const win = getCurrentWindow();
      await win.hide();
    } catch (err) {
      console.error("[CapsuleApp] Failed to open Island Settings:", err);
    }
  }, []);

  const handleApprove = async () => {
    if (activeAnswer?.hasPendingApproval) {
      const msgId = activeAnswer.messageId;
      clearAutoCollapse();
      await decideApproval(msgId, "approved");
      return;
    }
    if (activeAlert && activeAlert.kind === "reminder" && activeAlert.refId) {
      try {
        await fetch(`${API_BASE}/tasks/${encodeURIComponent(activeAlert.refId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "completed" }),
        });
        await fetch(`${API_BASE}/notifications/${encodeURIComponent(activeAlert.id)}/read`, {
          method: "PATCH",
        });
      } catch {
        // Ignore error
      }
      clearAutoCollapse();
      setActiveAlert(null);
    }
  };

  const handleDismiss = useCallback(async () => {
    if (activeAnswer?.hasPendingApproval) {
      const msgId = activeAnswer.messageId;
      clearAutoCollapse();
      await decideApproval(msgId, "denied");
      setActiveAnswer(null);
      return;
    }
    clearAutoCollapse();
    setActiveAnswer(null);
    setActiveAlert(null);
  }, [activeAnswer, clearAutoCollapse, decideApproval]);

  const handleExpandToWorkstation = async () => {
    try {
      const mainWin = await Window.getByLabel("main");
      if (mainWin) {
        await mainWin.unminimize();
        await mainWin.show();
        await mainWin.setFocus();
      }
      const win = getCurrentWindow();
      await win.hide();
    } catch (err) {
      console.error("[CapsuleApp] Failed to show main window:", err);
    }
  };

  // Global Hold Alt + , Push-to-Talk pipeline (works even when other apps are focused)
  useEffect(() => {
    let active = true;
    let unlistenStart: (() => void) | undefined;
    let unlistenRelease: (() => void) | undefined;

    const bindGlobalPtt = async () => {
      try {
        unlistenStart = await listen("ptt-hold-start", () => {
          if (!active || pttHoldActiveRef.current) return;
          pttHoldActiveRef.current = true;
          handleStartVoice();
        });
        unlistenRelease = await listen("ptt-hold-release", () => {
          if (!active || !pttHoldActiveRef.current) return;
          pttHoldActiveRef.current = false;
          handleSubmitVoice();
        });
        hasGlobalPttRef.current = true;
      } catch {
        hasGlobalPttRef.current = false;
      }
    };

    bindGlobalPtt();
    return () => {
      active = false;
      hasGlobalPttRef.current = false;
      unlistenStart?.();
      unlistenRelease?.();
    };
  }, [handleStartVoice, handleSubmitVoice]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === "," || e.code === "Comma")) {
        e.preventDefault();
        if (!hasGlobalPttRef.current && !e.repeat && !pttHoldActiveRef.current) {
          pttHoldActiveRef.current = true;
          handleStartVoice();
        }
      } else if (e.key === "Escape") {
        if (isRecording) {
          e.preventDefault();
          pttHoldActiveRef.current = false;
          handleCancelVoice();
        } else if (activeAnswer || activeAlert) {
          e.preventDefault();
          handleDismiss();
        }
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (!hasGlobalPttRef.current && pttHoldActiveRef.current && (e.key === "Alt" || e.key === "," || e.code === "Comma")) {
        e.preventDefault();
        pttHoldActiveRef.current = false;
        handleSubmitVoice();
      }
    };
    const handleBlur = () => {
      if (!hasGlobalPttRef.current && pttHoldActiveRef.current) {
        pttHoldActiveRef.current = false;
        handleSubmitVoice();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [isRecording, activeAnswer, activeAlert, handleCancelVoice, handleDismiss, handleStartVoice, handleSubmitVoice]);

  const focusTimeFormatted = useMemo(() => {
    const minutes = Math.floor(focusData.remainingSeconds / 60);
    const seconds = focusData.remainingSeconds % 60;
    return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }, [focusData.remainingSeconds]);

  const inferIconFromAlert = (alert: AppNotification | null): CapsuleIconKind => {
    if (!alert) return null;
    if (alert.kind === "timer") return "timer";
    if (alert.kind === "reminder") return "reminder";
    const hay = `${alert.title} ${alert.body}`.toLowerCase();
    if (hay.includes("whatsapp")) return "whatsapp";
    if (hay.includes("spotify")) return "spotify";
    if (hay.includes("timer") || hay.includes("clock")) return "timer";
    if (hay.includes("reminder")) return "reminder";
    return "system";
  };

  const cardIcon: CapsuleIconKind = activeAlert
    ? inferIconFromAlert(activeAlert)
    : activeAnswer?.iconKind ?? null;

  const canApprove = Boolean(
    activeAnswer?.hasPendingApproval ||
      (activeAlert?.kind === "reminder" && Boolean(activeAlert.refId))
  );

  return (
    <IslandCapsule
      mode={currentMode}
      face={currentFace}
      responseText={activeAlert ? activeAlert.body || activeAlert.title : activeAnswer?.text}
      responseSummary={activeAnswer?.summary}
      cardTitle={activeAlert ? activeAlert.title : activeAnswer?.title}
      iconKind={cardIcon}
      actionBadge={activeAlert ? null : activeAnswer?.badge}
      waveformBars={waveformBars}
      focusActive={focusData.active}
      focusTimeFormatted={focusTimeFormatted}
      focusLabel={focusData.label}
      isFocusPaused={focusData.isPaused}
      media={visibleMedia}
      hasAvailableMedia={Boolean(media?.active)}
      musicEnabled={musicEnabled}
      isTtsMuted={isTtsMuted}
      canApprove={canApprove}
      approveLabel={activeAlert?.kind === "reminder" ? "Mark Done" : "Approve"}
      onApprove={handleApprove}
      onDismiss={handleDismiss}
      onToggleTtsMute={handleToggleTtsMute}
      onOpenIslandSettings={handleOpenIslandSettings}
      onToggleFocusPause={handleToggleFocusPause}
      onAddFocusMinutes={handleAddFocusMinutes}
      onStopFocusTimer={handleStopFocusTimer}
      onMediaControl={handleMediaControl}
      onOpenMusicBar={handleOpenMusicBar}
      onExitMusicBar={handleExitMusicBar}
      onToggleMic={handleToggleMic}
      onCancelVoice={handleCancelVoice}
      onSubmitVoice={handleSubmitVoice}
      onExpandToWorkstation={handleExpandToWorkstation}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    />
  );
};

export default CapsuleApp;
