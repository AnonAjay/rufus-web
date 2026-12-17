/** Single shared Web Audio API chime for Rufus in-app reminder and timer notifications (cross-window deduped). */

const DING_LOCK_KEY = "rufus_last_ding_at";

export function playNotificationDing(): void {
  try {
    const now = Date.now();
    const prev = Number(localStorage.getItem(DING_LOCK_KEY) || "0");
    if (now - prev < 900) {
      return;
    }
    localStorage.setItem(DING_LOCK_KEY, String(now));
  } catch {
    // localStorage unavailable; proceed safely
  }

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const audioCtx = new AudioCtx();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
    osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.22, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.65);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.65);
    osc.onended = () => {
      audioCtx.close().catch(() => {});
    };
  } catch {
    // Web Audio API may be unavailable in restricted contexts
  }
}
