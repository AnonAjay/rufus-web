import React from "react";
import { ChatMessage } from "../../types/agent";
import { SecurityApprovalBox } from "./SecurityApprovalBox";
import { RufusEyesLogo } from "../layout/TitleBarIcons";
import { MarkdownRenderer } from "../markdown/MarkdownRenderer";
import "./ChatBubble.css";

export interface ChatBubbleProps {
  message: ChatMessage;
  isLatest?: boolean;
  isTtsMuted?: boolean;
  onToggleTtsMute?: () => void;
  onApprovalDecision?: (
    messageId: string,
    decision: "approved" | "denied" | "edited",
    details?: string
  ) => void;
}

export const ChatBubble: React.FC<ChatBubbleProps> = ({
  message,
  isLatest = false,
  isTtsMuted = false,
  onToggleTtsMute,
  onApprovalDecision,
}) => {
  const isUser = message.sender === "user";

  if (isUser) {
    return (
      <div className="chat-row user-row">
        <div className="user-bubble-container">
          <div className="user-bubble-header">
            <span className="user-sender-label">Pilot</span>
            <span className="user-timestamp">{message.timestamp}</span>
          </div>
          <div className="user-bubble-text">{message.text}</div>
        </div>
        <div className="user-avatar-badge" title="Pilot">
          <span className="user-avatar-glyph">👤</span>
        </div>
      </div>
    );
  }

  // Determine action tag (natural language summary of executed tools or conversational speech)
  const actionText =
    message.actions && message.actions.length > 0
      ? message.actions.join(", ")
      : "Conversational Dialogue";

  // Determine confidence percentage from Laya decision engine
  const confidenceText =
    message.confidence !== undefined
      ? `${(message.confidence * 100).toFixed(1)}%`
      : message.accuracy || "—";

  return (
    <div className="chat-row rufus-row">
      {/* Left Column: Rufus Logo & Barely Visible Timestamp Beneath */}
      <div className="rufus-left-col">
        <div className="rufus-dialog-logo" title="Rufus System Core">
          <RufusEyesLogo size={14} glow={isLatest} animated={isLatest} />
        </div>
        <span className="rufus-logo-time" title="Response Generation Time">
          {message.timestamp}
        </span>
      </div>

      {/* Main Rufus Dialog Box */}
      <div className="rufus-dialog-box">
        {/* Top Header: Right-aligned Action + TTS Mute Toggle */}
        <div className="rufus-dialog-top">
          <div className="rufus-dialog-name">Rufus</div>
          <div className="rufus-dialog-top-controls">
            {onToggleTtsMute && (
              <button
                type="button"
                className={`rufus-bubble-mute-btn ${isTtsMuted ? "muted" : ""}`}
                onClick={onToggleTtsMute}
                title={isTtsMuted ? "Unmute Rufus voice (TTS)" : "Mute Rufus voice (TTS)"}
                aria-label={isTtsMuted ? "Unmute Rufus voice" : "Mute Rufus voice"}
                aria-pressed={isTtsMuted}
              >
                {isTtsMuted ? (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                ) : (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                )}
              </button>
            )}
            <div className="rufus-dialog-action">
              <span className="action-prefix">action:</span>
              <span className="action-value">{actionText}</span>
            </div>
          </div>
        </div>

        {/* Response Body Text (hidden when structured HITL card replaces redundant 'authorize below' copy) */}
        {!message.authorization && (
          <div className="rufus-dialog-body">
            <MarkdownRenderer content={message.text} />
          </div>
        )}

        {/* Inline HITL Action Authorization */}
        {message.authorization && (
          <SecurityApprovalBox
            id={message.authorization.id}
            task={message.authorization.task}
            risk={message.authorization.risk}
            toolName={message.authorization.toolName}
            editableText={message.authorization.editableText}
            initialStatus={message.authorization.status}
            initialExpiresInSeconds={message.authorization.initialExpiresInSeconds}
            onDecision={(decision, details) =>
              onApprovalDecision?.(message.id, decision, details)
            }
          />
        )}

        {/* Bottom Footer: Super Small Barely Visible Confidence Text */}
        <div className="rufus-dialog-bottom">
          <div className="rufus-model-crumb">
            {message.modelUsed && <span>{message.modelUsed}</span>}
          </div>
          <div className="rufus-dialog-accuracy" title="Laya Intent Decision Confidence">
            <span className="accuracy-label">confidence:</span>
            <span className="accuracy-value">{confidenceText}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
