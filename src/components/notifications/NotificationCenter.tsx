import React, { useEffect, useRef } from "react";
import { AppNotification } from "../../hooks/useNotifications";
import "./NotificationCenter.css";

export interface NotificationCenterProps {
  notifications: AppNotification[];
  unreadCount: number;
  dndEnabled: boolean;
  toasts: AppNotification[];
  isPanelOpen: boolean;
  onClosePanel: () => void;
  onOpenNotification: (notif: AppNotification) => void;
  onMarkAllRead: () => void;
  onDismissNotification: (id: string) => void;
  onClearAll: () => void;
  onDismissToast: (id: string) => void;
  onCompleteReminder: (notif: AppNotification) => void;
}

function formatRelativeTime(epochSec: number): string {
  const diff = Math.max(0, Math.floor(Date.now() / 1000 - epochSec));
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(epochSec * 1000).toLocaleDateString([], { month: "short", day: "numeric" });
}

function kindLabel(kind: AppNotification["kind"]): string {
  if (kind === "reminder") return "REMINDER";
  if (kind === "timer") return "FOCUS";
  return "SYSTEM";
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  notifications,
  unreadCount,
  dndEnabled,
  toasts,
  isPanelOpen,
  onClosePanel,
  onOpenNotification,
  onMarkAllRead,
  onDismissNotification,
  onClearAll,
  onDismissToast,
  onCompleteReminder,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isPanelOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClosePanel();
    };
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-notification-bell="true"]')) return;
      if (panelRef.current && !panelRef.current.contains(target)) {
        onClosePanel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousedown", handlePointerDown);
    };
  }, [isPanelOpen, onClosePanel]);

  return (
    <>
      {/* Popover Notification Bar */}
      {isPanelOpen && (
        <aside ref={panelRef} className="notif-popover-bar" role="dialog" aria-label="Notifications">
          <div className="notif-popover-header">
            <div className="notif-header-title-row">
              <span className="notif-header-title">Notifications</span>
              {unreadCount > 0 && <span className="notif-unread-pill">{unreadCount}</span>}
              {dndEnabled && <span className="notif-dnd-pill">DND</span>}
            </div>
            <div className="notif-header-actions">
              {unreadCount > 0 && (
                <button type="button" className="notif-hdr-btn" onClick={onMarkAllRead}>
                  Mark all read
                </button>
              )}
              {notifications.length > 0 && (
                <button type="button" className="notif-hdr-btn muted" onClick={onClearAll}>
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="notif-popover-list">
            {notifications.length === 0 ? (
              <div className="notif-empty-state">All caught up. Due reminders and timer alerts appear here.</div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`notif-item-card ${n.isRead ? "read" : "unread"} kind-${n.kind}`}
                  onClick={() => onOpenNotification(n)}
                >
                  <div className="notif-item-top">
                    <span className={`notif-kind-tag kind-${n.kind}`}>{kindLabel(n.kind)}</span>
                    <span className="notif-time-label">{formatRelativeTime(n.createdAt)}</span>
                  </div>
                  <div className="notif-item-title">{n.title}</div>
                  {n.body && <div className="notif-item-body">{n.body}</div>}
                  <div className="notif-item-actions" onClick={(e) => e.stopPropagation()}>
                    {n.kind === "reminder" && n.refId && (
                      <button
                        type="button"
                        className="notif-act-btn primary"
                        onClick={() => onCompleteReminder(n)}
                      >
                        Done
                      </button>
                    )}
                    <button
                      type="button"
                      className="notif-act-btn"
                      onClick={() => onDismissNotification(n.id)}
                      title="Dismiss"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      )}

      {/* Floating In-App Pop-up Toast Stack */}
      {!isPanelOpen && toasts.length > 0 && (
        <div className="notif-toast-stack" aria-live="polite">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`notif-toast-bar kind-${toast.kind}`}
              onClick={() => onOpenNotification(toast)}
            >
              <div className="notif-toast-main">
                <div className="notif-toast-meta">
                  <span className={`notif-kind-tag kind-${toast.kind}`}>{kindLabel(toast.kind)}</span>
                  <span className="notif-toast-title">{toast.title}</span>
                </div>
                {toast.body && <div className="notif-toast-body">{toast.body}</div>}
              </div>
              <div className="notif-toast-btns" onClick={(e) => e.stopPropagation()}>
                {toast.kind === "reminder" && toast.refId && (
                  <button
                    type="button"
                    className="notif-act-btn primary"
                    onClick={() => onCompleteReminder(toast)}
                  >
                    Done
                  </button>
                )}
                <button
                  type="button"
                  className="notif-act-btn"
                  onClick={() => onDismissToast(toast.id)}
                  title="Close"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
};
