# Platform-aware Proxswera architecture

This document defines the five-platform responsibility split and the request-routing contract for Proxswera. The machine-readable source of truth is `config/platforms.json`.

## The five platforms

| Platform | Designated responsibility | Must not be used for |
| --- | --- | --- |
| Cloudflare | Public ingress, DNS, TLS, edge filtering, caching and path routing | Durable application state or the primary Wisp process |
| Vercel | Frontend builds, static asset delivery and frontend previews | Persistent Wisp sessions or primary database operations |
| Netlify | Stateless serverless functions and short-lived HTTP API operations | Long-lived sessions, Wisp/WebSockets or durable state |
| Render | Persistent Node.js application runtime, Wisp WebSocket sessions and long-lived work | Static frontend hosting or short-lived serverless functions |
| Supabase | PostgreSQL, authentication, storage and realtime data services | Public reverse-proxy ingress or static asset delivery |

GitHub remains the source-control and engineering control plane. It is not an application hosting provider and is not counted among the five runtime/data platforms. Context7 and Superpowers remain development-time tools, not deployment platforms.

Google Cloud Run is not part of this architecture and must not be introduced as a fallback, preview host or deployment target.

## Intended request flow

1. Browser traffic enters through Cloudflare after the Worker and custom-domain route have been configured and tested.
2. Frontend navigation and static assets route to Vercel.
3. Stateless `/api/*` operations route to Netlify Functions.
4. Wisp WebSocket upgrades and long-lived application work route to Render.
5. Render and Netlify access Supabase server-side only for operations that require persistent data.
6. GitHub coordinates code review, CI, provenance and approval-gated releases.

The Worker must preserve the current Render origin as the safe fallback for frontend traffic until a Vercel preview is healthy. It must not silently route a failed Netlify API request or an authenticated/stateful operation to another provider.

## Workload placement rules

- A function is eligible for Netlify only when it is stateless or uses explicitly designed external persistence, fits the provider's execution limits, and does not require a durable connection.
- Wisp, WebSocket upgrades, long-lived streams and in-memory session state stay on Render.
- Frontend assets and browser navigation belong on Vercel.
- Cloudflare performs edge routing and transport protection; it is not the source of truth for application data.
- Supabase stores durable data. Tables exposed through its APIs require row-level security and ownership policies.
- A provider is available only when its required configuration is present and its health checks pass. Configuration alone must never be reported as health.
- Unknown providers are disabled. Stateful, authenticated and non-idempotent operations fail closed rather than being replayed or silently moved.

## Environment contract

Only configure values for services actually connected to the deployment:

- `VERCEL_FRONTEND_ORIGIN`: Vercel frontend HTTPS origin, without a path or credentials.
- `NETLIFY_FUNCTIONS_ORIGIN`: Netlify site HTTPS origin that receives rewritten `/api/*` requests.
- `RENDER_ORIGIN`: Render runtime HTTPS origin.
- `CLOUDFLARE_WORKER_ORIGIN`: public Worker/custom-domain origin after it is configured.
- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: browser-safe key only where direct client access is explicitly intended.
- `SUPABASE_SECRET_KEY`: server-only secret; never expose it to Vite, browser bundles, logs or preview artifacts.

Netlify must rewrite the public `/api/*` contract to its function entry points without exposing internal function paths as a required client API. The Worker and Netlify routing rules must be tested together to prevent path loss, double prefixes or accidental caching.

Never commit credentials. Use each platform's environment-variable store. Preview environments must use isolated preview data and credentials; untrusted pull-request previews must not access production user data.

## Transport and data security

TLS protects each network hop: browser to Cloudflare, Cloudflare to the selected origin, and application services to Supabase. This is transport encryption, not end-to-end encryption. Proxswera necessarily processes proxied web requests to rewrite and route them, so arbitrary proxied page traffic cannot honestly be described as opaque end-to-end encrypted between the user's browser and the destination website.

Account vault data such as synced history, bookmarks, settings and other private user records must be encrypted in the client before upload. Supabase and application providers should receive ciphertext and the minimum metadata needed to store and synchronize it. Providers must never receive the vault's plaintext encryption key. See [Security and end-to-end encryption](./SECURITY-ARCHITECTURE.md).

## Deployment and safety policy

- Pull requests run validation and isolated previews.
- Vercel and Netlify previews are for testing only and must use non-production credentials/data.
- Production deploys, domain changes, schema migrations and traffic cutovers require explicit approval.
- Keep Cloudflare preview URLs and public ingress disabled until the Worker implementation and HTTP/WebSocket routing pass end-to-end tests.
- No analytics, paid-plan upgrades or new paid resources are enabled by this architecture.
- Supabase exposed tables require RLS and policies designed for the actual ownership model.
- No third-party source is installed or executed merely because it was discovered.

## Cutover checklist

1. Audit each existing serverless function and classify it as Netlify-eligible, Render-persistent, frontend-only or removable.
2. Add Netlify function entry points and a tested rewrite for the public `/api/*` contract.
3. Test Cloudflare routing for frontend HTTP, API HTTP, health checks and Wisp WebSocket upgrades.
4. Verify Vercel, Netlify and Render origins and health independently.
5. Verify Supabase schema, RLS, connection pooling and server-only secret handling.
6. Confirm E2EE vault behavior independently of OAuth authentication and provider storage.
7. Keep the current production origin and traffic unchanged until the full path passes.

A provider outage may only fall back when the operation is safe and semantically equivalent. Never replay a non-idempotent request automatically.
