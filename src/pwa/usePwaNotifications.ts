import { useCallback, useEffect, useRef, useState } from 'react';
import type { WorkshopZone } from '../workshop/KitchenWorkshopScene';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export interface EmberwardNotificationPayload {
  title: string;
  body: string;
  zone?: WorkshopZone;
  alertType?: string;
  openBioLab?: boolean;
  tag?: string;
  requireInteraction?: boolean;
}

export interface NotificationDeepLink {
  zone: WorkshopZone;
  alertType: string | null;
  openBioLab: boolean;
}

export type NotificationPermissionState = NotificationPermission | 'unsupported';

const PUSH_META_STORAGE_KEY = 'emberward_pwa_push_meta_v1';
const INSTALL_BANNER_DISMISSED_KEY = 'emberward_pwa_banner_dismissed_v1';

interface StoredPushMeta {
  alertsOptedIn: boolean;
  subscriptionEndpoint: string | null;
  updatedAtMs: number;
}

function detectIosSafari(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isAppleMobile =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1);
  return isAppleMobile;
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean(nav.standalone)
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function isValidZone(value: string | null | undefined): value is WorkshopZone {
  return (
    value === 'kitchen' ||
    value === 'garden' ||
    value === 'compost' ||
    value === 'solar' ||
    value === 'biolab'
  );
}

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

export function registerEmberwardServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve(null);
  }
  if (swRegistrationPromise) return swRegistrationPromise;

  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const swUrl = `${normalizedBase}sw.js`;

  swRegistrationPromise = navigator.serviceWorker
    .register(swUrl, { scope: normalizedBase })
    .then((registration) => {
      return registration;
    })
    .catch((err) => {
      console.warn('Emberward Service Worker registration skipped:', err);
      swRegistrationPromise = null;
      return null;
    });

  return swRegistrationPromise;
}

function loadStoredPushMeta(): StoredPushMeta | null {
  try {
    const raw = window.localStorage.getItem(PUSH_META_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredPushMeta;
  } catch {
    return null;
  }
}

function saveStoredPushMeta(meta: StoredPushMeta): void {
  try {
    window.localStorage.setItem(PUSH_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

export function loadInstallBannerDismissed(): boolean {
  try {
    return window.localStorage.getItem(INSTALL_BANNER_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveInstallBannerDismissed(dismissed: boolean): void {
  try {
    if (dismissed) {
      window.localStorage.setItem(INSTALL_BANNER_DISMISSED_KEY, '1');
    } else {
      window.localStorage.removeItem(INSTALL_BANNER_DISMISSED_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function parseInitialNotificationDeepLink(): NotificationDeepLink | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const zoneParam = params.get('zone');
    const alertType = params.get('alertType');
    const openBioLab = params.get('openBioLab') === '1';
    if (!zoneParam && !openBioLab && !alertType) return null;
    return {
      zone: isValidZone(zoneParam) ? zoneParam : openBioLab ? 'biolab' : 'garden',
      alertType,
      openBioLab,
    };
  } catch {
    return null;
  }
}

export function usePwaNotifications(options?: {
  onNotificationNavigate?: (link: NotificationDeepLink) => void;
}) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectStandalone());
  const [isIos] = useState<boolean>(() => detectIosSafari());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [permission, setPermission] = useState<NotificationPermissionState>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [pushReady, setPushReady] = useState<boolean>(() =>
    Boolean(loadStoredPushMeta()?.alertsOptedIn)
  );
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null);

  const navigateCallbackRef = useRef(options?.onNotificationNavigate);
  navigateCallbackRef.current = options?.onNotificationNavigate;

  useEffect(() => {
    let active = true;
    void registerEmberwardServiceWorker().then((reg) => {
      if (active && reg) {
        setSwRegistration(reg);
      }
    });

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      setIsStandalone(event.matches || detectStandalone());
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    mediaQuery.addEventListener('change', handleDisplayModeChange);

    return () => {
      active = false;
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      mediaQuery.removeEventListener('change', handleDisplayModeChange);
    };
  }, []);

  // Listen for Service Worker notification click messages while app is running
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'EMBERWARD_NOTIFICATION_CLICK') {
        const zone: WorkshopZone = isValidZone(data.zone) ? data.zone : 'garden';
        navigateCallbackRef.current?.({
          zone,
          alertType: typeof data.alertType === 'string' ? data.alertType : null,
          openBioLab: Boolean(data.openBioLab),
        });
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, []);

  /**
   * Subscribes to Web Push via PushManager when a VAPID public key is configured,
   * and marks local alert scheduling active.
   *
   * Backend Integration Points for Background Lock-Screen Pushes:
   * 1. Web Push / VAPID: Set VITE_WEB_PUSH_VAPID_PUBLIC_KEY and POST `subscription.toJSON()`
   *    to your push server (or Firebase Cloud Function / Supabase Edge Function) to send pushes
   *    during the 15:00-19:00 Crisis Window or crop harvest completion.
   * 2. Firebase Cloud Messaging (FCM): Call `getToken(getMessaging(app), { serviceWorkerRegistration, vapidKey })`
   *    using the registered `/sw.js` above and store the token per farmerKey.
   */
  const ensurePushSubscription = useCallback(
    async (existingReg?: ServiceWorkerRegistration | null): Promise<PushSubscriptionJSON | null> => {
      const reg =
        existingReg ??
        swRegistration ??
        (await registerEmberwardServiceWorker());
      if (!reg) return null;

      let subscriptionJson: PushSubscriptionJSON | null = null;
      const vapidKey = import.meta.env.VITE_WEB_PUSH_VAPID_PUBLIC_KEY?.trim();

      if ('pushManager' in reg && vapidKey) {
        try {
          const existingSub = await reg.pushManager.getSubscription();
          const sub =
            existingSub ??
            (await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(vapidKey),
            }));
          subscriptionJson = sub.toJSON();
          // Example backend registration hook:
          // await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(subscriptionJson) });
        } catch (err) {
          console.warn('Web Push subscription setup skipped:', err);
        }
      }

      saveStoredPushMeta({
        alertsOptedIn: true,
        subscriptionEndpoint: subscriptionJson?.endpoint ?? null,
        updatedAtMs: Date.now(),
      });
      setPushReady(true);
      return subscriptionJson;
    },
    [swRegistration]
  );

  const requestNotificationPermission = useCallback(async (): Promise<NotificationPermissionState> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported';
    }

    let current: NotificationPermission = Notification.permission;
    if (current === 'default') {
      try {
        current = await Notification.requestPermission();
      } catch {
        current = Notification.permission;
      }
    }
    setPermission(current);

    if (current === 'granted') {
      await ensurePushSubscription();
    }
    return current;
  }, [ensurePushSubscription]);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return choice.outcome;
    } catch {
      return 'dismissed';
    }
  }, [deferredPrompt]);

  const showSystemNotification = useCallback(
    async (payload: EmberwardNotificationPayload): Promise<boolean> => {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        return false;
      }

      const currentPerm = Notification.permission;
      setPermission(currentPerm);
      if (currentPerm !== 'granted') {
        return false;
      }

      const baseUrl = import.meta.env.BASE_URL || '/';
      const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
      const zone = payload.zone ?? 'biolab';
      const targetUrl = `${normalizedBase}?zone=${encodeURIComponent(zone)}${
        payload.alertType ? `&alertType=${encodeURIComponent(payload.alertType)}` : ''
      }${payload.openBioLab ? '&openBioLab=1' : ''}`;

      const notifOptions: NotificationOptions & {
        renotify?: boolean;
        vibrate?: number[];
      } = {
        body: payload.body,
        icon: `${normalizedBase}pwa-192x192.png`,
        badge: `${normalizedBase}pwa-192x192.png`,
        tag: payload.tag ?? 'emberward-alert',
        renotify: true,
        requireInteraction: Boolean(payload.requireInteraction),
        vibrate: [180, 80, 180],
        data: {
          zone,
          alertType: payload.alertType ?? null,
          openBioLab: Boolean(payload.openBioLab),
          url: targetUrl,
        },
      };

      try {
        const reg =
          swRegistration ??
          (await registerEmberwardServiceWorker()) ??
          ('serviceWorker' in navigator ? await navigator.serviceWorker.ready.catch(() => null) : null);

        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(payload.title, notifOptions);
          return true;
        }

        const activeWorker = (reg as ServiceWorkerRegistration | null)?.active;
        if (activeWorker) {
          activeWorker.postMessage({
            type: 'EMBERWARD_SHOW_NOTIFICATION',
            payload: { ...payload, url: targetUrl },
          });
          return true;
        }
      } catch (err) {
        console.warn('ServiceWorker showNotification failed, falling back:', err);
      }

      try {
        const direct = new Notification(payload.title, notifOptions);
        direct.onclick = () => {
          window.focus();
          navigateCallbackRef.current?.({
            zone,
            alertType: payload.alertType ?? null,
            openBioLab: Boolean(payload.openBioLab),
          });
          direct.close();
        };
        return true;
      } catch {
        return false;
      }
    },
    [swRegistration]
  );

  return {
    canPromptInstall: Boolean(deferredPrompt) && !isStandalone,
    isStandalone,
    isIos,
    isOnline,
    notificationPermission: permission,
    pushReady,
    promptInstall,
    requestNotificationPermission,
    ensurePushSubscription,
    showSystemNotification,
  };
}
