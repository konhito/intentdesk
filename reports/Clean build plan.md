# [Product]: clean-room build plan

Date: 2026-12-12. Inputs: `reports/Publora clone build plan.md` (market, wedge, approvals, pricing, risks), `research_notes/TryPost lessons/*` (data model, publishing pipeline, API/MCP/webhooks, product/billing), `research_notes/Publora clone build plan/{platform_apis,architecture_stack}.md`.
Decisions already made: **clean-room build (no fork), closed source, TypeScript.** All week counts, prices and costs below are **estimates** unless a source is cited in the input reports.

---

## 1. Summary

[Product] is a hosted social media publishing API, MCP server and lean dashboard that lets AI agents and developers schedule and publish to X, Bluesky, Mastodon, Telegram, LinkedIn, Facebook Pages, Instagram, Threads, TikTok and YouTube through one key and one request. The wedge is **reliability as the product**: every post either publishes, or the agent and the human learn exactly why within minutes, with a machine-readable fix. Concretely: idempotent writes, a dry-run `validate` endpoint, an explicit per-target state machine (including `unconfirmed` instead of silent double-posts), proactive token refresh with `account.token_expiring` events days ahead plus hosted re-auth links, signed webhooks with timestamped HMAC, exponential backoff, replay and buffering while paused, typed SDKs, a one-click OAuth MCP connector, and a public per-platform status page and monthly reliability report. Buyers: (1) developers and automation builders wiring agents (Claude, ChatGPT, Cursor, n8n, OpenClaw) to social; (2) SaaS builders who need an embeddable "connect your socials" layer without AGPL obligations; (3) later, small agencies needing approvals and flat pricing. We do not lead with price (floor is ~$1/account) or tool count (Publora 72, TryPost 86 MCP tools).

---

## 2. Clean-room rules (AGPL hygiene)

TryPost and Postiz are AGPL-3.0. Copying their code into a closed SaaS would oblige us to publish our source. We take **ideas and published behaviour only**.

| Rule | Detail |
|---|---|
| Ideas yes, expression no | Architecture patterns, state machine concepts, data-model shapes, platform gotchas = fine. Code, SQL/migration text, enum files, prompts, doc prose, UI copy, CSS, icons, screenshots, OpenAPI text = never. |
| No source open while writing | Nobody opens TryPost/Postiz source (repo, raw URLs, GitHub search) while implementing the equivalent module. Work from **our** design docs: this plan and `research_notes/TryPost lessons/*.md` (already paraphrased). |
| Cite design docs, not code | PRs that implement a pattern learned from upstream link the relevant section of our notes (e.g. "pipeline notes §4.1 checkpoints"), never an upstream file/line. |
| Platform docs are the primary source | For every adapter, read the network's official API docs and write fixtures from **our own** sandbox calls. Upstream gotchas are hints to verify, not specs. |
| Own naming | Our own table, column, enum, error-code, event and tool names. Where the notes list upstream names (e.g. `publish_status`, `-tool` suffix), deliberately choose ours (`delivery_state`, snake_case tools). |
| Permissive references only for code reading | If someone must read reference code, use MIT/Apache projects (Mixpost Lite is MIT) or official SDK samples. |
| No AGPL dependencies | `pnpm licenses list` in CI; block AGPL/GPL/SSPL in production deps (allowlist MIT, Apache-2.0, BSD, ISC, MPL-2.0 file-level). |
| No copied UI | Our composer/calendar designed from scratch; no screenshots of competitor UI in Figma. Competitor UI may be viewed as a user for market research, not traced. |
| Brand | Original name, logo, copy; no Publora/TryPost/Postiz-like naming; no platform marks in app names (LinkedIn forbids it). |
| Paper trail | `docs/clean-room.md` in repo: who read what, when; every engineer signs the rules on day 1. Store research notes in a separate folder marked "ideas only". |
| Our open-source pieces | MCP server wrapper, CLI, SDKs, Skills repo published under MIT, written by us from scratch. |

---

## 3. What we take from TryPost, and what we avoid

### 3.1 Ideas we adopt (re-expressed in our design)

| Idea | Why it works | Our improvement |
|---|---|---|
| One row per destination (account), siblings share a group | Scheduling, retries, overrides, analytics and webhooks become row-local; TryPost paid a costly migration to get here | Real `post_groups` table (TryPost has a bare uuid with no FK) holding shared content, approval and recurrence |
| Separate editorial state from delivery state | User workflow (draft/approval) never collides with network lifecycle | Single explicit delivery state machine with guarded transitions, first-class `unconfirmed` and `processing` states |
| Compare-and-set claim (`UPDATE … WHERE state='scheduled'`) | No long locks, no double dispatch | `FOR UPDATE SKIP LOCKED` batch claim + deterministic BullMQ `jobId = target:attempt_seq` |
| Long waits in Postgres (`retry_at`), not delayed jobs | Redis flush or worker restart loses nothing | All waits (`next_attempt_at`, `next_poll_at`) in Postgres; dispatcher re-derives everything |
| Queue per platform | One slow network cannot starve others | Separate `publish:*` and `poll:*` queues; subscribe only to enabled platforms (TryPost burned 19 idle workers) |
| Remote checkpoints saved immediately after each side effect | Retries resume instead of creating a second container/post | Typed checkpoint per adapter, `ctx.save()` contract, tested |
| "Pending" flag before non-idempotent calls; ambiguity = unconfirmed | Prevents duplicate posts on timeout/5xx after send | `unconfirmed` state + `post.unconfirmed` webhook + API `confirm`/`retry` action |
| Per-cause retry counters | Polling budget does not eat transient-error budget | `counters jsonb` keyed by cause, policy table in code |
| Rate-limit reset parsed from all header forms | Wait exactly as long as the network says | Same, plus per-account budget pre-check at validate time |
| Verify-before-refresh, per-account refresh lock, re-read after lock | Single-use refresh tokens (X, Bluesky) die if rotated in a race | Advisory lock + single-flight + `refresh_failures` + `token_expiring` events |
| Proactive refresh windows by strategy (rotate 30 min, extend 24h, default 60-day expiry if null) | Instagram/Threads cannot refresh once expired | Same, with `extend` strategy refreshed weekly, alerts at T-7d/T-2d/T-1d |
| Pre-publish connection check (T-30 min) with digest email | Catches dead tokens before the slot | Also fires `account.needs_reauth` webhook with hosted re-auth URL the agent can forward |
| Validate in composer, at schedule and in the worker with one rule set | Rules enforced only in UI were a recurring bug source | One `validate()` per adapter in `packages/platforms`, exposed as `POST /v1/posts/validate` |
| Terminal states read-only; retry is an explicit audited transition | Stopped "published with error" and re-click duplicates | Same, plus `publish_attempts` history table |
| Account identity snapshot on post; null-on-delete FK | History survives disconnects | Same |
| Stable `identity_key` for analytics | Reconnecting keeps metric history | Same |
| Workspace-scoped API keys, `last_used_at`, optional expiry | Agent can't hit wrong tenant | Hashed keys with prefix, scopes, test/live modes, service keys not tied to a person |
| MCP with OAuth 2.1 + DCR + PKCE, workspace chosen at consent, ChatGPT in-chat auth challenge | Agents connect in one click | Granular scopes, ~40 focused tools, resources + prompts, optional multi-workspace grant |
| `GET /content-types`-style capability matrix | Agents learn limits before posting | `GET /v1/platforms` + MCP resource, versioned |
| Weekly posting goal auto-generates queue slots at connect | Fast activation | Relational `posting_slots` table; later learn best times from own analytics |
| Tapered analytics fetch (1h, then daily to 30d; X sparse) | Keeps X read costs low | Same, metered |
| Thread checkpoints by segment hash | Partial thread failure resumes without re-posting | `post_segments` rows with `external_id` and `content_hash` |
| Error categories split into user-caused vs ours; only ours to Sentry | Signal over noise | Machine error codes + `doc_url` + `fix` hint in API errors |
| Agent-friendly docs (llms.txt, `.md` pages, OpenAPI 3.1) | Coding agents find and use the API | Plus SDKs, n8n node, Context7 mirror, Skills repo |

### 3.2 What we avoid

| TryPost mistake / debt | Our rule |
|---|---|
| Post/post_platforms split, then expensive merge | Design target-per-row + `post_groups` from day 1 |
| No Idempotency-Key anywhere; 409 on contention only | `Idempotency-Key` required on all POSTs from SDKs; stored 24h |
| Errors with only `message`; inconsistent envelopes; mixed timestamp formats; redirects on missing `Accept` | `{error:{type,code,message,param,doc_url,request_id}}`; one envelope; ISO 8601 UTC; JSON always |
| Page-number pagination, fixed size 25, `next` links drop filters | Cursor pagination with `limit`, filters encoded in cursor |
| Webhooks: 3 retries × 60s, no timestamp in signature, events dropped while paused, secret rotation cuts off immediately | Exponential backoff ~24h, `t=…,v1=…` signature, buffer while paused, dual-secret rotation window |
| No account.* webhook events | `account.token_expiring`, `account.needs_reauth`, `account.disconnected` from MVP |
| API keys admin-only and tied to a user | Scoped keys; service keys; approval rules apply to non-admin keys |
| JSON for relational data (`invites.workspaces`, `webhooks.events`, media duplicated in post JSON with path refcounting) | Join tables + FKs; media referenced by FK only |
| Very wide posts table (~45 cols) with flag columns | Split: `publish_attempts`, `post_segments`, `post_media`, checkpoint jsonb |
| Activity log without tenant column; webhook logs without event id | `audit_log` and `events` carry `organization_id`/`workspace_id`; `events.id` is the idempotency id |
| One user = one billing account | `organization_members` many-to-many |
| Notification prefs = one column per event | Rows per (user, event, channel) |
| Hard paywall, no free tier, no default trial | Free tier with API + MCP |
| No AI quotas | Credits metered per plan via Stripe Meters |
| Stuck posts failed after 1h (too harsh) | Stuck → `waiting_retry` with resumable `timeout` category |
| Matching remote ids by caption / "latest media" | Never guess ids; unresolved = `unconfirmed` or late-id reconcile |
| Raw errors/server paths in emails; incomplete token redaction | Only mapped messages leave the system; redactor covers tokens, JWTs, client secrets, URLs |
| No video transcoding (reject only) | ffprobe at upload, optional ffmpeg normalize to safe H.264/AAC |
| Automations rule-builder built then removed; schema churn | No generic rule builder; feature flags before schema |
| Self-host/cloud dual codebase flags | Cloud only |

---

## 4. Stack

| Layer | Choice | Reason |
|---|---|---|
| Monorepo | **pnpm workspaces + Turborepo** | Shared types between API, worker, MCP, SDK; cached builds |
| Language | **TypeScript (strict), Node 22 LTS** | One language end to end; team decision |
| Dashboard | **Next.js (App Router) + Tailwind + shadcn/ui + TanStack Query** | Fast to build; dashboard is "one more client" of the public API |
| API | **Hono + `@hono/zod-openapi`** | Zod schemas = validation + OpenAPI 3.1 source of truth; light, fast, portable |
| Validation | **Zod** shared in `packages/schemas` | Same schemas in API, MCP tools, SDK, composer |
| Database | **PostgreSQL 16 + Drizzle ORM + drizzle-kit migrations** | SQL-first, `FOR UPDATE SKIP LOCKED`, enums, partial indexes; typed queries |
| Queue | **BullMQ on Redis 7**; Postgres is source of truth | Mature, per-queue limiter; dispatcher re-derives state if Redis is lost. Temporal only if multi-step flows dominate later |
| Cache/locks | Redis (rate budgets, short locks) + Postgres advisory locks (token refresh) | Locks that must survive Redis issues live in Postgres |
| Object storage | **Cloudflare R2** + presigned uploads, public CDN on verified domain | Zero egress; Meta/TikTok pull media by URL; TikTok needs verified domain |
| Media processing | **sharp** (images), **ffprobe/ffmpeg** (video) in a dedicated `media` worker | Per-platform derivatives, probing at upload, safe transcodes |
| Auth (dashboard) | **Better Auth** (email+magic link, Google, GitHub, orgs plugin) | Self-hosted, TS-native, no per-MAU fees, data in our Postgres |
| MCP/OAuth server | Better Auth OIDC/OAuth provider plugin, or `oidc-provider` if DCR/CIMD gaps | OAuth 2.1 + DCR + PKCE for MCP clients; verify in spike week 2 |
| API keys | Own implementation: `sk_live_`/`sk_test_` prefix, SHA-256 hash, scopes | Simple; must be fast on hot path |
| Billing | **Stripe** Billing (Checkout, portal, subscription quantities) + **Stripe Meters** (X pass-through, AI credits) | Per-account quantities + usage; deterministic meter identifiers |
| Webhook delivery | **Decision: build our own** on `events` outbox + `webhook_deliveries` + BullMQ | It is the wedge: we need buffering while paused, account events, replay by event id, delivery log in our UI, no per-message fees. ~1.5 dev-weeks (estimate). Fallback: Svix if it slips past Phase 4 |
| MCP | **`@modelcontextprotocol/sdk` (TS)**, Streamable HTTP, separate `apps/mcp` deploy | Calls the same service layer as REST; spec 2026-07-28 per report |
| SDKs | OpenAPI → **Stainless or Speakeasy** (TS + Python); fallback `openapi-typescript` + hand-written client | Typed SDKs are part of the wedge |
| Email | **Resend** + React Email | Transactional alerts (failure, needs_reauth, digest) |
| Errors | **Sentry** (API, worker, web) | Only `unknown` category + our bugs reported |
| Logs/metrics/traces | **OpenTelemetry → Grafana Cloud** (or Axiom); BullMQ dashboard (bull-board) internally | Publish success, schedule lag, queue depth SLIs |
| Uptime/status | **Better Stack** (uptime + status page) fed by our per-platform canaries | Public per-platform status = wedge |
| Product analytics | PostHog | Activation funnel |
| Docs | **Mintlify** or Fumadocs; llms.txt, llms-full.txt, `.md` per page | Agent-readable docs |
| Hosting | API + workers + Redis on **Hetzner** (Docker, Coolify or Kamal); managed Postgres (Neon/Crunchy, or Hetzner + backups); dashboard on **Vercel** | Cheap always-on workers; hybrid is common |
| CI/CD | GitHub Actions; Docker images; preview envs for web | Standard |
| Testing | **Vitest**, **Playwright**, **Polly.js or nock** recordings, Testcontainers (Postgres/Redis) | Contract tests per adapter |
| Secrets/crypto | AES-256-GCM envelope encryption, KEK in env/KMS, `key_version` column | Token encryption with rotation |
| Feature flags | PostHog flags or simple `feature_flags` table | Gate gated networks per workspace |

### Repo layout

```
apps/
  web/          Next.js dashboard (calendar, composer, accounts, keys, webhooks, billing)
  api/          Hono REST /v1 + OpenAPI + connect-link OAuth callbacks
  worker/       BullMQ processors: dispatch, publish:*, poll:*, tokens, media, webhooks, reconcile, analytics, notify
  mcp/          Remote MCP server (Streamable HTTP, OAuth) -> calls packages/core
  docs/         Docs site (MDX, generated API reference, llms.txt)
packages/
  core/         Service layer (posts, accounts, media, webhooks, billing gates). Only place with business rules
  db/           Drizzle schema, migrations, seed, query helpers, state-transition functions
  schemas/      Zod schemas shared by API/MCP/SDK/web (public contracts + error codes)
  platforms/    One folder per adapter + shared HTTP client, error classifier, rate-limit parser, fixtures
  media/        sharp/ffmpeg pipelines, platform media rules
  queue/        BullMQ queue defs, job names, dispatcher, lock helpers
  auth/         Better Auth config, API key verify, scopes, policies
  crypto/       Envelope encryption, redaction
  webhooks/     Signing, delivery policy, event catalogue
  billing/      Stripe plans, entitlements, meters
  sdk-ts/       Generated TS SDK (published, MIT)
  sdk-py/       Generated Python SDK (separate publish, MIT)
  cli/          `[product]` CLI (MIT)
  ui/           Shared React components
  config/       eslint, tsconfig, vitest presets
tools/
  canary/       Synthetic posts to sandbox accounts per platform
  fixtures-rec/ Script to record provider responses into fixtures
```

---

## 5. Data model

Conventions: uuidv7 PKs generated in app; `timestamptz`; `created_at/updated_at` everywhere; Postgres enums for states; `jsonb` only for per-network options and checkpoints; every tenant table has `workspace_id` (and `organization_id` where billing-relevant); soft delete (`deleted_at`) only on `post_groups`, `media_assets`, `labels`.

### 5.1 Tables

**Identity and tenancy**

| Table | Key columns | Relations / notes |
|---|---|---|
| `users` | email (citext unique), name, avatar_url, email_verified_at, locale, timezone | Better Auth core tables (`sessions`, `accounts` for OAuth logins, `verifications`) alongside |
| `organizations` | name, owner_user_id, plan_id, stripe_customer_id, trial_ends_at, billing_email | Billing entity |
| `organization_members` | org_id, user_id, role (owner/admin/member/billing); PK(org_id,user_id) | One user in many orgs |
| `workspaces` | organization_id, name, slug, default_timezone, deleted_at | Brand/client/end-customer |
| `workspace_members` | workspace_id, user_id, role (admin/editor/viewer), requires_approval bool | Approval flag per member |
| `invitations` + `invitation_workspaces` | email, token_hash, org_role, expires_at, accepted_at; join rows with role | Real FKs, no JSON lists |
| `api_keys` | workspace_id, created_by, name, mode (live/test), prefix, key_hash, scopes text[], is_service bool, expires_at, last_used_at, revoked_at | Shown once; scope-checked per route |
| `oauth_clients`, `oauth_grants`, `oauth_tokens` | client (DCR metadata, redirect URIs), grant (user, workspace_ids[], scopes), token hashes, expires | MCP OAuth |
| `idempotency_keys` | workspace_id, key, request_hash, response_status, response_body, locked_until, expires_at (24h); unique(workspace_id,key) | Same key + different body = 422 `idempotency_mismatch` |

**Billing**

| Table | Key columns | Notes |
|---|---|---|
| `plans` | slug, name, limits jsonb (accounts_included, posts_month, workspaces, members, ai_credits), stripe price ids, archived_at | Limits as data |
| `subscriptions` | organization_id, stripe_subscription_id, status, plan_id, interval, quantity, current_period_end, cancel_at | Mirror of Stripe |
| `usage_events` | organization_id, type (post_published, x_post, x_post_link, ai_call, media_gb), quantity, occurred_at, stripe_identifier unique, reported_at | Metering source of truth |
| `credit_balances` | organization_id, kind (x_credit, ai_credit), balance_minor | Prepaid X credit |

**Channels**

| Table | Key columns | Notes |
|---|---|---|
| `social_accounts` | workspace_id, platform (enum), network, identity_type (profile/page/channel/bot), external_id, username, display_name, avatar_url, status (connected/needs_reauth/disconnected/revoked), status_reason, capabilities text[], timezone, metadata jsonb, identity_key uuid, last_verified_at, disconnected_at, connected_by; unique(workspace_id, platform, external_id) | `identity_key` stable across reconnects |
| `social_account_credentials` | social_account_id PK, access_token_enc, refresh_token_enc, token_type, scopes, access_expires_at, refresh_expires_at, refresh_strategy (rotate/extend/none/app_password), refreshed_at, refresh_failures, key_version, warning_sent_at | Split out; never selected by default |
| `connect_links` | workspace_id, token_hash, platforms[], redirect_url, expires_at, used_at, created_by_key | Hosted connect / re-auth links |
| `posting_slots` | social_account_id, weekday, local_time, enabled; unique(account,weekday,local_time) | Queue |
| `account_rate_budgets` (optional, Redis-backed) | social_account_id, window, used, limit, resets_at | Mirror of IG `content_publishing_limit`, TikTok daily cap |

**Content**

| Table | Key columns | Notes |
|---|---|---|
| `post_groups` | workspace_id, author_user_id, api_key_id, created_via (api/mcp/web/automation), base_content, editorial_state (draft/pending_approval/approved/scheduled/cancelled), idempotency_key, external_ref (client's own id), deleted_at | The logical post a client creates |
| `post_targets` | group_id, workspace_id, social_account_id (null on delete), platform, content_type, schedule_mode (now/fixed/queue), scheduled_at, **delivery_state**, attempt_seq, next_attempt_at, next_poll_at, content, options jsonb (zod-validated per content_type), account_snapshot jsonb, checkpoint jsonb, counters jsonb, remote_id, remote_url, error_category, error_code, error_message_key, error_detail_redacted, state_changed_at, published_at, settled_at, notified_at, version | **Unit of publishing**. Indexes: partial (scheduled_at) WHERE state='scheduled'; (delivery_state, next_attempt_at); (delivery_state, next_poll_at); (social_account_id, scheduled_at); (workspace_id, published_at); (platform, remote_id) |
| `post_segments` | target_id, position (0 root), kind (root/reply/first_comment), text, poll jsonb, delay_seconds, external_id, external_url, content_hash, published_at; unique(target_id, position) | Threads, first comments |
| `post_media` | segment_id, media_id, position, alt_text, crop jsonb, cover jsonb; PK(segment_id, position) | FK only, no JSON duplicates |
| `publish_attempts` | target_id, seq, phase, started_at, finished_at, outcome (published/processing/retry/limit/unconfirmed/failed), category, http_status, provider_code, redacted_response jsonb, media_snapshot jsonb, duration_ms | Append-only; surfaced via API |
| `post_recurrences` | group_id PK, rrule-lite (frequency, interval, remaining), anchor_at | v1 |
| `approvals` | group_id, requested_by, requested_at, decided_by, decided_at, decision, reason, queue_position_on_approve | v1 |
| `post_notes` (+ mentions) | group_id, user_id, body | v1 |
| `labels`, `post_group_labels` | name, color | v1 |

**Media**

| Table | Key columns | Notes |
|---|---|---|
| `media_assets` | workspace_id, uploaded_by, kind (image/video/gif/document), storage_key, mime, byte_size, width, height, duration_ms, fps, video_codec, audio_codec, checksum_sha256, source (upload/url/ai), source_url, status (pending_upload/processing/ready/failed), failure_code, deleted_at | Probe at upload |
| `media_variants` | asset_id, purpose (thumb/platform_jpeg/story_canvas/transcode), platform, storage_key, width, height, byte_size, expires_at | Hosted derivatives; GC after target settles |

**Events, webhooks, audit, notifications**

| Table | Key columns | Notes |
|---|---|---|
| `events` (outbox) | id (uuidv7 = event id), organization_id, workspace_id, type, subject_type, subject_id, api_version, payload jsonb, occurred_at | Single source for webhooks, `/v1/events`, audit feed |
| `webhook_endpoints` | workspace_id, url, description, event_types text[] (supports `*`, `post.*`), secret_enc, secondary_secret_enc, secondary_expires_at, status (active/paused/disabled), paused_reason, consecutive_failures, first_failure_at, last_success_at | |
| `webhook_deliveries` | endpoint_id, event_id, status (pending/in_flight/succeeded/failed/buffered/abandoned), attempt_count, next_attempt_at, last_response_status, last_response_body (2KB), last_duration_ms, delivered_at; unique(endpoint_id,event_id) | Index (status, next_attempt_at) |
| `webhook_attempts` | delivery_id, n, sent_at, response_status, duration_ms, error | Log, 30-day retention |
| `audit_log` | organization_id, workspace_id, actor_type (user/api_key/oauth_client/system), actor_id, action, subject_type, subject_id, changes jsonb, ip, user_agent | Agency tier |
| `notification_preferences` | user_id, event_type, channel; PK all three | Rows, not columns |

**Analytics (Phase 7)**: `analytics_publications` (identity_key, remote_id, target_id unique, origin ours/native, permalink), `analytics_publication_daily` (typed hot columns + `extra jsonb`, provenance; PK(publication,date)), `analytics_account_daily`, `analytics_sync_cursors`.

### 5.2 Relations (short)

`organizations 1─* workspaces 1─* social_accounts 1─1 social_account_credentials`; `workspaces 1─* post_groups 1─* post_targets 1─* post_segments 1─* post_media *─1 media_assets`; `post_targets 1─* publish_attempts`; `events 1─* webhook_deliveries *─1 webhook_endpoints`.

### 5.3 Target delivery state machine

Transitions only through `packages/db/transitions.ts`: `UPDATE post_targets SET … WHERE id=$1 AND delivery_state = ANY($expected) AND version=$v RETURNING *`. Every transition writes an `events` row in the same transaction.

| State | Meaning | Exits |
|---|---|---|
| `draft` | Not scheduled | → `scheduled`, `pending_approval` (group level), deleted |
| `scheduled` | Waiting for `scheduled_at` | → `queued` (dispatcher), `draft` (unschedule), `cancelled` |
| `queued` | Claimed, job enqueued with `attempt_seq` | → `publishing`; → `scheduled` if job lost (sweeper, after 5 min) |
| `publishing` | Worker executing a step | → `published`, `processing`, `waiting_retry`, `waiting_limit`, `pending_review`, `unconfirmed`, `failed` |
| `processing` | Remote accepted, polling (IG/Threads containers, TikTok, X media, video) | → `published`, `failed`, `waiting_retry` (poll budget spent on resumable cause), `unconfirmed` |
| `waiting_retry` | Transient error; `next_attempt_at` set | → `queued` (dispatcher) |
| `waiting_limit` | Rate limit / quota; `next_attempt_at` = network reset | → `queued`; → `failed` after 3 limit refusals |
| `pending_review` | Network moderating (GBP, some TikTok/YouTube) | → `published`, `rejected` |
| `unconfirmed` | Final non-idempotent step had ambiguous outcome | → `published` (reconcile found it, or user confirms with URL), → `queued` (user/agent explicitly retries with `confirm_not_published=true`), → `failed` |
| `published` (terminal) | remote_id stored | → `removed_on_network` (reconcile) |
| `failed` (terminal) | Category + code | → `queued` only via explicit audited `retry` (keeps checkpoints only for resumable categories) |
| `rejected` (terminal) | Network refused after review | → none |
| `cancelled` (terminal) | User cancelled before publish | → none |
| `removed_on_network` (terminal) | Deleted on network later | → none |

Group aggregate (derived, not stored as truth): `published` if all targets published; `partially_published` if mixed terminal; `failed` if all failed; else `in_progress`. Fire `post.group_settled` once via `notified_at` compare-and-set.

---

## 6. Publishing engine

### 6.1 Dispatch tick

- Runs every **15 s** in `worker` under `pg_try_advisory_lock(DISPATCH_LOCK)` (only one dispatcher active).
- Claim:
  ```sql
  UPDATE post_targets t SET delivery_state='queued', attempt_seq=attempt_seq+1, state_changed_at=now()
  WHERE t.id IN (
    SELECT id FROM post_targets
    WHERE (delivery_state='scheduled' AND scheduled_at <= now())
       OR (delivery_state IN ('waiting_retry','waiting_limit') AND next_attempt_at <= now())
    ORDER BY coalesce(next_attempt_at, scheduled_at)
    LIMIT 500 FOR UPDATE SKIP LOCKED)
  RETURNING id, platform, attempt_seq;
  ```
- Enqueue `publish:{platform}` with `jobId = ${id}:${attempt_seq}` (BullMQ dedupe). Separate tick for `processing` rows where `next_poll_at <= now()` → `poll:{platform}`.
- Pre-claim filter: skip workspaces with billing hold or account `needs_reauth` (those targets go straight to `failed` with `account_needs_reauth` at their time, after T-30 alerts already fired).
- **Sweepers** (every 5 min): `queued` older than 5 min with no active job → back to `scheduled`/re-enqueue; `publishing` older than 2× lockDuration → `waiting_retry` category `timeout` (resumable); `processing` past poll budget → `unconfirmed` or `failed` per adapter rule.
- Schedule lag SLI = `first publishing.started_at − scheduled_at`, recorded per target.

### 6.2 Queues

| Queue | Concurrency (start, estimate) | Notes |
|---|---|---|
| `publish:{platform}` | X 5, Meta 5, TikTok 3, YouTube 2, LinkedIn 5, Bluesky/Mastodon/Telegram 10 | BullMQ `limiter` per platform; per-account Redis budget |
| `poll:{platform}` | 10 | Cheap status checks |
| `media` | 2 per CPU, separate container with ffmpeg | Probe, derivatives, transcodes |
| `tokens` | 5 | Proactive refresh, verify |
| `webhooks` | 20 | Delivery attempts |
| `reconcile` | 3 | Late ids, pending_review, unconfirmed lookups, removed_on_network |
| `notify` | 5 | Email digests |
| `analytics` | 3 | Phase 7 |

Job options: `attempts: 1` (retries are our transitions), `lockDuration` 5 min, each step < 4 min, long uploads split into chunk steps with checkpoint, `removeOnComplete: {age: 86400}`, idempotent stalled handler.

### 6.3 Worker step

1. `SELECT … FOR UPDATE NOWAIT` the target; exit if state not in (`queued`,`processing`) or `attempt_seq` mismatch.
2. Transition → `publishing` (or stay `processing` for polls).
3. Preflight: account status, scopes vs `capabilities`, token freshness (refresh under lock if expired), media re-validation (skip when resuming a remote checkpoint), per-account budget.
4. `adapter.publish(ctx)` or `adapter.poll(ctx)`; adapter calls `ctx.saveCheckpoint()` after **every** remote side effect (single-row UPDATE, committed immediately).
5. Map `StepResult` / `ClassifiedError` → transition (6.5).
6. Write `publish_attempts` row, `events` row, usage event (X post, X link).
7. Follow-ups (`afterPublish`): first comments with delay, covers, late-id resolution — each a separate job; failures become warnings on a published target, never failure.
8. Group finalize (lock group row, compute aggregate, notify once).

### 6.4 Adapter interface

```ts
export interface PlatformAdapter<Opts = unknown, Ckpt = unknown> {
  readonly platform: Platform;
  readonly capabilities: PlatformCapabilities;          // contentTypes, maxChars, maxMedia, mediaRules, threads, polls, altText, firstComment, nativeIdempotency
  readonly optionsSchema: z.ZodType<Opts>;              // per content type, used by API/MCP/composer
  readonly refreshStrategy: 'rotate' | 'extend' | 'none' | 'app_password';

  // Auth
  authorizeUrl(input: { state: string; redirectUri: string; scopes: string[] }): Promise<AuthStart>;
  exchangeCode(input: CallbackInput): Promise<ConnectedIdentity[]>;  // may return several pages/accounts to pick from
  refresh?(cred: Credentials): Promise<TokenSet>;
  verify(account: AccountCtx): Promise<'ok' | 'dead' | 'unavailable'>;

  // Publishing
  validate(target: TargetDraft, media: MediaInfo[], account: AccountCtx): ValidationIssue[]; // pure, sync
  prepareMedia?(target: TargetDraft, media: MediaInfo[]): Promise<PreparedMedia[]>;           // derivatives + cleanup handles
  publish(ctx: PublishContext<Opts, Ckpt>): Promise<StepResult<Ckpt>>;                         // resumable from ctx.checkpoint
  poll?(ctx: PublishContext<Opts, Ckpt>): Promise<StepResult<Ckpt>>;
  findExisting?(ctx: PublishContext<Opts, Ckpt>): Promise<RemoteRef | null>;                   // used to resolve 'unconfirmed'
  afterPublish?(ctx: PublishContext<Opts, Ckpt>): FollowUpJob[];
  classify(err: ProviderError, phase: Phase): ClassifiedError;                                 // pure, fixture-tested
  limits?(account: AccountCtx): Promise<RateBudget | null>;                                    // e.g. IG content_publishing_limit
}

export type Phase = 'auth' | 'media_upload' | 'container_create' | 'final_commit' | 'poll' | 'follow_up';

export type StepResult<C> =
  | { kind: 'published'; remoteId: string; url: string; segments?: SegmentResult[]; warnings?: Warning[] }
  | { kind: 'processing'; checkpoint: C; pollAfterSec: number; budgetKey: string; maxPolls: number }
  | { kind: 'pending_review'; remoteId?: string; checkpoint: C }
  | { kind: 'unconfirmed'; checkpoint: C; reason: string };

export interface ClassifiedError {
  category: 'transient' | 'rate_limit' | 'auth_dead' | 'permission' | 'media' | 'content' | 'platform_flake' | 'unknown';
  code: string;                 // our stable error code, e.g. 'ig.daily_limit', 'x.duplicate_content'
  providerCode?: string;
  retryAt?: Date;               // parsed from headers/body
  userCaused: boolean;          // false -> report to Sentry
  phase: Phase;
  messageKey: string;           // i18n key for human + agent message
  fix?: 'reconnect' | 'shorten_text' | 'change_media' | 'wait' | 'contact_support';
}
```

PublishContext provides: `target`, `segments`, `media` (prepared URLs on our CDN), `account` (decrypted token via `getAccessToken()` which refreshes under lock), `checkpoint`, `saveCheckpoint(c)`, `http` (shared client with redaction, timeouts, memory-safe streaming), `log`.

Phase-aware rule: `transient` in `media_upload`/`container_create` → auto retry; `transient` in `final_commit` without native idempotency → `unconfirmed` (then `findExisting()` reconcile); idempotent calls (polls, Threads publish of an existing container, Mastodon with `Idempotency-Key`) → retry.

### 6.5 Retry policy per cause (own counters in `counters`)

| Cause | Policy | Budget | After budget |
|---|---|---|---|
| transient, before remote object | 1m, 2m, 5m, 10m, 10m, 10m | 6 / ~40 min | `failed` (`transient_exhausted`, resumable) |
| processing poll (IG/Threads/Pinterest) | every 60s | ~2h | `unconfirmed` or `failed` per adapter |
| processing poll (TikTok) | 5s, 30s, 60s then every 60s; never re-init | 1h | `unconfirmed` |
| X media STATUS | `check_after_secs` (≤30s) in-step up to 90s, then 60s polls | 30 polls | re-upload once (ids expire ~24h), then `failed` |
| media download / CDN | 1, 2, 5, 10 min | 4 | `failed` (`media_unreachable`) |
| rate limit / quota | max(network reset, 1h→2h→4h), cap 24h | 3 | `failed` (`rate_limited`) |
| platform flake (e.g. Pinterest code 1, Bluesky video job) | 2m ×5 | own key | `failed` |
| token expired mid-step | refresh under lock, retry step once | 1 | account → `needs_reauth`, target `failed` (`account_needs_reauth`) |
| platform outage (circuit open) | hold, re-check every 5 min | up to 6h | `failed` (`platform_unavailable`, resumable) |
| auth_dead / permission / media / content | no retry | 0 | `failed` immediately with `fix` hint |
| ambiguous final commit | `findExisting()` at 2, 10, 30 min | 3 | stays `unconfirmed`, human/agent decides |

Before any long wait, drop expiring remote ids (X media ids, TikTok publish_id) from checkpoint; keep thread segment progress. Reset parser reads `Retry-After`, `x-rate-limit-reset`, `x-*-24hour-reset`, `ratelimit-reset`, `x-ratelimit-reset(-after)`, body `retry_after`/`parameters.retry_after`, Meta `X-Business-Use-Case-Usage`; ≥1e9 = epoch, else seconds; latest future wins.

### 6.6 Tokens

- **Lock**: `pg_advisory_xact_lock(hashtext(account_id))` around refresh; re-read credentials inside lock; skip if `refreshed_at` changed since read.
- **Verify before rotate** on single-use refresh platforms (X, Bluesky): refresh only if expired or a verify call returns 401.
- **Proactive windows** (tokens cron every 15 min): `rotate` → 30 min before expiry; `extend` (IG, Threads, FB user tokens) → weekly and at T-24h; null expiry → assume 60 days, never null. LinkedIn personal (60 days, no refresh for non-partners) → alerts only.
- **Alerts**: `account.token_expiring` at T-7d, T-2d, T-1d for non-refreshable tokens (LinkedIn), with hosted re-auth link; `account.needs_reauth` on dead; email + webhook + dashboard banner; digest cooldown 60 min.
- **Classify refresh**: network error/5xx/429 → unavailable (never disconnect); other 4xx → dead, with per-provider overrides (TikTok dead token in 200 body; Meta transient codes 1/2/4/17/32 in 4xx; non-JSON = transient).
- Never persist a blank token. Refresh timeouts generous (30 s) because abandoning an in-flight refresh loses a single-use token.
- **Pre-publish verify**: targets due in ≤30 min whose account was not verified in last 40 min → `verify()`; on dead, alert immediately (agent has 30 min to get the human to re-auth).

### 6.7 Media

- Upload: presigned R2 PUT (≤5 GB multipart) or `POST /v1/media/import` (URL, async, `media.ready` event). Checksum + MIME sniff from bytes.
- Probe at upload (sharp metadata / ffprobe): dimensions, duration, codecs, fps, bitrate, rotation, HEIC → JPEG.
- `validate()` per (platform, content_type) uses the probe: size, ratio, duration, codec, count, alt-text length. Runs in composer, at `validate`/create, and again in worker.
- Derivatives per platform: JPEG for IG, ≤976 KB for Bluesky, ≤1080 px photos for TikTok PULL_FROM_URL, 9:16 story canvas, optional ffmpeg normalize (H.264 high, AAC, yuv420p, faststart) for Reels/TikTok/Shorts when probe fails spec.
- Served from `media.[product].com` (verified for TikTok). Derivatives GC'd only after target settles; cleanup errors swallowed and logged.
- Chunked uploads stream from disk; X 1 MB chunks, YouTube 8 MB resumable, LinkedIn per upload instructions; free buffers between chunks.

### 6.8 Reconcile loops

| Loop | Cadence | Does |
|---|---|---|
| `unconfirmed` resolver | 2/10/30 min | `findExisting()` (e.g. list recent posts, match by our stored container id or exact text + time window, never "latest"); resolve or leave for human |
| `pending_review` | 5 min, 24h ceiling | GBP/TikTok/YouTube state |
| Late remote ids | 15 min, up to 30 days | TikTok video id after moderation |
| Removed on network | daily for 30 days post-publish (piggybacks on analytics later) | → `removed_on_network`, event |
| Webhook redelivery | 1 min | `webhook_deliveries` due |
| Stuck sweeper | 5 min | See 6.1 |
| Canary | every 2h per platform | Post + delete on sandbox accounts; feeds status page |

### 6.9 Platform gotchas checklist (verify each against official docs when building the adapter)

- [ ] **X**: refresh tokens single-use and rotating; ~2h access tokens; 1 MB media chunks (5 MB → 413); FINALIZE body `{}`; STATUS via `command=STATUS` query; media ids as strings; duplicate content = 403 content error; $0.015/post, $0.20 with URL (meter both); detect MIME from bytes.
- [ ] **Bluesky**: `refreshSession` must be bodyless; mention facets need DIDs and **UTF-8 byte** offsets; send `aspectRatio`; images ≤976 KB; video via video service with service-auth scoped to the user's PDS; link cards built client-side (thumb uploaded as blob); check for existing reply before resuming a thread.
- [ ] **Mastodon**: per-instance app registration; plain text (strip HTML); use `Idempotency-Key` header; array params as `id[]=`; only 401 = dead token.
- [ ] **Telegram**: bot must be channel admin; caption max 1024 (send media then text if longer); 5 MB photo / 20 MB other via URL; 401 = our bot token broken, never disconnect user.
- [ ] **LinkedIn**: escape "little text" reserved chars (`\ | { } @ [ ] ( ) < > # * _ ~`) except URLs/hashtags or posts silently truncate with 201; wait for asset AVAILABLE before posting; no link scraping (build card from OpenGraph); `feed/update/{urn}` URLs; comments text-only via socialActions, 404 right after post = not yet available; monthly API versions (202601 sunsets 2027-01-15); personal and CMA apps separate.
- [ ] **Instagram**: container → status → publish; containers expire 24h; JPEG only; 2207027 "not ready" = keep container and retry; daily limit 2207042, read live `content_publishing_limit`; user-fixable subcodes hide under transient codes 1/4 (check documented ones first); blank id from publish = pending; never guess media id from `/media` list; carousel child failure handling; Meta fetches media by public URL.
- [ ] **Facebook Pages**: form-encoded (JSON drops `attached_media`); omit null `message` (error 197); Reels/Stories via rupload `upload_url` + `file_url` header; Page Stories video-only; links unfurl only via `link`; never resend thumbnail after transient error.
- [ ] **Meta generally**: codes 4/17 rate limits arrive as 4xx OAuthException (don't disconnect); 190 + subcodes 458/459/460/463/464/467 = dead; BUC limits as 400; non-JSON body = transient.
- [ ] **Threads**: containers can be "not found" just after creation and expire 24h → recreate up to 3×; 250 posts/24h; publish is idempotent on existing container; 60-day tokens must be refreshed before expiry (no grace).
- [ ] **TikTok**: audit requires creator_info nickname shown, privacy dropdown with no default, interaction toggles off by default, music consent line; PULL_FROM_URL needs verified domain; photos >1080 px rejected; creator_info body `{}`; `invalid_publish_id` can arrive for successful publishes (treat as pending 5 min, never re-init); video id only after moderation and only for public posts; ~15 posts/day across all apps; dead tokens can come as 200; bare 401 may be scopes; pre-audit posts private.
- [ ] **YouTube**: resumable upload; 5xx on final chunk = `unconfirmed` (never re-upload); Shorts ≤3 min need title; 502 returns HTML (never show it); quota 10k units/day, verify `videos.insert` cost; private until audit; cover via follow-up after processing.
- [ ] **Pinterest** (later): spurious 400 code 1 succeeds minutes later (own retry counter); video pins need cover; processing > 5 min.
- [ ] **Google Business** (later): 200 before review → `pending_review`; location pageSize silently clamped to 20; unknown states = pending.
- [ ] **All**: APIs accept wrong payloads silently (JSON vs form, null vs omitted, `[]` vs `{}`) → contract tests assert exact request shape; never show raw provider body for 5xx; redact tokens in URLs and bodies; log media snapshot (url, mime, size) with every failure.

---

## 7. Public API, MCP, webhooks

### 7.1 REST conventions

- Base `https://api.[product].com/v1`; `Authorization: Bearer sk_live_…|sk_test_…` (test mode = sandbox adapters that never hit networks); optional `[Product]-Version: 2027-01-01` date header.
- JSON only, ISO 8601 UTC, cursor pagination `?limit=&cursor=` → `{data, has_more, next_cursor}` (filters bound into cursor).
- `Idempotency-Key` on every POST (SDKs auto-generate); replay returns original response; body mismatch → 422.
- Errors: `{error:{type, code, message, param, doc_url, request_id, fix}}`; RFC 9457-compatible content type available.
- Headers: `Request-Id`, `RateLimit-Limit/Remaining/Reset`, `Retry-After` on 429.
- Rate limits (start, estimate): 600 req/min per workspace, 120 creates/min; MCP 240/min per token. Publish higher than Postiz's 100 create/hour.

### 7.2 Endpoints

| Group | Endpoints | Phase |
|---|---|---|
| Identity | `GET /me` (key, workspace, scopes, plan, usage) | MVP |
| Platforms | `GET /platforms` (capability matrix, option schemas as JSON Schema), `GET /platforms/{p}` | MVP |
| Accounts | `GET /accounts`, `GET /accounts/{id}`, `DELETE /accounts/{id}`, `POST /accounts/{id}/verify`, `GET /accounts/{id}/options/{kind}` (TikTok creator_info, boards…) | MVP (options v1) |
| Connect | `POST /connect-links` (platforms[], redirect_url, expiry) → hosted URL; same for re-auth (`account_id`) | MVP |
| Posts | `POST /posts` (group + `targets[]` with per-target overrides, `segments[]`, `schedule: {at} | {queue:'next'|'top'} | 'now'`, `external_ref`), `POST /posts/validate` (dry run, per-target issues + budgets), `GET /posts`, `GET /posts/{id}`, `PATCH /posts/{id}`, `DELETE /posts/{id}` (`?also_remote=true` where supported, later) | MVP |
| Post actions | `POST /posts/{id}/schedule`, `/unschedule`, `/publish-now`, `/cancel`; per target `POST /targets/{id}/retry`, `/confirm` (resolve unconfirmed: `{published_url}` or `{not_published:true}`) | MVP |
| Attempts | `GET /targets/{id}/attempts` (redacted attempt log) | MVP |
| Preview | `GET /posts/{id}/preview` (final text per target after escaping/truncation, lengths) | v1 |
| Media | `POST /media` (→ presigned URL), `POST /media/{id}/complete`, `POST /media/import` (URL, async), `GET /media/{id}`, `DELETE /media/{id}` | MVP |
| Queue | `GET/PUT /accounts/{id}/slots`, `GET /accounts/{id}/queue`, `PUT /accounts/{id}/queue/order` | v1 |
| Calendar | `GET /calendar?from&to&account_ids` | v1 |
| Approvals | `POST /posts/{id}/request-approval`, `/approve`, `/reject` (reason stored), `GET /approvals` | v1 |
| Webhooks | `GET/POST /webhook-endpoints`, `GET/PATCH/DELETE /webhook-endpoints/{id}`, `/test`, `/rotate-secret` (grace), `/enable`, `GET /webhook-endpoints/{id}/deliveries`, `POST /webhook-deliveries/{id}/redeliver`, `POST /webhook-endpoints/{id}/redeliver?since=` (bulk) | MVP |
| Events | `GET /events?type&since&cursor` (polling/reconciliation, Zapier triggers) | MVP |
| Keys | `GET/POST/DELETE /api-keys` (scoped) | MVP |
| Usage | `GET /usage` (posts, X credits, AI credits, limits) | MVP |
| Workspaces (agency) | `GET/POST /workspaces`, `X-Workspace-Id` with org-level keys | Phase 7 |
| Analytics | `GET /analytics/overview`, `/accounts/{id}`, `/posts/{id}` | Phase 7 |
| AI | `POST /ai/rewrite` (per-platform fit), `POST /ai/alt-text` (credits) | v1 |

Scopes: `posts:read`, `posts:write`, `posts:publish`, `media:write`, `accounts:read`, `accounts:connect`, `webhooks:manage`, `analytics:read`, `admin`. Non-admin keys respect `requires_approval`.

### 7.3 MCP server

`https://mcp.[product].com/mcp`, Streamable HTTP, OAuth 2.1 + DCR + PKCE (+ CIMD when clients support), scopes mirror REST; API-key bearer also accepted for headless agents (header only, never in URL). Server `instructions`: workflow (whoami → list_accounts → get_platform_rules → validate → create → watch status), UTC, approval behaviour, media options. Tool names snake_case, every tool annotated `readOnlyHint`/`destructiveHint`/`idempotentHint`; structured output schemas from Zod. ChatGPT: anonymous `tools/list`, 401 on `tools/call` returned as tool error with `mcp/www_authenticate`, per-tool `securitySchemes`.

| Group | Tools | Phase |
|---|---|---|
| Context (4) | `whoami`, `list_workspaces`, `list_accounts`, `get_platform_rules` | MVP |
| Posts (11) | `validate_post`, `create_post` (multi-target, draft default unless `schedule` given), `get_post`, `list_posts`, `update_post`, `schedule_post`, `publish_now`, `unschedule_post`, `cancel_post`, `retry_target`, `confirm_target` | MVP |
| Status (2) | `get_post_status` (per-target states + fix hints; supports MCP Tasks pattern), `list_failures` (recent failures with codes) | MVP |
| Media (3) | `import_media_from_url`, `create_upload_url`, `get_media` | MVP |
| Accounts (3) | `get_connect_link`, `verify_account`, `get_account_options` | MVP |
| Webhooks (4, admin) | `list_webhooks`, `create_webhook`, `list_webhook_deliveries`, `redeliver_webhook` | MVP |
| Queue/calendar (4) | `get_calendar`, `list_free_slots`, `set_posting_slots`, `reorder_queue` | v1 |
| Approvals (3) | `list_pending_approvals`, `approve_post`, `reject_post` | v1 |
| AI (2) | `rewrite_for_platform`, `generate_alt_text` | v1 |
| Analytics (3) | `get_analytics_overview`, `get_post_metrics`, `top_posts` | Phase 7 |
| Resources | `platform-rules://{platform}`, `accounts://list`, `workspace://brand-guide` | v1 |
| Prompts | `plan_week`, `thread_from_url`, `weekly_recap` | v1 |

~31 MVP tools, ~45 at v1. Open-source the MCP wrapper (MIT) as `[product]-mcp` for local stdio use with an API key.

### 7.4 Webhooks

**Events** (wildcards `*` and `post.*`):

| Namespace | Events | Phase |
|---|---|---|
| post | `post.created`, `post.updated`, `post.scheduled`, `post.unscheduled`, `post.cancelled`, `post.group_settled` (with aggregate) | MVP |
| target | `target.publishing`, `target.processing`, `target.retrying` (with next_attempt_at, cause), `target.published`, `target.failed` (code, fix), `target.unconfirmed`, `target.rejected`, `target.removed_on_network` | MVP (removed: v1) |
| account | `account.connected`, `account.token_expiring` (days_left, reauth_url), `account.needs_reauth` (reauth_url), `account.disconnected`, `account.at_risk` (posts due within 1h on unhealthy account) | MVP |
| media | `media.ready`, `media.failed` | MVP |
| approval | `approval.requested`, `approval.approved`, `approval.rejected` | v1 |
| other | `webhook.test`, `webhook.endpoint_paused`, `usage.limit_approaching`, `metrics.updated` (opt-in) | MVP / Phase 7 |

**Delivery semantics**

- Envelope `{id, type, api_version, created_at, workspace_id, data}`; `id` = `events.id`, **stable across retries and replays** (consumers dedupe on it). `data` = full object snapshot (target payload includes group id, external_ref, state, remote_url, error).
- Signature header `[Product]-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, t + "." + raw_body)>`; 5-min tolerance; during rotation both `v1` signatures are sent for a 24h grace window. SDK helpers `verifyWebhook()` in TS/Python.
- Transport: POST JSON, 10s timeout, 2xx = success, redirects not followed, SSRF guard (block private/loopback/link-local/metadata IPs, resolve-then-connect), fixed egress IPs published.
- Retries: exponential with jitter — immediately, 30s, 2m, 10m, 30m, 1h, 3h, 6h, 12h (≈24h, 9 attempts, estimate). Order not guaranteed; `created_at` + object `version` let consumers ignore stale events.
- Auto-pause: endpoint paused after **all deliveries failing for 24h and ≥10 consecutive events**; owner emailed + in-app; while paused, new deliveries stored as `buffered` (up to 7 days / 10k events, estimate). On re-enable, buffered deliveries flush in order. Never drop silently.
- Log: attempts kept 30 days with request headers, status, 2 KB response, duration; manual redeliver (same event id), bulk redeliver since timestamp; test ping logged.
- Reconciliation path: `GET /v1/events` for 30 days so an agent that missed webhooks can catch up.

---

## 8. Product scope

| Area | MVP (public beta, ~wk 10) | v1 (launch, ~wk 16-18) | Later (Phase 7+) |
|---|---|---|---|
| Networks | X, Bluesky, Mastodon, Telegram, LinkedIn personal | + FB Pages, Instagram (feed/reel/story/carousel), Threads, YouTube, TikTok (as approved), LinkedIn Pages (if CMA approved) | Pinterest, GBP, Discord; regional networks untested |
| API | Section 7.2 MVP rows, test mode | Preview, queue, calendar, approvals, AI | Workspaces/org keys, analytics, remote delete |
| MCP | ~31 tools, OAuth + API key | ~45 tools, resources, prompts; directory listings | Analytics tools |
| Webhooks | Full semantics 7.4 | Approval events | metrics.updated |
| Screens | Sign-in/up, onboarding (connect first account → create key → first post), Accounts (health, expiry countdown, reconnect), Posts list (per-target state, attempts drawer), simple Calendar (week/month, read + drag reschedule), minimal Composer, API keys, Webhooks (endpoints, deliveries, replay), MCP connect page, Billing, Usage | Full composer, queue/slot editor, approvals inbox, notes, labels, notifications prefs, team members | Analytics dashboards, client portal, white-label connect, audit log viewer |
| Composer | One body + per-target override, char counters per platform, media upload, threads (X/Bluesky/Mastodon), schedule/now, validate inline | Live previews per network, first comment with delay, TikTok compliant post screen, YouTube title/privacy, crop presets, alt text, link cards | Templates, ideas board, Canva/Drive import |
| Queue slots | — | Weekly slots per account, generate from posts-per-week goal at connect, queue next/top | Learned best times from own analytics |
| Approvals | — | `requires_approval` members/keys, approve/reject with reason, email | Guest approval links for clients |
| AI | — | Rewrite to fit platform, shorten to limit, alt text; credits metered | Brand voice memory, AI weekly report |
| Analytics | — | — | Tapered collection, top posts, CSV, per-target metrics via API |
| Reliability surface | Status page, failure emails, `needs_reauth` emails, attempts log | Monthly public reliability report | SLA on Agency tier |
| Integrations | TS SDK, llms.txt docs | Python SDK, n8n node, Skills repo, GitHub Action, CLI | Zapier, Make |
| Agency | — | — | Workspaces, roles, audit log, white-label connect, flat agency plans |

Explicitly out of scope: social inbox/replies management, ads, listening, generic automation rule builder, self-hosting.

---

## 9. Phased roadmap (2-3 engineers + founder; weeks are estimates)

Phases overlap on purpose: approvals run on calendar time.

| Phase | Weeks | Owner focus |
|---|---|---|
| 0 Day-one admin | 0-2 (and ongoing) | Founder |
| 1 Foundation | 1-3 | All engineers |
| 2 Engine + 5 open networks | 3-8 | Eng A (engine), Eng B (adapters) |
| 3 Dashboard + billing | 6-10 | Eng C (or B) |
| 4 API/MCP/webhooks/SDK | 5-11 (overlaps) | Eng A + C |
| 5 Gated networks | 8-16 (as approvals land) | Eng B + A |
| 6 Launch & GTM | 14-18 | Founder + all |
| 7 Agency + analytics | 18-28 | All |

### Phase 0: Day-one admin (wk 0-2)

Deliverables:
- [ ] Legal entity, business bank, business domain + email (Google Workspace), registered address.
- [ ] Name + trademark search; domains `[product].com`, `api.`, `mcp.`, `media.`, `status.`, `docs.`.
- [ ] Landing page with product description, privacy policy, terms (users responsible for agent actions; AI-content disclosure), data-deletion page + Meta data-deletion callback URL, cookie notice, contact/support address.
- [ ] Company LinkedIn Page (founder super-admin).
- [ ] Meta Business Manager + **Business Verification** submitted; Meta developer app (FB Login for Business, Instagram, Threads) created; tester roles set.
- [ ] LinkedIn: app #1 "Share on LinkedIn" + Sign In (personal); app #2 **new** app requesting Community Management API Development tier.
- [ ] Google Cloud project: OAuth consent screen (brand verification), YouTube Data API enabled, YouTube audit form queued (submit with demo later), GBP access form.
- [ ] TikTok developer app (Content Posting API), domain verification for `media.` domain.
- [ ] X developer account, prepaid credits, monthly spend cap.
- [ ] Pinterest developer app (Trial).
- [ ] Stripe account (products drafted), Resend domain (SPF/DKIM/DMARC), Sentry, Grafana/Axiom, Better Stack, PostHog, GitHub org, 1Password.
- [ ] Sandbox social accounts per network (dedicated test identities, test FB Page, test IG business account, test Telegram channel, Mastodon account on a dev instance, Bluesky test handle).
- [ ] Clean-room rules signed; research notes moved to `docs/research/` marked "ideas only".
- [ ] Recruit 10-20 design partners list (n8n/Make/OpenClaw builders, small agencies).

DoD: all applications submitted with tracking table (platform, submitted date, status, next action); policies live on public URLs; sandbox accounts ready.

### Phase 1: Foundation (wk 1-3)

Deliverables:
- [ ] Monorepo (pnpm + Turborepo), lint/format, tsconfig strict, Vitest, GitHub Actions (typecheck, test, license check, build images).
- [ ] Docker compose dev env (Postgres, Redis, MinIO or R2 dev bucket, Mailpit).
- [ ] `packages/db`: schema for tenancy, keys, accounts, credentials, post_groups/targets/segments/media, attempts, events, webhooks, idempotency, usage; migrations; seed.
- [ ] Transition functions + unit tests for every allowed/forbidden transition.
- [ ] Better Auth (email magic link, Google, GitHub), orgs/workspaces; API key issue/verify/scopes.
- [ ] Envelope encryption + redactor.
- [ ] Hono API skeleton with zod-openapi, error envelope, Request-Id, idempotency middleware, rate limiter, OpenAPI served at `/v1/openapi.json`.
- [ ] R2 presigned upload + `media_assets` + probe job (sharp/ffprobe).
- [ ] `PlatformAdapter` interface + shared HTTP client + rate-limit header parser + fixture recorder.
- [ ] Bluesky adapter hello world (text post via app password).
- [ ] Staging environment on Hetzner + Vercel preview; Sentry wired.

DoD: from a curl call with an API key, a text post reaches a sandbox Bluesky account via queue; CI green; staging deploy on merge.

### Phase 2: Publishing engine + 5 open networks (wk 3-8)

Deliverables:
- [ ] Dispatcher tick, per-platform queues, worker step, sweepers, group finalize.
- [ ] Retry policy table, per-cause counters, `waiting_limit`, circuit breaker per platform.
- [ ] `unconfirmed` handling + `findExisting` + `confirm`/`retry` actions.
- [ ] Token service: lock, verify-before-rotate, proactive cron, alerts (email), `needs_reauth`.
- [ ] Hosted connect links + OAuth callbacks (and Bluesky/Mastodon/Telegram custom connect screens).
- [ ] Adapters with validate/publish/poll/classify + recorded fixtures: **X** (text, images, video chunked, threads), **Bluesky** (text, images, video, threads, link cards, facets), **Mastodon** (text, media, threads, idempotency key), **Telegram** (text, photo/video/album, long caption split), **LinkedIn personal** (text, image, video, document later; escaping).
- [ ] Media derivatives per platform; GC.
- [ ] `publish_attempts` log; usage events (X post/link).
- [ ] Canary job for the 5 networks every 2h.

DoD: 7-day soak on staging with canaries ≥99.5% success; chaos suite (6.x, section 11) passes; kill -9 a worker mid-publish and Redis FLUSHALL both produce zero duplicate posts and zero lost targets; every adapter has ≥15 fixture-based classify tests.

### Phase 3: Dashboard + billing (wk 6-10)

Deliverables:
- [ ] Onboarding flow (connect account → create key or connect MCP → first post), accounts page with health/expiry, posts list with per-target state and attempts drawer, calendar (week/month, drag reschedule), minimal composer with validate, API keys, webhooks pages, usage page.
- [ ] Stripe: Checkout, customer portal, subscription quantity = connected accounts above included, Meters for X and AI credits, entitlement checks centralized in `packages/billing` (402 `plan_limit` with upgrade URL).
- [ ] Free tier limits; prepaid X credit top-up.
- [ ] Transactional emails: welcome, target failed (batched), needs_reauth, token_expiring, account at risk, webhook endpoint paused, usage limit.

DoD: a design partner self-serves signup → paid plan → connects 3 accounts → posts via dashboard, without help; Stripe test clocks verify proration and meter dedupe.

### Phase 4: API/MCP/webhooks/SDK (wk 5-11)

Deliverables:
- [ ] Full MVP REST surface (7.2) with OpenAPI; test mode (`sk_test_`) with simulated adapters incl. forced failures (`?simulate=rate_limit` etc.).
- [ ] Webhook delivery service (7.4): signing, backoff, buffer while paused, dual-secret rotation, logs, redeliver, bulk redeliver, SSRF guard; `/v1/events`.
- [ ] MCP server (`apps/mcp`): OAuth 2.1 + DCR + PKCE, ~31 tools, annotations, ChatGPT auth challenge, API-key mode; tested in Claude, Claude Code, ChatGPT, Cursor.
- [ ] TS SDK generated + `verifyWebhook` helper; published to npm (MIT).
- [ ] Docs site: quickstart (first post in 5 min), concepts (states, errors, idempotency, webhooks), per-platform pages, error code reference (generated from `packages/schemas`), llms.txt/llms-full.txt/`.md` pages, MCP client guides.
- [ ] **Public beta** to design partners on 5 networks (~wk 10).

DoD: an agent in Claude Desktop connects via OAuth and schedules a thread to X and Bluesky end-to-end; webhook consumer receives every transition with valid signature; contract tests verify OpenAPI matches responses; 10+ design partners posting daily.

### Phase 5: Gated networks as approvals land (wk 8-16)

Build against tester/sandbox access first; record review screencasts as soon as each flow works.

| Network | Build (dev wks, estimate) | Review deliverable | Ship gate |
|---|---|---|---|
| Facebook Pages | 1 | Screencast of connect + post; permissions justification | Meta Advanced Access |
| Instagram (feed/reel/story/carousel) | 2 | Screencast incl. container status UX | Meta Advanced Access |
| Threads | 1 | Screencast | `threads_content_publish` approved |
| YouTube | 1.5 | Demo video, privacy flow, audit form | Audit passed (until then: uploads private, labelled) |
| TikTok | 2 (incl. compliant post screen in composer + API `creator_info` enforcement) | Audit with full UX | Audit passed (until then: private only, ≤5 users/day) |
| LinkedIn Pages (CMA) | 1 | Narrated screencast, Development → Standard tier | CMA Standard |

DoD per network: adapter + fixtures + canary green for 7 days; review approved; feature flag on for all workspaces; per-platform docs page. Stop-gap: if a design partner needs IG before approval, route via an aggregator per-workspace (margin-negative; time-boxed).

### Phase 6: Launch & GTM (wk 14-18)

Deliverables:
- [ ] Public launch once Meta is live: Product Hunt (agent-first message), Show HN, Reddit, Dev.to/Medium posts, coordinated open-source launch week for MCP server/CLI/SDKs/Skills repo.
- [ ] Directory submissions: Claude connector directory, ChatGPT apps, official MCP registry, Smithery/other registries, ClawHub skill, Context7 docs mirror.
- [ ] n8n community node, Python SDK, GitHub Action ("social posts as code"), CLI.
- [ ] Programmatic pages: every agent/tool × network ("post to LinkedIn from Cursor"), comparison pages (vs Publora, Postiz, Ayrshare, Zernio, Buffer), 3-5 free tools (character counter per platform, UTM builder, image size checker).
- [ ] Public status page per platform; first monthly reliability report (success rate per platform, median/p95 schedule lag, webhook delivery success, mean time to `needs_reauth` alert).
- [ ] Revenue verification (TrustMRR) and build-in-public cadence.

DoD: listed in ≥1 major MCP directory; 100 paying accounts (target, estimate); reliability report published.

### Phase 7: Agency + analytics (wk 18-28)

Deliverables:
- [ ] Workspaces per client, org-level keys with `X-Workspace-Id`, roles, approvals + guest approval links, audit log viewer, white-label connect flow (custom logo/domain), flat Agency plan.
- [ ] Analytics: tapered collection, `analytics_*` tables, overview/top posts/CSV, API + MCP tools, `metrics.updated`.
- [ ] Pinterest, GBP as approvals land; Zapier/Make apps; learned best times.

DoD: first agency customer with ≥5 client workspaces; first embedded-SaaS customer using white-label connect links.

---

## 10. Pricing, infra cost, team and budget

### 10.1 Pricing (starting hypothesis; validate with design partners)

| Plan | Price | Includes |
|---|---|---|
| Free | $0 | 3 accounts, 30 posts/month, API + MCP + webhooks with retries, all networks except X (or X with own API key) |
| Builder | $19/mo incl. 5 accounts; $3/account for 6-20; $1/account for 21+ | Unlimited posts (fair use), all reliability features, SDKs, test mode, X at cost +10% from prepaid credit, 200 AI credits |
| Agency / Platform | From $79/mo incl. 15 accounts, then ladder | Workspaces, approvals, guest links, white-label connect, audit log, priority support, 99.9% delivery-pipeline SLA (later) |
| Annual | ~25-33% off | Match market |

Fallback test if partners balk: flat $29 unlimited accounts in one workspace (TryPost anchor $19 unlimited, Postiz $29 for 5 channels).

### 10.2 Infra cost (estimates, excl. X fees and AI)

| Scale | Load (assumed) | Setup | Est. monthly |
|---|---|---|---|
| Beta (≤100 users) | ~500 accounts, ~5k posts, ~50 GB media | 1× Hetzner CPX32 (API+workers+Redis), 1× CPX22 media worker, small managed Postgres, R2, Vercel Pro, SaaS free/low tiers | ~$120-200 |
| 1k users | ~5k accounts, ~50k posts, ~500 GB | 2× API, 2× worker, 1-2× media, managed Postgres + replica, Redis, LB | ~$400-700 |
| 10k users | ~50k accounts, ~500k posts, ~5 TB | 3-4 API, 3-6 autoscaled workers, HA Postgres, Redis HA, paid observability | ~$2k-3.5k |

SaaS line items (estimate, monthly at beta → 1k users): Vercel $20 → $50; Sentry $0 → $26-80; Grafana/Axiom $0 → $50-100; Better Stack $0 → $30; Resend $20; PostHog $0; Mintlify $0-150 (or self-host Fumadocs $0); Stainless/Speakeasy $0-250 (or open-source generator $0); Google Workspace $15. Variable: X $0.015/post, $0.20 with URL (pass-through); AI ~$0.004/rewrite (credits).

### 10.3 Team and budget (estimates)

| Role | FTE | Notes |
|---|---|---|
| Founder / PM / compliance / GTM | 1 | Owns approvals, docs, design partners, launch |
| Senior backend (engine, tokens, webhooks) | 1 | Critical hire |
| Full-stack (adapters, media) | 1 | Platform API depth |
| Full-stack (dashboard, billing, MCP) | 0-1 | Can be contractor from wk 6 |
| Designer | 0.2 | Contract: brand, composer, TikTok-compliant screens |

Budget to launch (~18 weeks, estimate): 3 engineers × ~$8-15k/month × 4.5 months ≈ $110-200k (location-dependent); infra + SaaS ≈ $2-4k; legal (entity, policies review, trademark) ≈ $3-8k; design ≈ $5-10k; X credits/test spend ≈ $0.5k; launch marketing ≈ $2-5k. **Total ≈ $125-230k.** A 2-engineer team adds ~4-6 weeks.

---

## 11. Testing and reliability

| Layer | Approach |
|---|---|
| Unit | Transition table (all allowed/forbidden pairs), retry policy calculator, rate-limit header parser, text escapers (LinkedIn little text, Bluesky byte facets), validators per (platform, content_type) |
| Adapter contract tests | Per adapter: recorded fixtures (Polly.js/nock) of real sandbox responses for success, each documented error, async states. Assert **exact outgoing request shape** (form vs JSON, `{}` vs `[]`, omitted vs null). `classify()` table tests from a fixture library of real error bodies (most upstream bugs were classification errors). Re-record monthly; diff alerts on shape change |
| Integration | Testcontainers Postgres + Redis; full pipeline with fake adapters scripted to return sequences (processing ×N, 429 with reset, 5xx at final commit) |
| Sandbox E2E | Nightly real posts to sandbox accounts per network (post + delete), incl. media and threads |
| Chaos | Kill worker mid-step; `FLUSHALL` Redis; Postgres failover; network timeout injected after request sent (must → `unconfirmed`, never duplicate); clock skew; duplicate job delivery; webhook endpoint returning 500/timeout/redirect for 24h then recovering (buffer flush order) |
| Load | 10k targets due in same minute: schedule lag p95 < 60s; 1k webhook deliveries/min |
| API contract | OpenAPI response validation in tests; SDK smoke tests against staging; breaking-change check (oasdiff) in CI |
| MCP | Tool schema snapshot tests; scripted sessions in MCP Inspector; manual checks in Claude/ChatGPT/Cursor each release |
| Security | SSRF tests for webhooks/media import; tenant isolation tests (every query scoped); key hashing; token redaction in logs (grep CI on fixtures) |

**SLOs (targets, estimate)**

| SLI | SLO |
|---|---|
| Publish success excluding user-caused and platform-outage failures | ≥99.5% per platform per 30 days |
| Schedule lag (first attempt − scheduled_at) | p50 < 15s, p95 < 60s |
| Silent failure rate (target terminal with no event/email) | 0 |
| Duplicate posts caused by us | 0 (each incident gets a postmortem) |
| Webhook first-attempt latency | p95 < 10s after transition |
| Webhook eventual delivery (endpoint healthy) | ≥99.99% |
| `needs_reauth` alert after detection | < 5 min |
| API availability | 99.9% |

**Operations**: Better Stack status page with components per platform (fed by canaries + live success rate), API, MCP, webhooks, dashboard; on-call rotation with paging on SLO burn; runbooks per platform outage; monthly public reliability report (per-platform success, lag, webhook success, incidents, platform API changes handled).

---

## 12. Top risks and mitigations

| Risk | Likelihood / impact | Mitigation |
|---|---|---|
| Meta/TikTok/LinkedIn CMA/YouTube review delay or rejection | High / high | File day one; build on tester/private modes; polished screencasts; never reuse rejected LinkedIn app; launch MVP on open networks; time-boxed aggregator stop-gap |
| Token disconnects causing silent failures | High / high (the wedge) | Section 6.6; alerts T-7d; hosted re-auth links; canaries; zero-silent-failure SLO |
| Duplicate posts from retries | Medium / high (trust) | Checkpoints, phase-aware retries, `unconfirmed` state, chaos tests, never guess ids |
| AGPL contamination | Low if disciplined / severe | Section 2 rules, license CI, clean-room log, no source open during implementation |
| Platform pricing/policy shocks (X costs, LinkedIn monthly versions, Reddit-style closures) | High / medium | Pass-through metering; adapter isolation; monthly fixture re-record; version-pin tests; LinkedIn version bump calendar |
| Agent-driven spam gets our app banned | Medium / severe | Per-account/workspace budgets, duplicate-content checks, abuse review queue, ToS making users responsible, AI disclosure flag, kill switch per workspace |
| Shared platform caps (TikTok ~15/day across apps, IG 50-100/24h) | High / low-medium | Read live limits; reject at validate with clear codes; `waiting_limit` |
| Commoditization / price war | High / medium | Compete on measured reliability + agent DX; directories, SDKs, n8n; white-label SaaS segment |
| X / LLM cost overrun | Medium / medium | Prepaid credits, Stripe Meters, spend caps |
| Small team bus factor on engine | Medium / high | Design docs, pairing on engine/tokens, runbooks, ≥80% coverage on `packages/core` and `db/transitions` |
| Better Auth OAuth provider gaps for MCP (DCR/CIMD) | Medium / medium | Spike in week 2; fallback `oidc-provider` |
| Building our own webhook delivery slips | Low / medium | Scoped to ~1.5 dev-weeks; fallback Svix |
| Scope creep (inbox, automations, analytics early) | Medium / medium | Section 8 scope table is the contract; analytics only in Phase 7 |

---

## 13. First 2 weeks checklist

### Week 1

- [ ] Founder: form legal entity; open business bank; register domain + Google Workspace email.
- [ ] Founder: final product name + trademark search; buy domains (`api`, `mcp`, `media`, `status`, `docs` subdomains planned).
- [ ] Founder: publish landing page + privacy policy + terms + data-deletion page (template + lawyer review booked).
- [ ] Founder: create company LinkedIn Page; create Meta Business Manager; **submit Meta Business Verification**.
- [ ] Founder: create X developer account, buy initial credits, set spend cap.
- [ ] Founder: create Google Cloud project, OAuth consent screen, enable YouTube Data API; submit GBP access form.
- [ ] Founder: create TikTok developer app; start domain verification for `media.` subdomain.
- [ ] Founder: create LinkedIn app #1 (Share on LinkedIn + Sign In); create **new** LinkedIn app #2 and request CMA Development tier.
- [ ] Founder: start approvals tracker (platform, prerequisite, submitted, status, next action, owner).
- [ ] Founder: list 30 design-partner candidates; send first 10 outreach messages.
- [ ] All: read and sign `docs/clean-room.md`; move research notes to `docs/research/` labelled "ideas only".
- [ ] Eng A: create GitHub org + monorepo (pnpm, Turborepo, TS strict, ESLint, Vitest), CI (typecheck, test, `pnpm licenses` AGPL block).
- [ ] Eng A: docker compose dev env (Postgres 16, Redis 7, MinIO, Mailpit).
- [ ] Eng A: `packages/db` first schema (tenancy, api_keys, social_accounts, credentials, post_groups, post_targets, post_segments, post_media, media_assets, publish_attempts, events, idempotency_keys) + migrations + seed.
- [ ] Eng A: `transitions.ts` with table of allowed transitions + tests.
- [ ] Eng B: write `PlatformAdapter` interface, `ClassifiedError`, shared HTTP client (timeouts, redaction, streaming), rate-limit reset parser + tests.
- [ ] Eng B: create sandbox accounts (Bluesky, Mastodon, Telegram channel + bot, X test account, LinkedIn test profile).
- [ ] Eng B: fixture recorder script; record first Bluesky fixtures.
- [ ] Eng C (or A): Hono API skeleton, zod-openapi, error envelope, Request-Id, `/v1/openapi.json`.

### Week 2

- [ ] Founder: create Meta developer app (FB Login for Business, Instagram, Threads products); add tester accounts; create test FB Page + IG business account.
- [ ] Founder: create Pinterest developer app (Trial); set up Stripe account + draft products; Resend domain (SPF/DKIM/DMARC); Sentry, Better Stack, PostHog, Grafana/Axiom accounts.
- [ ] Founder: first 3 design-partner calls; validate pricing hypothesis questions and must-have networks.
- [ ] Founder: draft docs IA (quickstart, concepts, errors, webhooks, platforms, MCP guides).
- [ ] Eng A: Better Auth (magic link, Google, GitHub) + orgs/workspaces; API key issue/verify/scopes middleware.
- [ ] Eng A: envelope encryption (`packages/crypto`) + credential storage + redactor tests.
- [ ] Eng A: idempotency middleware + rate limiter.
- [ ] Eng A: spike: Better Auth OAuth provider supports DCR + PKCE for MCP? Decide vs `oidc-provider`.
- [ ] Eng B: Bluesky adapter (connect via app password, text post, classify) + contract tests.
- [ ] Eng B: dispatcher tick prototype (`FOR UPDATE SKIP LOCKED`, deterministic jobId) + `publish:bluesky` worker.
- [ ] Eng C: R2 bucket + presigned upload + `POST /v1/media` + probe job (sharp, ffprobe) in media container.
- [ ] Eng C: `POST /v1/posts` (single target) + `GET /v1/posts/{id}` wired to service layer.
- [ ] All: staging on Hetzner (Docker) + Vercel preview; Sentry in API and worker.
- [ ] **Milestone**: curl with API key → scheduled text post → appears on sandbox Bluesky at the scheduled minute; attempt row and `events` row written; CI green; staging auto-deploys.
- [ ] Retro: update roadmap dates from approvals tracker status.
