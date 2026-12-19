import { buildPushPayload, type VapidKeys } from '@block65/webcrypto-web-push'

export interface Env {
  SUBSCRIPTIONS: KVNamespace
  VAPID_PUBLIC_KEY: string
  VAPID_PRIVATE_KEY: string
  VAPID_SUBJECT: string
}

interface StoredSubscription {
  subscription: PushSubscriptionJSON
  zoneCode: string
  prayers: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', boolean>
  reminderMinutes?: number
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }

    const url = new URL(request.url)

    if (request.method === 'POST' && url.pathname === '/subscribe') {
      const body = (await request.json()) as StoredSubscription
      if (!body.subscription?.endpoint) {
        return new Response('Invalid subscription', { status: 400, headers: CORS_HEADERS })
      }
      const key = await hashEndpoint(body.subscription.endpoint)
      await env.SUBSCRIPTIONS.put(key, JSON.stringify(body))
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      })
    }

    if (request.method === 'POST' && url.pathname === '/unsubscribe') {
      const body = (await request.json()) as { endpoint?: string }
      if (!body.endpoint) {
        return new Response('Missing endpoint', { status: 400, headers: CORS_HEADERS })
      }
      const key = await hashEndpoint(body.endpoint)
      await env.SUBSCRIPTIONS.delete(key)
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      })
    }

    return new Response('Not found', { status: 404, headers: CORS_HEADERS })
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runSchedule(env))
  },
}

type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

const PRAYERS: Array<{ key: PrayerKey; label: string }> = [
  { key: 'fajr', label: 'Subuh (Fajr)' },
  { key: 'dhuhr', label: 'Zohor (Dhuhr)' },
  { key: 'asr', label: 'Asar (Asr)' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isyak (Isha)' },
]

function toMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

async function runSchedule(env: Env): Promise<void> {
  // Current time in Malaysia (UTC+8)
  const myt = new Date(Date.now() + 8 * 60 * 60 * 1000)
  const nowMinutes = myt.getUTCHours() * 60 + myt.getUTCMinutes()
  const dateKey = myt.toISOString().slice(0, 10) // YYYY-MM-DD in MYT

  // One e-Solat fetch per zone per run, shared across subscribers
  const zoneTimes = new Map<string, Promise<Record<string, string> | null>>()
  const getZoneTimes = (zone: string) => {
    let p = zoneTimes.get(zone)
    if (!p) {
      p = fetchZoneTimes(zone)
      zoneTimes.set(zone, p)
    }
    return p
  }

  const vapid = {
    subject: env.VAPID_SUBJECT,
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
  }

  let cursor: string | undefined
  do {
    const list = await env.SUBSCRIPTIONS.list({ cursor })
    cursor = list.list_complete ? undefined : list.cursor

    await Promise.all(
      list.keys.map(async (key) => {
        const raw = await env.SUBSCRIPTIONS.get(key.name)
        if (!raw) return
        const record = JSON.parse(raw) as StoredSubscription
        const today = await getZoneTimes(record.zoneCode)
        if (!today) return

        const reminder = Math.max(0, record.reminderMinutes ?? 0)
        for (const p of PRAYERS) {
          if (!record.prayers?.[p.key]) continue
          const time = today[p.key]?.slice(0, 5) ?? ''
          const prayerMinutes = toMinutes(time)
          if (prayerMinutes === null || prayerMinutes - reminder !== nowMinutes) continue

          const body =
            reminder > 0
              ? `${p.label} in ${reminder} minutes (${time}) for ${record.zoneCode}.`
              : `It is now ${p.label} time (${time}) for ${record.zoneCode}.`

          const status = await sendWebPush(
            record.subscription,
            { title: `Haqq — ${p.label}`, body, tag: `haqq-${p.key}-${dateKey}`, url: '/Haqq/' },
            vapid,
          )
          if (status === 404 || status === 410) {
            // Subscription expired or was revoked by the browser
            await env.SUBSCRIPTIONS.delete(key.name)
            return
          }
          if (status >= 400) {
            console.error(`Push failed (${status}) for ${record.zoneCode}/${p.key}`)
          }
        }
      }),
    )
  } while (cursor)
}

async function fetchZoneTimes(zone: string): Promise<Record<string, string> | null> {
  try {
    const res = await fetch(
      `https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat&period=today&zone=${encodeURIComponent(zone)}`,
    )
    if (!res.ok) return null
    const data = (await res.json()) as { prayerTime?: Array<Record<string, string>> }
    return data.prayerTime?.[0] ?? null
  } catch {
    return null
  }
}

async function hashEndpoint(endpoint: string): Promise<string> {
  const data = new TextEncoder().encode(endpoint)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/** Sends a VAPID-signed, aes128gcm-encrypted Web Push message. Returns the push service HTTP status. */
async function sendWebPush(
  subscription: PushSubscriptionJSON,
  payload: Record<string, string>,
  vapid: VapidKeys,
): Promise<number> {
  const { endpoint, keys } = subscription
  if (!endpoint || !keys?.p256dh || !keys?.auth) return 410

  const request = await buildPushPayload(
    { data: payload, options: { ttl: 600, urgency: 'high' } },
    {
      endpoint,
      expirationTime: subscription.expirationTime ?? null,
      keys: { p256dh: keys.p256dh, auth: keys.auth },
    },
    vapid,
  )
  const res = await fetch(endpoint, request)
  return res.status
}
