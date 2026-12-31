import { api } from './api';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export type PushSubscribeResult =
  | { ok: true; status: 'subscribed' | 'browser_only'; message: string }
  | { ok: false; status: 'unsupported' | 'denied' | 'error'; message: string };

export async function subscribeToPushNotifications(appointmentId?: string): Promise<PushSubscribeResult> {
  if (!isPushSupported()) {
    return {
      ok: false,
      status: 'unsupported',
      message: 'This browser does not support mobile push notifications.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      status: 'denied',
      message: 'Notification permission was denied. Enable notifications in browser settings.',
    };
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;

    const keyRes = await api.get('/push/public-key');
    const enabled: boolean = Boolean(keyRes.data?.data?.enabled);
    const publicKey: string = keyRes.data?.data?.publicKey || '';

    if (!enabled || !publicKey) {
      return {
        ok: true,
        status: 'browser_only',
        message: 'In-app & open-tab alerts enabled. Add VAPID keys on backend for closed-tab mobile push.',
      };
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    await api.post('/push/subscribe', {
      subscription: subscription.toJSON(),
      ...(appointmentId ? { appointmentId } : {}),
    });

    return {
      ok: true,
      status: 'subscribed',
      message: 'Mobile push alerts enabled! You will be alerted even when the tab is closed.',
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      message: err instanceof Error ? err.message : 'Failed to enable mobile push notifications.',
    };
  }
}
