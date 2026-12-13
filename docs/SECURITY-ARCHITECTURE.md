# Proxswera security and end-to-end encryption architecture

**Status:** Architecture proposal for implementation and independent review. This document is not a claim that E2EE is already implemented.

## 1. Security goals

Proxswera should protect account identity, private synced data and user-controlled secrets while keeping the proxy experience as close as possible to an ordinary browser.

The design goals are:

- Encrypt private user data on the client before it leaves the browser.
- Keep vault plaintext keys out of Cloudflare, Vercel, Netlify, Render and Supabase.
- Keep OAuth authentication separate from encryption and decryption.
- Support account sign-in with Google, Microsoft and Yahoo without making those providers key custodians.
- Avoid a trusted-device approval system. A user can sign in on a new device and unlock their vault with their vault passphrase or recovery key.
- Minimize server-visible metadata, logs and retention.
- Keep the architecture portable across the five selected platforms.
- Fail safely when keys are missing, invalid or incompatible.

## 2. Important boundary: what can and cannot be E2EE

Transport encryption and end-to-end encryption solve different problems.

TLS must protect every network hop: browser to Cloudflare, Cloudflare to Vercel/Netlify/Render, and backend services to Supabase. Internal service-to-service traffic must also use authenticated TLS.

However, a web proxy must process requests to rewrite URLs, handle service workers, route traffic and maintain Wisp sessions. The proxy therefore sees the request data it must process. TLS termination at Cloudflare or Render is not E2EE, and encrypting traffic between infrastructure providers does not make it E2EE.

**Do not claim that arbitrary proxied websites, their request bodies, or their responses are end-to-end encrypted between the user's browser and the destination website.** That would be misleading while Proxswera is acting as an intermediary.

E2EE applies to private Proxswera account data that can be encrypted before upload, including synced search history, bookmarks, preferences, private notes and future vault-backed records. Where a feature requires server-side processing of plaintext, it must be explicitly identified as outside the E2EE vault boundary.

## 3. Trust boundaries

| Component | May see | Must never receive |
| --- | --- | --- |
| Browser client | Plaintext user vault data and unlocked vault keys | N/A; protect against XSS and malicious extensions |
| Cloudflare | Network metadata and proxy traffic required for routing | Vault plaintext keys or decrypted vault records |
| Vercel | Public frontend assets and build-time configuration | Vault keys, OAuth client secrets or Supabase server secrets |
| Netlify Functions | API input required for the operation and ciphertext records | Vault plaintext keys or decrypted vault records |
| Render | Proxy requests and Wisp state required to operate the proxy | Vault plaintext keys or decrypted vault records |
| Supabase | Account identity, encrypted vault records and minimum sync metadata | Vault plaintext keys or decrypted vault records |
| OAuth providers | Authentication and profile claims they return | Vault keys and recovery material |

A compromised browser session or malicious same-origin script can access unlocked data. Content Security Policy, dependency controls, strict output encoding, safe DOM handling, short-lived unlock state and XSS regression tests are essential parts of the security boundary.

## 4. Account authentication is not vault encryption

Google, Microsoft and Yahoo are authentication providers, not encryption providers.

Supabase Auth may broker OAuth sign-in and issue application sessions. The resulting authenticated user ID identifies the account, but it must not derive, wrap or replace the vault key. A stolen OAuth session must not by itself reveal encrypted vault contents.

Authorization must use verified server-side identity and database ownership policies. Never trust client-supplied user IDs, mutable user metadata or provider profile fields as authorization decisions.

## 5. Client-side vault and key hierarchy

The client generates a cryptographically random 256-bit vault data-encryption key (DEK) on first vault creation. The DEK encrypts vault records using an authenticated-encryption construction.

The DEK is stored only as encrypted key envelopes:

- A passphrase envelope wraps the DEK using a memory-hard password KDF and authenticated encryption.
- A recovery envelope wraps the same DEK using a high-entropy recovery secret generated on the client and shown once to the user.
- Neither envelope contains a plaintext DEK.
- The server stores envelopes and versioned KDF parameters, never the unwrapped key.

A new device can sign in normally, download the encrypted envelope and unlock locally using the passphrase or recovery secret. This is intentionally not a trusted-device approval flow. If the user loses both unlock methods, the service cannot recover the plaintext vault; this limitation must be explained during setup.

The vault key must be generated using a cryptographically secure random source. Never derive the DEK directly from an OAuth token, email address, user ID or server-held secret.

## 6. Cryptographic implementation requirements

Use a small, audited and maintained cryptographic implementation rather than custom cryptography.

The implementation must provide:

- Authenticated encryption with a unique nonce for every encryption under a given key. XChaCha20-Poly1305 is the preferred vault-record construction where the selected audited library supports the target browsers. AES-256-GCM may be used only through a separately reviewed implementation with strict nonce management.
- Argon2id for passphrase-based key derivation, with versioned parameters benchmarked against supported low-memory devices. Parameters must be calibrated rather than copied blindly from an example.
- HKDF-SHA-256 for domain-separated subkeys where required.
- A versioned envelope format that records algorithm identifiers, KDF parameters, salt, nonce and ciphertext.
- Constant-time verification behavior where supported by the chosen library.
- Cryptographic random generation through the browser's secure random API.
- Explicit key versioning and a documented rotation procedure.

Do not implement algorithms from scratch. Before selecting a concrete browser/WASM package, verify its maintenance, audit history, browser compatibility, bundle impact, reproducible distribution and licensing. The final choice requires security review and test vectors.

The format must be algorithm-agile so the vault can migrate to newer reviewed primitives without silently changing how old records are interpreted. Any future post-quantum or hybrid key exchange is a separate reviewed enhancement, not a prerequisite for the initial password/recovery-based vault.

## 7. Encrypted record format and synchronization

Every vault record is serialized with a strict versioned schema, then encrypted on the client. Use authenticated associated data to bind ciphertext to its account, record type, record identifier and schema version. This prevents ciphertext from being copied between contexts without detection.

The server stores only what synchronization requires:

- opaque record identifier;
- account ownership identifier for access control;
- ciphertext and nonce;
- algorithm and schema versions;
- minimal creation/update ordering metadata;
- key-envelope version.

Do not store plaintext search terms, URLs, titles, bookmarks, notes or settings in database columns, analytics events, error messages or application logs. Avoid leaking record contents through filenames, object keys, URL query strings or telemetry.

Conflict resolution must operate on encrypted record versions or client-side decrypted state. A server may coordinate opaque version numbers, but it must not decrypt records to merge their contents.

## 8. Platform-specific responsibilities

- **Cloudflare:** TLS, edge filtering and routing. Disable payload/body logging for private routes. Do not put vault keys in Worker variables, KV, Durable Objects or request headers.
- **Vercel:** Serve the public client. Build logs and preview artifacts must not contain secrets. Frontend bundles may contain only public configuration.
- **Netlify:** Run stateless API functions. Validate authenticated identity, enforce ownership and store/return ciphertext. Never accept a client-provided claim that a record is already authorized.
- **Render:** Operate Wisp and long-lived proxy runtime. Keep proxy traffic logs minimal and redact credentials, cookies, authorization headers and sensitive query values. Do not persist vault plaintext.
- **Supabase:** Store encrypted records and envelopes. Apply RLS to every exposed table and private storage bucket. Keep secret/service-role credentials server-side. Use connection pooling appropriately and never bypass RLS for user-facing operations without an explicit reviewed service boundary.

No provider is trusted with the vault key. Provider-side disk encryption and managed encryption at rest are useful additional layers, not substitutes for client-side E2EE.

## 9. Session and device behavior without trusted-device approvals

- OAuth login establishes account identity only.
- Vault unlock happens locally after login.
- A new device downloads ciphertext and unlocks it with the passphrase or recovery key.
- Keep unlocked key material in memory only for the shortest practical period; never put it in localStorage, IndexedDB, URLs or logs.
- Lock the vault on sign-out, explicit lock, session expiry and relevant browser lifecycle events.
- Do not silently fall back to plaintext if decryption fails.
- Session revocation invalidates application access but cannot erase ciphertext already downloaded to a device.
- Device labels may be shown for session management, but they must not become a trusted-device approval gate.

## 10. Threats and mitigations

| Threat | Required mitigation |
| --- | --- |
| Database or storage breach | Client-side encryption; no plaintext vault fields |
| OAuth account takeover | Independent vault passphrase/recovery secret; session controls |
| Malicious or compromised provider | No provider-held vault key; least privilege; encrypted payloads |
| Cross-account record access | Server-side identity checks and Supabase RLS |
| Replay or record substitution | Authenticated associated data, versioning and integrity checks |
| XSS or compromised frontend dependency | CSP, dependency pinning/review, safe DOM practices, short unlock lifetime |
| Secret leakage in logs/builds | Redaction, secret scanning and deployment-log review |
| Lost passphrase and recovery secret | Clear unrecoverability warning; no hidden server recovery key |

## 11. Implementation phases and release gates

1. **Threat model and data inventory:** classify every field and request path as public, operational, account-private or vault-encrypted.
2. **Cryptographic library selection:** verify audited implementations, browser support, test vectors, bundle cost and low-memory performance.
3. **Vault core:** implement key generation, passphrase/recovery envelopes, record encryption, versioning and deterministic test fixtures.
4. **Authentication integration:** connect Google, Microsoft and Yahoo through Supabase Auth while keeping OAuth and vault keys independent.
5. **Encrypted sync:** add schema, RLS, ciphertext-only API contracts, conflict handling and migration behavior.
6. **Application integration:** move history, bookmarks and private settings into the vault; remove plaintext persistence and logging.
7. **Security validation:** add unit, property, tamper, replay, cross-account, XSS and recovery tests; review dependency and secret exposure.
8. **Independent review:** obtain a cryptographic/security review before enabling production vault sync.

No production schema migration, provider cutover, public claim of E2EE support or removal of the existing safe runtime is authorized by this architecture document alone.

## 12. Non-negotiable invariants

- No server or hosting provider can decrypt the user's vault.
- OAuth authentication never unlocks the vault by itself.
- No trusted-device approval system is required.
- No silent plaintext fallback exists.
- No custom cryptography is written.
- No provider migration can change the vault's cryptographic trust boundary.
- Proxy traffic that must be processed by Proxswera is never misrepresented as E2EE.


## 13. Proposed application schema (not yet migrated)

The current Supabase project has no application tables in the public schema. Keep it that way until the cryptographic envelope format and client implementation have passed review. The following is the intended minimal shape, not executable migration SQL.

### vault_key_envelopes

One row per unlock method and vault-key version:

- `user_id`: foreign key to `auth.users(id)`;
- `envelope_id`: client-generated UUID;
- `envelope_kind`: constrained to `passphrase` or `recovery`;
- `format_version`, `kdf_algorithm`, versioned `kdf_parameters`, and salt;
- `wrapping_algorithm`, nonce and wrapped DEK ciphertext;
- creation and rotation timestamps.

Never store the passphrase, recovery secret or unwrapped DEK. A user may maintain a passphrase envelope and a recovery envelope for the same DEK. Updating the passphrase rewraps the DEK; it does not require re-encrypting every record.

### vault_records

One row per encrypted user record:

- `user_id`: foreign key to `auth.users(id)`;
- `record_id`: client-generated UUID;
- `record_type` and `schema_version`;
- `key_version` and `algorithm`;
- nonce and ciphertext;
- opaque revision/ordering metadata and timestamps.

The server may index ownership, record identifiers and opaque update ordering. It must not index plaintext URLs, search terms, titles, notes or settings. Record IDs and types should be authenticated as associated data during encryption.

### Access-control requirements

- Grant only the minimum required table privileges to `authenticated`; do not grant anonymous access to private vault tables.
- Enable RLS on both tables.
- Every user-facing read, insert, update and delete policy must bind `user_id` to the verified `auth.uid()`.
- UPDATE policies require both `USING` and `WITH CHECK` ownership predicates so a client cannot transfer a row to another user.
- Do not authorize from `raw_user_meta_data`, client-supplied account IDs or record contents.
- Use server-side service credentials only in narrowly scoped administrative operations; ordinary vault CRUD should remain subject to RLS.
- Add only indexes justified by synchronization queries, initially ownership plus opaque record ID/revision.

Because Supabase no longer automatically exposes new public tables through the Data API, any intended API exposure must be granted deliberately after RLS is enabled and verified. Do not create a migration until the final schema and policies have been reviewed. Then generate and test the migration using the current Supabase workflow.

## 14. Acceptance tests for the vault

Before enabling account sync, tests must demonstrate:

1. A database dump contains no plaintext vault records or unlock secrets.
2. A user cannot read, modify, delete or enumerate another user's envelopes or records.
3. A new browser can restore the vault using the passphrase or recovery secret without a trusted-device approval.
4. OAuth login alone cannot decrypt any record.
5. Wrong passphrases, corrupted envelopes, modified ciphertext, replayed revisions and unsupported format versions fail closed.
6. Changing a passphrase rewraps the DEK and does not silently change record contents.
7. Recovery material is displayed once, never sent to the server and is not silently regenerated.
8. Logout and lock clear in-memory key material; browser storage and logs contain no plaintext keys.
9. A provider outage or partial sync never causes plaintext fallback or silent data loss.
10. Supported low-memory browsers can unlock, encrypt and sync within the agreed performance budget.
