# Haqq Web Push Worker (Cloudflare Workers)

## Setup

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
