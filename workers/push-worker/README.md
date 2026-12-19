# Haqq Web Push Worker (Cloudflare Workers)

## Setup

Run all commands from `workers/push-worker/`.

0. Install dependencies:
   ```bash
   npm install
   ```
1. Generate VAPID keys:
   ```bash
   npx web-push generate-vapid-keys
   ```
2. Create a KV namespace and update `id` in `wrangler.toml`:
   ```bash
   npx wrangler kv namespace create SUBSCRIPTIONS
   ```
3. Set secrets in Cloudflare:
   ```bash
   npx wrangler secret put VAPID_PUBLIC_KEY
   npx wrangler secret put VAPID_PRIVATE_KEY
   npx wrangler secret put VAPID_SUBJECT   # e.g. mailto:you@example.com
   ```
4. Deploy the worker:
   ```bash
   npx wrangler deploy
   ```
5. Add these to your frontend `.env` (or GitHub Actions secrets):
   ```env
   VITE_PUSH_API_URL=https://haqq-push-worker.<your-subdomain>.workers.dev
   VITE_VAPID_PUBLIC_KEY=<your-vapid-public-key>
   ```
6. Rebuild and redeploy the frontend, then turn notifications **off and on again** in the
   Prayer Times sheet so the browser creates a push subscription and registers it.

## How it works

- A cron trigger runs every minute, fetches today's JAKIM times per zone (once per zone
  per run), and sends a VAPID-signed, `aes128gcm`-encrypted push to every subscriber whose
  prayer time (minus `reminderMinutes`) matches the current minute in Malaysia time.
- Expired subscriptions (push service returns 404/410) are removed from KV.
- The app also schedules notifications locally while it is open; both use the tag
  `haqq-<prayer>-<YYYY-MM-DD>`, so the OS shows only one.

## Testing the cron locally

```bash
npm run dev
# in another terminal:
curl "http://localhost:8787/__scheduled?cron=*+*+*+*+*"
```

On iOS, web push only works when the app is installed to the Home Screen.
