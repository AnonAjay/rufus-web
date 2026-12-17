import React from "react";
import { RufusOledEyes } from "../robot/RufusOledEyes";
import "./IslandCapsule.css";

export type CapsuleFace =
  | "idle"
  | "happy"
  | "sad"
  | "angry"
  | "surprised"
  | "fear"
  | "disgust"
  | "focus"
  | "listening"
  | "processing"
  | "thinking"
  | "sleepy"
  | "confused"
  | "alert"
  | "speaking"
  | "blocked";

export type CapsuleMode =
  | "ambient"
  | "hover"
  | "listening"
  | "processing"
  | "answering_short"
  | "answering_long"
  | "action_executing"
  | "action_blocked"
  | "notification";

export type CapsuleIconKind =
  | "timer"
  | "reminder"
  | "whatsapp"
  | "spotify"
  | "vision"
  | "robot"
  | "system"
  | null;

export interface ActionBadgeInfo {
  type: "executing" | "blocked";
  name: string;
  details?: string;
}

export interface MediaPlaybackInfo {
  active: boolean;
  status: "playing" | "paused" | "stopped" | "none" | string;
  title: string;
  artist: string;
  source: string;
  audioPeak: number;
}

export interface IslandCapsuleProps {
  mode: CapsuleMode;
  face: CapsuleFace;
  responseText?: string;
  responseSummary?: string;
  cardTitle?: string;
  iconKind?: CapsuleIconKind;
  actionBadge?: ActionBadgeInfo | null;
  waveformBars: number[];
  focusActive?: boolean;
  focusTimeFormatted?: string;
  focusLabel?: string;
  isFocusPaused?: boolean;
  media?: MediaPlaybackInfo | null;
  hasAvailableMedia?: boolean;
  musicEnabled?: boolean;
  isTtsMuted?: boolean;
  canApprove?: boolean;
  approveLabel?: string;
  onApprove?: () => void;
  onDismiss?: () => void;
  onToggleTtsMute?: () => void;
  onOpenIslandSettings?: () => void;
  onToggleFocusPause?: () => void;
  onAddFocusMinutes?: (minutes: number) => void;
  onStopFocusTimer?: () => void;
  onMediaControl?: (action: "play_pause" | "next" | "prev") => void;
  onOpenMusicBar?: () => void;
  onExitMusicBar?: () => void;
  onToggleMic: () => void;
  onCancelVoice: () => void;
  onSubmitVoice: () => void;
  onExpandToWorkstation: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

const CapsuleAppIcon: React.FC<{ kind: CapsuleIconKind }> = ({ kind }) => {
  if (!kind) return null;
  switch (kind) {
    case "timer":
      return (
        <span className="capsule-app-badge kind-timer" title="Timer">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <circle cx="12" cy="13" r="8" />
            <path d="M12 9v4l2.5 2" />
            <path d="M9 3h6" />
          </svg>
        </span>
      );
    case "reminder":
      return (
        <span className="capsule-app-badge kind-reminder" title="Reminder">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        </span>
      );
    case "whatsapp":
      return (
        <span className="capsule-app-badge kind-whatsapp" title="WhatsApp">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        </span>
      );
    case "spotify":
      return (
        <span className="capsule-app-badge kind-spotify" title="Music">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        </span>
      );
    case "vision":
      return (
        <span className="capsule-app-badge kind-vision" title="Vision & Camera">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
            <circle cx="12" cy="12" r="2.5" />
          </svg>
        </span>
      );
    case "robot":
      return (
        <span className="capsule-app-badge kind-robot" title="Robot">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
        </span>
      );
    default:
      return (
        <span className="capsule-app-badge kind-system" title="Notification">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <circle cx="12" cy="12" r="9" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </span>
      );
  }
};

const SettingsGearIcon: React.FC<{ size?: number }> = ({ size = 10 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
  </svg>
);

const MuteSpeakerIcon: React.FC<{ muted?: boolean; size?: number }> = ({ muted, size = 11 }) =>
  muted ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="23" y1="9" x2="17" y2="15" />
      <line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    </svg>
  );

const MiniMusicWaveform: React.FC<{
  playing: boolean;
  peak: number;
  side: "left" | "right";
}> = ({ playing, peak, side }) => {
  const boost = playing ? Math.max(0.28, Math.min(1.0, peak * 2.1 + 0.25)) : 0.16;
  const weights = side === "left" ? [0.55, 0.96, 0.74] : [0.74, 0.96, 0.55];
  return (
    <div
      className={`capsule-mini-eq side-${side} ${playing ? "playing" : "paused"}`}
      aria-label="Now playing"
    >
      {weights.map((w, idx) => (
        <span
          key={idx}
          className="mini-eq-bar"
          style={{
            height: `${Math.max(4, Math.min(15, Math.round(boost * w * 15)))}px`,
            animationDelay: `${(idx + (side === "right" ? 1 : 0)) * 0.13}s`,
          }}
        />
      ))}
    </div>
  );
};

export const IslandCapsule: React.FC<IslandCapsuleProps> = ({
  mode,
  face,
  responseText,
  responseSummary,
  cardTitle,
  iconKind = null,
  actionBadge,
  waveformBars,
  focusActive = false,
  focusTimeFormatted,
  focusLabel,
  isFocusPaused = false,
  media = null,
  hasAvailableMedia = false,
  musicEnabled = true,
  isTtsMuted = false,
  canApprove = false,
  approveLabel = "Confirm",
  onApprove,
  onDismiss,
  onToggleTtsMute,
  onOpenIslandSettings,
  onToggleFocusPause,
  onAddFocusMinutes,
  onStopFocusTimer,
  onMediaControl,
  onOpenMusicBar,
  onExitMusicBar,
  onToggleMic,
  onCancelVoice,
  onSubmitVoice,
  onExpandToWorkstation,
  onMouseEnter,
  onMouseLeave,
}) => {
  const displayBars =
    waveformBars && waveformBars.length >= 10
      ? waveformBars.slice(0, 10)
      : [0.15, 0.35, 0.65, 0.4, 0.85, 0.7, 0.45, 0.9, 0.5, 0.2];

  const renderEyes = () => {
    // Solid filled cyan scanning eyes during processing (never hollow focus outlines)
    const mappedMood = face === "processing" ? "thinking" : face;
    return (
      <div className={`capsule-eyes face-${face}`} data-tauri-drag-region>
        <RufusOledEyes mood={mappedMood} size="sm" framed={false} />
      </div>
    );
  };

  const hasMusic = Boolean(media?.active);
  const ambientVariant = focusActive
    ? "ambient-timer"
    : hasMusic
      ? "ambient-music"
      : "ambient-idle";

  const hoverVariant = focusActive
    ? "hover-timer"
    : hasMusic
      ? "hover-music"
      : "hover-idle";

  const isCardMode =
    mode === "answering_short" ||
    mode === "answering_long" ||
    mode === "action_executing" ||
    mode === "action_blocked" ||
    mode === "notification";

  const bodyText =
    mode === "answering_long"
      ? `${(responseSummary || responseText || "").slice(0, 105)}…`
      : responseText || actionBadge?.details || "Done.";

  return (
    <div
      className="rufus-capsule-overlay"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div
        className={`island-capsule mode-${mode} ${mode === "ambient" ? ambientVariant : ""} ${
          mode === "hover" ? hoverVariant : ""
        } face-${face}`}
        data-tauri-drag-region={
          mode === "ambient" || mode === "hover" || mode === "processing" ? true : undefined
        }
      >
        {/* CASE 1 & CASE 5: AMBIENT SPLIT PILL (Idle | Timer | Music) & PROCESSING (64x30 cyan border sweep) */}
        {mode === "processing" && (
          <div className="capsule-ambient-layout" data-tauri-drag-region>
            {renderEyes()}
          </div>
        )}

        {mode === "ambient" && (
          <div className="capsule-ambient-layout" data-tauri-drag-region>
            {focusActive && focusTimeFormatted ? (
              <>
                <span className="ambient-timer-side left" aria-hidden="true">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
                    <circle cx="12" cy="13" r="8" />
                    <path d="M12 9v4l2.5 2" />
                    <path d="M9 3h6" />
                  </svg>
                </span>
                {renderEyes()}
                <span className={`ambient-timer-side right capsule-ambient-timer ${isFocusPaused ? "paused" : ""}`}>
                  {focusTimeFormatted}
                </span>
              </>
            ) : hasMusic && media ? (
              <>
                <MiniMusicWaveform
                  side="left"
                  playing={media.status === "playing"}
                  peak={media.audioPeak}
                />
                {renderEyes()}
                <MiniMusicWaveform
                  side="right"
                  playing={media.status === "playing"}
                  peak={media.audioPeak}
                />
              </>
            ) : (
              renderEyes()
            )}
          </div>
        )}

        {/* CASE 2: TEMPLATE-AWARE HOVER BAR (Settings left of Eyes | Timer Bar | Music Bar | Quick Actions) */}
        {mode === "hover" && (
          <div className="capsule-hover-layout" data-tauri-drag-region>
            {focusActive && focusTimeFormatted ? (
              <>
                <div className="capsule-hover-left" data-tauri-drag-region>
                  <button
                    type="button"
                    className="capsule-micro-btn settings-left-btn"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenIslandSettings?.();
                    }}
                    title="Island Settings"
                  >
                    <SettingsGearIcon size={10} />
                  </button>
                  {renderEyes()}
                  <CapsuleAppIcon kind="timer" />
                  <div className="capsule-hover-meta">
                    <span className="hover-timer-clock">{focusTimeFormatted}</span>
                    {focusLabel && <span className="hover-sub-label">{focusLabel}</span>}
                  </div>
                </div>

                <div className="capsule-hover-actions" data-tauri-drag-region="false">
                  <button
                    type="button"
                    className="capsule-micro-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFocusPause?.();
                    }}
                    title={isFocusPaused ? "Resume timer" : "Pause timer"}
                  >
                    {isFocusPaused ? (
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor">
                        <polygon points="5 3 19 12 5 21 5 3" />
                      </svg>
                    ) : (
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor">
                        <rect x="6" y="4" width="4" height="16" />
                        <rect x="14" y="4" width="4" height="16" />
                      </svg>
                    )}
                  </button>
                  <button
                    type="button"
                    className="capsule-micro-btn text-pill"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddFocusMinutes?.(5);
                    }}
                    title="Add 5 minutes"
                  >
                    +5m
                  </button>
                  <button
                    type="button"
                    className="capsule-micro-btn danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStopFocusTimer?.();
                    }}
                    title="Stop & reset timer"
                  >
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor">
                      <rect x="5" y="5" width="14" height="14" rx="2" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="capsule-micro-btn mic-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleMic();
                    }}
                    title="Voice command (Alt+,)"
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      <line x1="12" y1="19" y2="22" />
                    </svg>
                  </button>
                </div>
              </>
            ) : hasMusic && media ? (
              <>
                <div className="capsule-hover-left" data-tauri-drag-region>
                  <button
                    type="button"
                    className="capsule-micro-btn settings-left-btn"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenIslandSettings?.();
                    }}
                    title="Island Settings"
                  >
                    <SettingsGearIcon size={10} />
                  </button>
                  {renderEyes()}
                  <CapsuleAppIcon kind="spotify" />
                  <div className="capsule-hover-meta">
                    <span className="hover-track-title">{media.title || "Playing"}</span>
                    {media.artist && <span className="hover-sub-label">{media.artist}</span>}
                  </div>
                </div>

                <div className="capsule-hover-actions" data-tauri-drag-region="false">
                  <button
                    type="button"
                    className="capsule-micro-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMediaControl?.("prev");
                    }}
                    title="Previous track"
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="capsule-micro-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMediaControl?.("play_pause");
                    }}
                    title={media.status === "playing" ? "Pause" : "Play"}
                  >
                    {media.status === "playing" ? (
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor">
                        <rect x="6" y="4" width="4" height="16" />
                        <rect x="14" y="4" width="4" height="16" />
                      </svg>
                    ) : (
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor">
                        <polygon points="6 4 20 12 6 20 6 4" />
                      </svg>
                    )}
                  </button>
                  <button
                    type="button"
                    className="capsule-micro-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMediaControl?.("next");
                    }}
                    title="Next track"
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M16 6h2v12h-2zm-1.5 6L6 6v12z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="capsule-micro-btn mic-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleMic();
                    }}
                    title="Voice command (Alt+,)"
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      <line x1="12" y1="19" y2="22" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="capsule-micro-btn danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      onExitMusicBar?.();
                    }}
                    title="Exit music player bar back to idle"
                  >
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="capsule-hover-left" data-tauri-drag-region>
                  <button
                    type="button"
                    className="capsule-micro-btn settings-left-btn"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenIslandSettings?.();
                    }}
                    title="Island Settings"
                  >
                    <SettingsGearIcon size={10} />
                  </button>
                  {renderEyes()}
                </div>

                <div className="capsule-hover-actions" data-tauri-drag-region="false">
                  <button
                    type="button"
                    className="capsule-micro-btn mic-btn"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleMic();
                    }}
                    title="Voice command (Alt+,)"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      <line x1="12" y1="19" y2="22" />
                    </svg>
                  </button>

                  {musicEnabled && (
                    <button
                      type="button"
                      className={`capsule-micro-btn ${hasAvailableMedia ? "music-ready" : ""}`}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenMusicBar?.();
                      }}
                      title={hasAvailableMedia ? "Open Music Player Bar" : "Play / Open Music Bar"}
                    >
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 18V5l12-2v13" />
                        <circle cx="6" cy="18" r="3" />
                        <circle cx="18" cy="16" r="3" />
                      </svg>
                    </button>
                  )}

                  <button
                    type="button"
                    className={`capsule-micro-btn ${isTtsMuted ? "muted-active" : ""}`}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleTtsMute?.();
                    }}
                    title={isTtsMuted ? "Unmute Island TTS" : "Mute Island TTS"}
                  >
                    <MuteSpeakerIcon muted={isTtsMuted} size={11} />
                  </button>

                  <button
                    type="button"
                    className="capsule-micro-btn expand-btn"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onExpandToWorkstation();
                    }}
                    title="Open Workstation"
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="15 3 21 3 21 9" />
                      <polyline points="9 21 3 21 3 15" />
                      <line x1="21" y1="3" x2="14" y2="10" />
                      <line x1="3" y1="21" x2="10" y2="14" />
                    </svg>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* CASE 3: WISPR FLOW LISTENING BAR */}
        {mode === "listening" && (
          <div className="capsule-listening-layout" data-tauri-drag-region>
            <button
              type="button"
              className="wispr-btn cancel-btn"
              data-tauri-drag-region="false"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onCancelVoice();
              }}
              title="Cancel (Esc)"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div className="wispr-waveform" data-tauri-drag-region>
              {displayBars.map((val, idx) => (
                <div
                  key={idx}
                  className="wispr-bar"
                  style={{
                    height: `${Math.max(4, Math.min(22, Math.round(val * 22)))}px`,
                  }}
                />
              ))}
            </div>

            <button
              type="button"
              className="wispr-btn submit-btn"
              data-tauri-drag-region="false"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSubmitVoice();
              }}
              title="Send voice query"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </button>
          </div>
        )}

        {/* CASE 6–10: APPLE PILL SQUIRCLE */}
        {isCardMode && (
          <div className="capsule-squircle-card">
            <div className="capsule-top-strip" data-tauri-drag-region>
              <div className="capsule-top-left" data-tauri-drag-region>
                <button
                  type="button"
                  className="capsule-micro-btn settings-left-btn"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenIslandSettings?.();
                  }}
                  title="Island Settings"
                >
                  <SettingsGearIcon size={10} />
                </button>
                {renderEyes()}
                <CapsuleAppIcon kind={iconKind} />
                {(cardTitle || actionBadge) && (
                  <span
                    className={`capsule-compact-kicker ${
                      actionBadge?.type === "blocked" ? "blocked" : ""
                    }`}
                  >
                    {cardTitle ||
                      (actionBadge?.type === "blocked"
                        ? `Blocked · ${actionBadge.name}`
                        : actionBadge?.name)}
                  </span>
                )}
              </div>

              <div className="capsule-top-decisions" data-tauri-drag-region="false">
                {canApprove && (
                  <button
                    type="button"
                    className="capsule-decision-btn approve"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onApprove?.();
                    }}
                    title={approveLabel}
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </button>
                )}

                <button
                  type="button"
                  className="capsule-decision-btn dismiss"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDismiss?.();
                  }}
                  title={canApprove ? "Cancel / Deny" : "Dismiss"}
                >
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="capsule-bottom-row" data-tauri-drag-region="false">
              <div className="capsule-bottom-text">
                <p className="capsule-compact-text">{bodyText}</p>
                {mode === "answering_long" && (
                  <button
                    type="button"
                    className="capsule-inline-link"
                    onClick={(e) => {
                      e.stopPropagation();
                      onExpandToWorkstation();
                    }}
                  >
                    Open full view ↗
                  </button>
                )}
              </div>

              <div className="capsule-bottom-controls">
                <button
                  type="button"
                  className="capsule-micro-btn mic-btn"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleMic();
                  }}
                  title="Push to talk (Alt+,)"
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" y2="22" />
                  </svg>
                </button>

                <button
                  type="button"
                  className="capsule-micro-btn expand-btn"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onExpandToWorkstation();
                  }}
                  title="Open Workstation"
                >
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 3 21 3 21 9" />
                    <polyline points="9 21 3 21 3 15" />
                    <line x1="21" y1="3" x2="14" y2="10" />
                    <line x1="3" y1="21" x2="10" y2="14" />
                  </svg>
                </button>

                <button
                  type="button"
                  className={`capsule-mute-corner ${isTtsMuted ? "muted" : ""}`}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleTtsMute?.();
                  }}
                  title={isTtsMuted ? "Unmute Island TTS" : "Mute Island TTS"}
                >
                  <MuteSpeakerIcon muted={isTtsMuted} size={10} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default IslandCapsule;
