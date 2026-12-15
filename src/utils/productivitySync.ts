/** Shared event-driven synchronization helpers for Focus, Tasks, and Calendar views. */

export const PRODUCTIVITY_SYNC_EVENT = "rufus:productivity-sync";
export const AGENT_SYNC_CHANNEL = "rufus_agent_sync";

/**
 * Notify mounted productivity views when an agent turn mutated timers, tasks, or calendar state.
 */
export function emitProductivitySync(actions?: string[]): void {
  if (!actions || actions.length === 0) return;
  const touchedProductivity = actions.some((a) => /\b(timer|task|calendar)\b/i.test(a));
  if (!touchedProductivity) return;

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PRODUCTIVITY_SYNC_EVENT));
  }

  try {
    const channel = new BroadcastChannel(AGENT_SYNC_CHANNEL);
    channel.postMessage({ type: "PRODUCTIVITY_UPDATED" });
    channel.close();
  } catch {
    // BroadcastChannel may be unavailable in restricted contexts
  }
}

/**
 * Subscribe to cross-view productivity updates, window focus, and optional background refresh.
 */
export function subscribeProductivitySync(
  onSync: () => void,
  pollIntervalMs?: number
): () => void {
  const handleSync = () => {
    if (typeof document !== "undefined" && document.hidden) return;
    onSync();
  };

  window.addEventListener(PRODUCTIVITY_SYNC_EVENT, onSync);
  window.addEventListener("focus", handleSync);

  let channel: BroadcastChannel | null = null;
  try {
    channel = new BroadcastChannel(AGENT_SYNC_CHANNEL);
    channel.onmessage = (event) => {
      if (event.data?.type === "PRODUCTIVITY_UPDATED") {
        onSync();
      }
    };
  } catch {
    // BroadcastChannel fallback
  }

  const intervalId =
    pollIntervalMs && pollIntervalMs > 0
      ? window.setInterval(handleSync, pollIntervalMs)
      : null;

  return () => {
    window.removeEventListener(PRODUCTIVITY_SYNC_EVENT, onSync);
    window.removeEventListener("focus", handleSync);
    if (intervalId !== null) window.clearInterval(intervalId);
    channel?.close();
  };
}
