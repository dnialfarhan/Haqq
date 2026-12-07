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

  async scheduled(_event: ScheduledEvent, env: Env): Promise<void> {
    // Current time in Malaysia (UTC+8)
    const nowUtc = new Date()
    const myt = new Date(nowUtc.getTime() + 8 * 60 * 60 * 1000)
    const hhmm = `${String(myt.getUTCHours()).padStart(2, '0')}:${String(myt.getUTCMinutes()).padStart(2, '0')}`

    const list = await env.SUBSCRIPTIONS.list()
    for (const key of list.keys) {
      const raw = await env.SUBSCRIPTIONS.get(key.name)
      if (!raw) continue
      const record = JSON.parse(raw) as StoredSubscription

      // Fetch today's JAKIM prayer times for the subscriber's zone
      const res = await fetch(
        `https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat&period=today&zone=${encodeURIComponent(record.zoneCode)}`,
      )
      if (!res.ok) continue
      const data = (await res.json()) as {
        prayerTime?: Array<Record<string, string>>
      }
      const today = data.prayerTime?.[0]
      if (!today) continue

      const prayerMap: Array<{ key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'; label: string; time: string }> = [
        { key: 'fajr', label: 'Subuh (Fajr)', time: today.fajr?.slice(0, 5) ?? '' },
        { key: 'dhuhr', label: 'Zohor (Dhuhr)', time: today.dhuhr?.slice(0, 5) ?? '' },
        { key: 'asr', label: 'Asar (Asr)', time: today.asr?.slice(0, 5) ?? '' },
        { key: 'maghrib', label: 'Maghrib', time: today.maghrib?.slice(0, 5) ?? '' },
        { key: 'isha', label: 'Isyak (Isha)', time: today.isha?.slice(0, 5) ?? '' },
      ]

      for (const p of prayerMap) {
        if (record.prayers[p.key] && p.time === hhmm) {
          // Send Web Push notification (requires VAPID signing or web-push library)
          await sendWebPush(record.subscription, {
            title: `Haqq — ${p.label}`,
            body: `It is now ${p.label} time (${p.time}) for ${record.zoneCode}.`,
            tag: `haqq-${p.key}-${hhmm}`,
            url: '/Haqq/',
          }, env)
        }
      }
    }
  },
}

async function hashEndpoint(endpoint: string): Promise<string> {
  const data = new TextEncoder().encode(endpoint)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function sendWebPush(
  subscription: PushSubscriptionJSON,
  payload: Record<string, string>,
  _env: Env,
): Promise<void> {
  if (!subscription.endpoint) return
  // Note: For production encrypted Web Push payloads, bundle `@block65/webcrypto-web-push`
  // or `web-push` with VAPID headers using env.VAPID_PUBLIC_KEY & env.VAPID_PRIVATE_KEY.
  await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      TTL: '60',
    },
    body: JSON.stringify(payload),
  })
}
