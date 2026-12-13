# Proxswera project status

**Snapshot date:** 2026-12-13  
**Repository:** [0N3ZY/Proxswera](https://github.com/0N3ZY/Proxswera)  
**Upstream:** [MercuryWorkshop/Scramjet](https://github.com/MercuryWorkshop/scramjet)

This document distinguishes merged code, proposed architecture, and work that has not yet been implemented. A configured provider or a design document is not proof of a live production integration.

## Repository and pull-request state

- **PR #3 — merged:** integrated the runtime, hosting and CI improvements onto the current Proxswera main branch. This includes the multi-stage Docker build, lightweight production static server, Wisp WebSocket handling, runtime protections and build fixes.
- **PR #1 — superseded:** the earlier runtime/hosting maintenance branch is stale and duplicates work that was brought forward through PR #3. It should not be merged.
- **PR #4 — open draft:** proposes synchronizing 82 upstream Scramjet commits. It remains a review-only change until engine/runtime compatibility, branding, build tooling, tests and CI have been validated. Do not merge it simply to clear the PR queue.
- **Architecture work:** the branch architecture/platform-agnostic-e2ee records the five-platform target, routing policy and E2EE design. It is not merged and does not authorize production changes.

## Product and runtime

Proxswera is an open-source browser and web proxy based on Scramjet. Upstream package names, notices, attribution and licence obligations must remain intact.

The merged production runtime uses a lightweight Node.js static server and keeps Wisp WebSocket upgrades on the same Render host. It exposes /healthz and /__platforms, serves the compiled frontend, and includes protections for static paths and private-network proxy destinations. Local development retains Vite and Rspack.

The runtime and proxy engine are not being replaced by the hosting split. Platform changes must preserve the existing Scramjet behavior and Wisp compatibility.

## Five-platform target

| Platform | Intended responsibility | Implementation status |
| --- | --- | --- |
| Cloudflare | Edge ingress, DNS, TLS, filtering and routing | Worker configuration exists; production routing/cutover is not verified |
| Vercel | Frontend builds, previews and static asset delivery | Project exists; main production deployment is READY, but the latest preview is still queued |
| Netlify | Stateless serverless API functions | No Netlify project or function entry point is currently configured |
| Render | Persistent Node runtime, Wisp WebSockets and long-lived work | One Proxswera web service is configured; no separate serverless service exists |
| Supabase | PostgreSQL, authentication, storage and realtime | Active and healthy; public schema has no application tables, and no application migrations or Edge Functions exist |

GitHub remains source control, CI and the engineering control plane; it is not counted as one of the five hosting/data platforms. Context7 and Superpowers are development-time tools.

Google Cloud Run is excluded. Its preview workflow, documentation and provider entry are being removed from the architecture branch. Do not create Cloud Run resources or add it as a fallback.

## Live Supabase audit (2026-12-13)

The connected Proxswera Supabase project is ACTIVE_HEALTHY and runs PostgreSQL 17.11.0.018. The public schema currently contains no application tables; there are no application migrations and no Supabase Edge Functions. Supabase security, performance and health issue checks completed with no findings.

The built-in Auth, Storage, Realtime and Vault schemas are platform-managed. The presence of the Supabase Vault extension does not make it Proxswera's E2EE vault and must not be treated as a substitute for client-side encryption. Do not alter extension-managed system tables as part of the application schema.

Supabase's Data API exposure behavior changed in 2026: new public tables are not automatically exposed by default. Future application tables must have deliberate grants and row-level security policies designed for the actual ownership model. OAuth provider configuration has not yet been verified.

## Serverless migration status

The checked-in devserver.ts is the persistent Render runtime. It serves compiled static files, health/platform metadata and Wisp upgrades. The repository root currently has no netlify.toml or Netlify Functions entry point.

Therefore, do not assume that serverless functions have already been migrated. The next engineering step is to inventory all API handlers, background jobs and server-side operations across the repository and classify each as:

- Netlify-eligible stateless function;
- Render-only persistent or long-lived workload;
- browser/frontend responsibility;
- obsolete functionality that can be removed only after confirming it is unused.

Only after this inventory should Netlify function entry points, rewrites and integration tests be added. The public /api/* contract must remain stable, and stateful/authenticated operations must fail closed.

## Security and E2EE status

The new docs/SECURITY-ARCHITECTURE.md defines the proposed client-side vault boundary, key hierarchy, authentication separation, provider responsibilities, threat model and release gates. It is a design proposal, not an implemented security feature.

E2EE is appropriate for private account data that can be encrypted in the browser before upload, such as synced history, bookmarks and preferences. The proxy must still process proxied requests to rewrite and route them; arbitrary proxied website traffic must not be advertised as end-to-end encrypted between the browser and destination.

The next security implementation steps are cryptographic library selection, vault core, OAuth integration through Supabase Auth, ciphertext-only sync, RLS, XSS/dependency hardening and independent review. No provider may receive the vault plaintext key.

## Build, deployment and release safety

- Keep production traffic on the current known-good origin until Vercel, Netlify, Cloudflare and Render have passed end-to-end tests.
- Test HTTP frontend routing, API routing, /healthz, and Wisp WebSocket upgrades separately.
- Use isolated preview credentials and data; never expose production user data to untrusted pull-request previews.
- Verify Supabase schema, RLS, storage access and connection pooling before enabling user data features.
- Do not run production deployments, traffic cutovers, schema migrations, paid upgrades or public domain changes without explicit approval.
- Do not claim a platform is healthy based only on environment-variable presence.

## Remaining work

1. Audit the complete repository and the upstream sync proposal, then decide which upstream changes are compatible.
2. Inventory existing API/serverless work before implementing Netlify Functions.
3. Add and test Netlify function entry points and rewrites while preserving the public API contract.
4. Update and test Cloudflare Worker routing for Vercel, Netlify and Render, including WebSocket upgrades.
5. Recheck Vercel and Render deployments and verify Supabase configuration from live project state.
6. Implement the client-side vault only after cryptographic dependency and threat-model review.
7. Add regression, security, performance and low-memory device tests before production cutover.

No production cutover or database migration is authorized by this status document.
