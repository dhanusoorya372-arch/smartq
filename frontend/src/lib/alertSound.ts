const STORAGE_KEY = 'smartq_alert_sound';
const recentAlerts = new Map<string, number>();

export function isAlertSoundEnabled(): boolean {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setAlertSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(enabled));
  } catch {
    // ignore storage failures
  }
}

export function shouldFireTokenAlert(appointmentId: string | undefined, stage: 'one_away' | 'your_turn'): boolean {
  if (!appointmentId) return true;
  const key = `${appointmentId}:${stage}`;
  const now = Date.now();
  const prev = recentAlerts.get(key);
  if (prev && now - prev < 15000) {
    return false;
  }
  recentAlerts.set(key, now);
  return true;
}

export function playTokenAlertChime(stage: 'one_away' | 'your_turn'): void {
  if (!isAlertSoundEnabled()) return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = stage === 'your_turn' ? [523.25, 659.25, 783.99] : [440, 554.37];
    const start = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start + idx * 0.16);
      gain.gain.setValueAtTime(0.001, start + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.14, start + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + idx * 0.16 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + idx * 0.16);
      osc.stop(start + idx * 0.16 + 0.38);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // autoplay or audio context blocked
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function showBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, tag: title });
  } catch {
    // ignore
  }
}
