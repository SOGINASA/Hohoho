import { http } from '../../api';
import { env } from '../../config';

/**
 * Пуш-уведомления устройства.
 *  - Браузер: Web Push через /sw.js и ключ VAPID с сервера.
 *  - Приложение Android (WebView): Web Push там не работает, поэтому уведомления показывает само
 *    приложение. Оно получает refresh token через мост window.HohohoAndroid и проверяет новое в фоне.
 */

export type PushState =
  /** Браузер не умеет или пуш выключен на сервере */
  | 'unsupported'
  /** iPhone/iPad: пуш работает только у сайта, добавленного на экран «Домой» */
  | 'needs-install'
  | 'denied'
  | 'off'
  | 'on';

interface AndroidBridge {
  pushState?: () => string;
  enablePush?: (refreshToken: string) => void;
  disablePush?: () => void;
  /** Выход из аккаунта: забыть токен, но помнить, что человек хотел уведомления */
  signedOut?: () => void;
  /** Показать проверочное уведомление прямо на телефоне */
  testPush?: () => boolean;
}

declare global {
  interface Window {
    HohohoAndroid?: AndroidBridge;
  }
}

const SW_URL = '/sw.js';
/** Ответ приложения Android после системного запроса разрешения */
export const ANDROID_PUSH_EVENT = 'hohoho-push-state';

const android = (): AndroidBridge | null =>
  typeof window !== 'undefined' && typeof window.HohohoAndroid?.enablePush === 'function'
    ? window.HohohoAndroid
    : null;

const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const browserSupports = () =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window &&
  window.isSecureContext;

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = (value + '='.repeat((4 - (value.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

let publicKey: Promise<string | null> | null = null;
function serverKey(): Promise<string | null> {
  publicKey ??= http<{ web_public_key: string | null }>('/push/config')
    .then((config) => config.web_public_key)
    .catch(() => {
      publicKey = null;
      return null;
    });
  return publicKey;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration(SW_URL);
  return (await registration?.pushManager.getSubscription()) ?? null;
}

function sendSubscription(subscription: PushSubscription) {
  const json = subscription.toJSON();
  return http('/push/subscriptions', {
    method: 'POST',
    body: { platform: 'web', endpoint: json.endpoint, keys: json.keys },
  });
}

export async function pushState(): Promise<PushState> {
  const bridge = android();
  if (bridge) {
    const state = bridge.pushState?.() ?? 'off';
    return state === 'on' || state === 'denied' ? state : 'off';
  }
  // Моки занимают корневую область service worker — настоящий пуш только с бэкендом
  if (env.useMocks) return 'unsupported';
  if (!browserSupports()) return isIos() && !isStandalone() ? 'needs-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (!(await serverKey())) return 'unsupported';
  if (Notification.permission !== 'granted') return 'off';
  return (await currentSubscription()) ? 'on' : 'off';
}

/**
 * Включить пуш. Вызывать только из обработчика нажатия: браузеры показывают запрос
 * разрешения лишь в ответ на действие человека.
 */
export async function enablePush(refreshToken: string | null): Promise<PushState> {
  const bridge = android();
  if (bridge) {
    if (!refreshToken) return 'off';
    return new Promise((resolve) => {
      const done = (event: Event) => {
        window.removeEventListener(ANDROID_PUSH_EVENT, done);
        const state = (event as CustomEvent<string>).detail;
        resolve(state === 'on' || state === 'denied' ? state : 'off');
      };
      window.addEventListener(ANDROID_PUSH_EVENT, done);
      bridge.enablePush!(refreshToken);
    });
  }
  const permission = await Notification.requestPermission();
  if (permission === 'denied') return 'denied';
  if (permission !== 'granted') return 'off';
  const key = await serverKey();
  if (!key) return 'unsupported';
  const registration = await navigator.serviceWorker.register(SW_URL, { scope: '/' });
  await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToBytes(key),
    }));
  await sendSubscription(subscription);
  return 'on';
}

/** Выключить на этом устройстве: подписка удаляется и в браузере, и на сервере */
export async function disablePush(): Promise<PushState> {
  const bridge = android();
  if (bridge) {
    bridge.disablePush?.();
    return 'off';
  }
  const subscription = await currentSubscription();
  if (subscription) {
    await http('/push/subscriptions', { method: 'DELETE', body: { endpoint: subscription.endpoint } }).catch(
      () => undefined,
    );
    await subscription.unsubscribe().catch(() => false);
  }
  return 'off';
}

/**
 * Разрешение уже дано — тихо напоминаем серверу о подписке. Так она переходит к тому,
 * кто сейчас вошёл в этом браузере, и восстанавливается, если браузер её обновил.
 */
export async function resyncPush(refreshToken: string | null): Promise<void> {
  const bridge = android();
  if (bridge) {
    if (refreshToken && bridge.pushState?.() === 'on') bridge.enablePush!(refreshToken);
    return;
  }
  if (env.useMocks || !browserSupports() || Notification.permission !== 'granted') return;
  const subscription = await currentSubscription();
  if (subscription) await sendSubscription(subscription).catch(() => undefined);
}

/** При выходе устройство перестаёт получать чужие уведомления */
export async function forgetPushDevice(): Promise<void> {
  try {
    const bridge = android();
    if (bridge) {
      bridge.signedOut?.();
      return;
    }
    if (env.useMocks || !browserSupports()) return;
    const subscription = await currentSubscription();
    if (!subscription) return;
    await http('/push/subscriptions', { method: 'DELETE', body: { endpoint: subscription.endpoint } }).catch(
      () => undefined,
    );
  } catch {
    /* выход не должен ломаться из-за пуша */
  }
}

export function sendTestPush(): Promise<{ delivered: number }> {
  const bridge = android();
  if (bridge?.testPush) return Promise.resolve({ delivered: bridge.testPush() ? 1 : 0 });
  return http<{ delivered: number }>('/push/test', { method: 'POST' });
}
