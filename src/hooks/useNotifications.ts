import { useCallback, useEffect, useRef, useState } from "react";
import { NavTab } from "../components/layout/Sidebar";
import { playNotificationDing } from "../utils/notificationSound";
import { PRODUCTIVITY_SYNC_EVENT } from "../utils/productivitySync";

const API_BASE = "http://127.0.0.1:8000";

export type NotificationKind = "reminder" | "timer" | "system";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  refId: string;
  actionTab: "assistant" | "focus" | "tasks" | "calendar";
  bypassDnd: boolean;
  isRead: boolean;
  createdAt: number;
}

interface SseNotificationEvent {
  type: "notification";
  notification: AppNotification;
  dndEnabled: boolean;
}

export const useNotifications = (onNavigateTab: (tab: NavTab) => void) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [dndEnabled, setDndEnabled] = useState<boolean>(false);
  const [toasts, setToasts] = useState<AppNotification[]>([]);
  const [isPanelOpen, setIsPanelOpen] = useState<boolean>(false);

  const toastTimersRef = useRef<Record<string, number>>({});
  const seenIdsRef = useRef<Set<string>>(new Set());

  const applyListPayload = useCallback(
    (data: { notifications?: AppNotification[]; unreadCount?: number; dndEnabled?: boolean }) => {
      if (Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
        for (const item of data.notifications) seenIdsRef.current.add(item.id);
      }
      if (typeof data.unreadCount === "number") setUnreadCount(data.unreadCount);
      if (typeof data.dndEnabled === "boolean") setDndEnabled(data.dndEnabled);
    },
    []
  );

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/notifications`);
      if (res.ok) {
        applyListPayload(await res.json());
      }
    } catch (err) {
      console.warn("[useNotifications] Initial fetch failed:", err);
    }
  }, [applyListPayload]);

  const dismissToast = useCallback((id: string) => {
    if (toastTimersRef.current[id]) {
      window.clearTimeout(toastTimersRef.current[id]);
      delete toastTimersRef.current[id];
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (notif: AppNotification) => {
      setToasts((prev) => [notif, ...prev.filter((t) => t.id !== notif.id)].slice(0, 3));
      if (toastTimersRef.current[notif.id]) {
        window.clearTimeout(toastTimersRef.current[notif.id]);
      }
      toastTimersRef.current[notif.id] = window.setTimeout(() => {
        dismissToast(notif.id);
      }, 6500);
    },
    [dismissToast]
  );

  const handleIncomingNotification = useCallback(
    (notif: AppNotification, nextDnd: boolean) => {
      const alreadySeen = seenIdsRef.current.has(notif.id);
      seenIdsRef.current.add(notif.id);

      setDndEnabled(nextDnd);
      if (!alreadySeen) {
        setNotifications((prev) => [notif, ...prev.filter((n) => n.id !== notif.id)].slice(0, 40));
        if (!notif.isRead) {
          setUnreadCount((c) => c + 1);
        }
      }

      if (notif.kind === "timer" || notif.kind === "reminder") {
        window.dispatchEvent(new CustomEvent(PRODUCTIVITY_SYNC_EVENT));
      }

      if (!alreadySeen && (!nextDnd || notif.bypassDnd)) {
        showToast(notif);
        if (notif.kind === "reminder" || notif.kind === "timer") {
          playNotificationDing();
        }
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchNotifications();
    const es = new EventSource(`${API_BASE}/notifications/stream`);

    es.addEventListener("connected", (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data);
        if (typeof data.unreadCount === "number") setUnreadCount(data.unreadCount);
        if (typeof data.dndEnabled === "boolean") setDndEnabled(data.dndEnabled);
      } catch {
        // ignore malformed handshake
      }
    });

    es.addEventListener("notification", (evt) => {
      try {
        const payload: SseNotificationEvent = JSON.parse((evt as MessageEvent).data);
        if (payload?.notification) {
          handleIncomingNotification(payload.notification, Boolean(payload.dndEnabled));
        }
      } catch (err) {
        console.warn("[useNotifications] SSE parse error:", err);
      }
    });

    return () => {
      es.close();
      Object.values(toastTimersRef.current).forEach((tid) => window.clearTimeout(tid));
      toastTimersRef.current = {};
    };
  }, [fetchNotifications, handleIncomingNotification]);

  const toggleDnd = useCallback(async () => {
    const next = !dndEnabled;
    try {
      const res = await fetch(`${API_BASE}/notifications/dnd`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      if (res.ok) {
        const data = await res.json();
        applyListPayload(data);
        if (data.notification && !seenIdsRef.current.has(data.notification.id)) {
          seenIdsRef.current.add(data.notification.id);
          showToast(data.notification);
        }
      }
    } catch (err) {
      console.warn("[useNotifications] DND toggle failed:", err);
    }
  }, [dndEnabled, applyListPayload, showToast]);

  const markRead = useCallback(
    async (id: string) => {
      try {
        const res = await fetch(`${API_BASE}/notifications/${encodeURIComponent(id)}/read`, {
          method: "POST",
        });
        if (res.ok) applyListPayload(await res.json());
      } catch (err) {
        console.warn("[useNotifications] Mark read failed:", err);
      }
    },
    [applyListPayload]
  );

  const markAllRead = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/notifications/read-all`, { method: "POST" });
      if (res.ok) applyListPayload(await res.json());
    } catch (err) {
      console.warn("[useNotifications] Mark all read failed:", err);
    }
  }, [applyListPayload]);

  const dismissNotification = useCallback(
    async (id: string) => {
      dismissToast(id);
      try {
        const res = await fetch(`${API_BASE}/notifications/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        if (res.ok) applyListPayload(await res.json());
      } catch (err) {
        console.warn("[useNotifications] Delete failed:", err);
      }
    },
    [applyListPayload, dismissToast]
  );

  const clearAll = useCallback(async () => {
    setToasts([]);
    try {
      const res = await fetch(`${API_BASE}/notifications`, { method: "DELETE" });
      if (res.ok) applyListPayload(await res.json());
    } catch (err) {
      console.warn("[useNotifications] Clear all failed:", err);
    }
  }, [applyListPayload]);

  const openNotification = useCallback(
    async (notif: AppNotification) => {
      dismissToast(notif.id);
      setIsPanelOpen(false);
      onNavigateTab(notif.actionTab as NavTab);
      if (!notif.isRead) {
        await markRead(notif.id);
      }
    },
    [dismissToast, markRead, onNavigateTab]
  );

  const completeReminderTask = useCallback(
    async (notif: AppNotification) => {
      if (!notif.refId) return;
      dismissToast(notif.id);
      try {
        await fetch(`${API_BASE}/tasks/${encodeURIComponent(notif.refId)}/toggle`, {
          method: "POST",
        });
        window.dispatchEvent(new CustomEvent(PRODUCTIVITY_SYNC_EVENT));
        await markRead(notif.id);
      } catch (err) {
        console.warn("[useNotifications] Complete task failed:", err);
      }
    },
    [dismissToast, markRead]
  );

  return {
    notifications,
    unreadCount,
    dndEnabled,
    toasts,
    isPanelOpen,
    setIsPanelOpen,
    togglePanel: () => setIsPanelOpen((prev) => !prev),
    toggleDnd,
    markRead,
    markAllRead,
    dismissNotification,
    clearAll,
    dismissToast,
    openNotification,
    completeReminderTask,
  };
};
