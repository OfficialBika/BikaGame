# Cloudflare static Mini App / Render backend

The frontend is deployed independently using Cloudflare Workers Static Assets (no Worker script, no Functions). Render remains authoritative for all Telegram authentication, balances, game state, payouts, reward callbacks and webhooks. Static Cloudflare requests do not touch Render. Cloudflare Pages can also serve the same output if preferred.

## 1. Render backend first

Deploy this branch (or the merged main) to the existing Render service. Keep all existing secrets and database variables unchanged.

1. Add custom domain `game-api.bikahub.com` to the Render service.
2. In Cloudflare DNS add CNAME `game-api` to the real Render hostname (without scheme or path). Start DNS-only, verify the Render domain and HTTPS certificate; enable proxy only after verification. Use Full (strict) TLS.
3. Set `WEB_ORIGIN=https://game.bikahub.com`. Keep the current Mini App URL until the edge frontend is tested. Optional `MINIAPP_ALLOWED_ORIGINS` is a comma-separated list of exact additional frontend origins (e.g. your own preview hostname), not a wildcard.
4. If using an existing webhook, keep `PUBLIC_URL` on a working backend origin. It can be `https://game-api.bikahub.com` when ready; do not point it at the static site. Do not enable webhook mode merely to use the new frontend.
5. Disable Cloudflare caching for all requests on the API hostname (Cache Rule: hostname equals game-api.bikahub.com, Bypass cache). Do not add interactive browser challenges to API requests, Telegram webhook or ad callback. Do not publish any backend secret.
6. Verify `https://game-api.bikahub.com/health` and `https://game-api.bikahub.com/api/mini/config`.

## 2. Cloudflare Workers static deployment

Cloudflare Dashboard > Workers & Pages > Create application > import the OfficialBika/BikaGame Git repository. Use the Workers static assets configuration (`wrangler.jsonc`).

- Production branch: main
- Root directory: repository root
- Build command: `npm run build:cloudflare`
- Deploy command: `npx wrangler deploy`
- Build variable: `MINIAPP_API_ORIGIN=https://game-api.bikahub.com`
- Node.js 20 or later recommended.

The output is `dist-cloudflare`. It contains public frontend files only (not the bot source, database, credentials or API functions). Static assets have content-versioned URL paths and immutable cache headers; HTML is revalidated. The static host does not require an API Worker.

After a successful deployment, use Workers Settings > Domains & Routes > Add custom domain > `game.bikahub.com`. Do not create a Render CNAME for the frontend domain; remove any conflicting record before attaching it. Add the generated workers.dev preview origin to the Render allowlist only if you want to test it with the backend. Alternatively use Cloudflare Pages Git integration with the same build command and output directory; attach the domain from its Custom Domains tab, not only DNS.

Manual deployment from a checked-out repo with Node and an authenticated Wrangler account: `npm run build:cloudflare && npx wrangler deploy`.

## 3. Cutover

After browser and Telegram tests, set the Render variable `MINIAPP_URL=https://game.bikahub.com/miniapp/` and update the BotFather Mini App URL to match. If `WEB_APP_URL` is also defined, keep it consistent. The Render-hosted UI still works using relative API paths for rollback.

AdsGram's existing reward callback, if approved and configured, must target the backend: `https://game-api.bikahub.com/api/mini/daily/adsgram/YOUR_SECRET?userid=[userId]`. Keep it private; do not put the secret into Cloudflare build variables or frontend files. The existing reward verification limitations still apply; this change does not enable or change rewards.

## 4. Test and monitor

- Open the static domain and both Mini App entry paths; inspect the network panel. HTML/JS/CSS should use game.bikahub.com, API requests should use game-api.bikahub.com.
- Check authenticated APIs, wallet and game actions inside Telegram; make sure the private API response has no-store and no public cache hit.
- Check a versioned asset's Cache-Control, ETag and CF-Cache-Status. Do not force Cache Everything on HTML.
- Render bandwidth still includes API traffic, background music streaming, DB traffic and Telegram Bot API responses. JSON API compression is negotiated; audio is not public-cached. A change in Render origin does not move process-local game state or remove Render idle spin-down/free plan limits.
- To change Render service, transfer the backend custom domain and edit only the game-api DNS CNAME. Verify database and bot runtime continuity and avoid running multiple polling instances for one token. The public Mini App URL remains unchanged.
- Rollback: set BotFather and MINIAPP_URL back to the known-working Render /miniapp URL. Keep the backend CORS configuration appropriate for the selected frontend.
