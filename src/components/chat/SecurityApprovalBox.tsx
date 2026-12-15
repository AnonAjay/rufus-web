import React, { useState, useEffect, useRef } from "react";
import "./SecurityApprovalBox.css";

export type ApprovalStatus = "pending" | "approved" | "denied";

export interface SecurityApprovalBoxProps {
  id?: string;
  task: string;
  risk: string;
  toolName?: string;
  editableText?: string;
  initialExpiresInSeconds?: number;
  initialStatus?: ApprovalStatus;
  onDecision?: (decision: "approved" | "denied" | "edited", details?: string) => void;
}

function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatHeaderTitle(task: string, editableText?: string): string {
  if (editableText !== undefined) {
    // Strip trailing `: 'message'` so header stays concise: `Send WhatsApp · Test (+91...)`
    const suffix = `: '${editableText}'`;
    const base = task.endsWith(suffix) ? task.slice(0, -suffix.length) : task;
    return base.replace("Send WhatsApp to ", "Send WhatsApp · ");
  }
  return task;
}

const ActionGlyph: React.FC<{ toolName?: string }> = ({ toolName }) => {
  if (toolName === "system_power") {
    return (
      <svg className="sec-glyph danger" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M8 2v5" strokeLinecap="round" />
        <path d="M4.8 4.2a5.2 5.2 0 1 0 6.4 0" strokeLinecap="round" />
      </svg>
    );
  }
  if (toolName === "lock_workstation") {
    return (
      <svg className="sec-glyph" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
        <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="sec-glyph" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M13.5 2.5 7 9" strokeLinecap="round" />
      <path d="M13.5 2.5 9.5 13.5 7 9 2.5 6.5 13.5 2.5Z" strokeLinejoin="round" />
    </svg>
  );
};

export const SecurityApprovalBox: React.FC<SecurityApprovalBoxProps> = ({
  task,
  risk,
  toolName,
  editableText,
  initialExpiresInSeconds = 300,
  initialStatus = "pending",
  onDecision,
}) => {
  const [status, setStatus] = useState<ApprovalStatus>(initialStatus);
  const [timeLeft, setTimeLeft] = useState<number>(initialExpiresInSeconds);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editedBody, setEditedBody] = useState<string>(editableText ?? "");
  const [timestamp, setTimestamp] = useState<string>("");
  const expiresAtRef = useRef<number>(Date.now() + initialExpiresInSeconds * 1000);

  useEffect(() => {
    setStatus(initialStatus);
  }, [initialStatus]);

  useEffect(() => {
    setEditedBody(editableText ?? "");
  }, [editableText]);

  useEffect(() => {
    if (status !== "pending") return;
    expiresAtRef.current = Date.now() + initialExpiresInSeconds * 1000;
    setTimeLeft(initialExpiresInSeconds);
  }, [initialExpiresInSeconds, status]);

  useEffect(() => {
    if (status !== "pending") return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((expiresAtRef.current - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining <= 0) {
        handleDeny("Expired (Timeout)");
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [status]);

  const handleApprove = () => {
    if (status !== "pending") return;
    setTimestamp(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    setStatus("approved");
    onDecision?.("approved", editableText !== undefined ? editedBody : task);
  };

  const handleDeny = (reason?: string) => {
    if (status !== "pending") return;
    setTimestamp(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    setStatus("denied");
    onDecision?.("denied", reason || "Denied by Pilot");
  };

  const handleSaveEdit = () => {
    setIsEditing(false);
    onDecision?.("edited", editedBody);
  };

  const headerTitle = formatHeaderTitle(task, editableText);
  const isDestructive = toolName === "system_power";

  // State 2: Quiet borderless sealed line
  if (status === "approved" || status === "denied") {
    const isApproved = status === "approved";
    const summaryText =
      editableText !== undefined ? `${headerTitle} — "${editedBody}"` : headerTitle;
    return (
      <div className={`sec-sealed-row ${isApproved ? "approved" : "denied"}`}>
        <div className="sec-sealed-left">
          <span className="sec-sealed-mark">{isApproved ? "✓" : "✕"}</span>
          <span className="sec-sealed-label">{isApproved ? "Authorized" : "Cancelled"}</span>
          <span className="sec-sealed-detail">{summaryText}</span>
        </div>
        {timestamp && <span className="sec-sealed-time">{timestamp}</span>}
      </div>
    );
  }

  // State 1: Clean flat section inside ChatBubble
  return (
    <div className="sec-inline-panel">
      <div className="sec-inline-header">
        <div className="sec-inline-title-wrap">
          <ActionGlyph toolName={toolName} />
          <span className="sec-inline-title">{headerTitle}</span>
        </div>
        <span className={`sec-inline-timer ${timeLeft <= 30 ? "urgent" : ""}`}>
          {formatCountdown(timeLeft)}
        </span>
      </div>

      {editableText !== undefined ? (
        isEditing ? (
          <input
            type="text"
            className="sec-inline-input"
            value={editedBody}
            onChange={(e) => setEditedBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSaveEdit();
              if (e.key === "Escape") setIsEditing(false);
            }}
            autoFocus
          />
        ) : (
          <p className="sec-inline-preview">“{editedBody}”</p>
        )
      ) : (
        <p className="sec-inline-risk">{risk}</p>
      )}

      <div className="sec-inline-actions">
        {isEditing ? (
          <>
            <button type="button" className="sec-btn sec-btn-ghost" onClick={() => setIsEditing(false)}>
              Cancel
            </button>
            <button type="button" className="sec-btn sec-btn-primary" onClick={handleSaveEdit}>
              Save Draft
            </button>
          </>
        ) : (
          <>
            {editableText !== undefined && (
              <button type="button" className="sec-btn sec-btn-ghost" onClick={() => setIsEditing(true)}>
                Edit
              </button>
            )}
            <button type="button" className="sec-btn sec-btn-muted" onClick={() => handleDeny("Rejected by Pilot")}>
              Cancel
            </button>
            <button
              type="button"
              className={`sec-btn ${isDestructive ? "sec-btn-danger" : "sec-btn-primary"}`}
              onClick={handleApprove}
            >
              {editableText !== undefined ? "Send" : "Confirm"}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
