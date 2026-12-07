import type { PrayerNotificationPrefs } from './prayerService'

const PUSH_API_URL = import.meta.env.VITE_PUSH_API_URL as string | undefined
const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const outputArray = new Uint8Array(buffer)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export async function subscribeToPushNotifications(
  prefs: PrayerNotificationPrefs,
): Promise<{ ok: boolean; reason?: string }> {
  if (!isPushSupported()) {
    return { ok: false, reason: 'Notifications are not supported in this browser.' }
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    return { ok: false, reason: 'Notification permission was denied.' }
  }

  const registration = await navigator.serviceWorker.ready

  // If VAPID & Worker URL are configured, register true background Web Push
  if (VAPID_PUBLIC_KEY && PUSH_API_URL) {
    try {
      let subscription = await registration.pushManager.getSubscription()
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        })
      }

      const res = await fetch(`${PUSH_API_URL.replace(/\/$/, '')}/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: subscription.toJSON(),
          zoneCode: prefs.zoneCode,
          prayers: prefs.prayers,
          reminderMinutes: prefs.reminderMinutes,
        }),
      })

      if (!res.ok) {
        return { ok: false, reason: 'Failed to register push subscription with server.' }
      }
      return { ok: true }
    } catch {
      return { ok: false, reason: 'Network error while registering push subscription.' }
    }
  }

  // Fallback: permission granted for local in-app notifications
  return { ok: true }
}

export async function unsubscribeFromPushNotifications(): Promise<void> {
  if (!isPushSupported()) return
  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()
  if (subscription) {
    if (PUSH_API_URL) {
      try {
        await fetch(`${PUSH_API_URL.replace(/\/$/, '')}/unsubscribe`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        })
      } catch {
        // ignore network errors on unsubscribe
      }
    }
    await subscription.unsubscribe()
  }
}

export async function showLocalTestNotification(): Promise<void> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const registration = await navigator.serviceWorker.ready
  await registration.showNotification('Haqq — Azan Test', {
    body: 'Prayer notifications are active for your selected zone.',
    icon: '/Haqq/favicon.svg',
    tag: 'haqq-azan-test',
  })
}
