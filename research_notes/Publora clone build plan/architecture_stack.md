# Technical architecture, stack and operations for a multi-platform social scheduling + posting API (Publora/Postiz/Ayrshare-style)

Research date: 2026-12-12. Primary sources: Postiz GitHub repo and raw source files, Postiz docs, Mixpost GitHub/Packagist, Cloudflare R2 pricing docs, Stripe metering docs, MCP spec, Meta Instagram Platform docs, Hetzner pricing, Publora homepage. Note: ~20 tool calls were used; some areas (Vercel/Railway/Fly pricing, TikTok/LinkedIn/X media specs, GDPR app-review requirements) were not verified this session and are flagged in Gaps.

## 1. How Postiz and Mixpost architect scheduling, schema, providers, token refresh, retries

### Takeaway
Postiz (the closest open-source analogue, AGPL-3.0) is a pnpm TypeScript monorepo: Next.js frontend + NestJS backend + Prisma/PostgreSQL, and since v2.12.0 uses **Temporal** workflows (replacing BullMQ) for scheduling, retries and token refresh. Each platform is a `SocialProvider` class implementing a common interface (auth URL, authenticate, refreshToken, post, comment, analytics, async pending/finalize). Mixpost is the PHP/Laravel equivalent with Redis + Laravel Horizon queues and MIT-licensed Lite edition.

### Cited Findings
- Postiz tech stack per README: "Pnpm workspaces (Monorepo)", "NextJS (React)" frontend, "NestJS" backend, "Prisma (Default to PostgreSQL)", "Temporal" for workflows, "Resend" for email. License AGPL-3.0; self-hosted edition "Free forever". — [Postiz GitHub](https://github.com/gitroomhq/postiz-app)
- Postiz supported channels listed in README: Instagram, YouTube, Dribbble, LinkedIn, Reddit, TikTok, Facebook, Pinterest, Threads, X, Slack, Discord, Mastodon, Bluesky. — [Postiz GitHub](https://github.com/gitroomhq/postiz-app)
- Postiz `apps/` directory contains: backend, commands, extension, frontend, orchestrator, sdk (listing possibly truncated); shared code lives in `libraries/` (e.g. `libraries/nestjs-libraries`). — [Postiz apps tree](https://github.com/gitroomhq/postiz-app/tree/main/apps)
- Postiz migrated job infrastructure from BullMQ to Temporal at v2.12.0; official docs have a "Migration to Temporal" guide (copy secrets, start new compose stack, copy Postgres data into new volume). Community advice: stay on ≤v2.11.3 to keep BullMQ. — [Postiz migration docs](https://docs.postiz.com/installation/migration); [Railway template](https://railway.com/deploy/postiz-with-temporal) (third-party)
- A Postiz-with-Temporal deployment template lists: Postgres x2 (one for Postiz, one for Temporal), Redis (sessions/caching), Temporal Server, and Elasticsearch (Temporal visibility backend). Temporal UI at localhost:8080, frontend at :4007. — [Railway template](https://railway.com/deploy/postiz-with-temporal) (third-party, not official); [Postiz docker-compose docs](https://docs.postiz.com/installation/docker-compose)
- Postiz Prisma schema (main branch), key models:
  - `Organization`: id, name, `apiKey` (single String? field — no separate ApiKey table), paymentId, allowTrial, isTrailing, shortlink preference, soft-delete `deletedAt`.
  - `User` + `UserOrganization` (role enum SUPERADMIN/ADMIN/USER, unique userId+organizationId) = multi-tenant membership.
  - `Integration` (= connected social account): organizationId, providerIdentifier, type, internalId, `token`, `refreshToken`, `tokenExpiration`, `refreshNeeded`, `inBetweenSteps`, `disabled`, `scopes` (JSON string), customerId, rootInternalId, profile.
  - `Post`: `state` enum (QUEUE, PUBLISHED, ERROR, DRAFT), `publishDate`, `group` (ties together one logical post fanned out to multiple integrations), integrationId, content, `parentPostId` (self-relation for threads/comments), `releaseId`, `releaseURL`, `publishedAt`, `error`, `image`, `settings` (per-platform JSON), `intervalInDays` (recurring), `delay`, `batchId`, `creationMethod`, `automationId`.
  - `Media`: path, type, fileSize, thumbnail, alt, thumbnailTimestamp, `status` (default "ready"), `processingError`.
  - `Webhooks` (url, linked to integrations via `IntegrationsWebhooks`), `Sets`, `Signatures`, `AutoPost` (RSS-style auto posting with `generateContent`), `Subscription` (tier STANDARD/PRO/TEAM/ULTIMATE, `totalChannels`, provider default "stripe"), `Credits` (type default "ai_images").
  — [Postiz schema.prisma](https://raw.githubusercontent.com/gitroomhq/postiz-app/main/libraries/nestjs-libraries/src/database/prisma/schema.prisma)
- Postiz provider/adapter interface (`social.integrations.interface.ts`):
  - `IAuthenticator`: `authenticate({code, codeVerifier, refresh?})`, `refreshToken(refreshToken): Promise<AuthTokenDetails>`, `generateAuthUrl()`, optional `reConnect`, `analytics`, `postAnalytics`, `resolveReleaseId`, `releaseUrl`, `changeNickname`, `changeProfilePicture`.
  - `ISocialMediaIntegration`: `post(id, accessToken, postDetails[], integration): Promise<PostResponse[]>`, optional `postPending`, `comment(...)`.
  - `SocialProvider` adds `identifier`, `name`, `scopes[]`, `maxLength()`, `isBetweenSteps`, `checkValidity(posts, settings, ...)` (per-platform pre-validation), `checkPostStatus` and `finalizePost` returning `'pending' | 'ready' | 'completed'` (async media processing, e.g., IG/TikTok/YouTube), flags `refreshRepeat`, `noRefreshBeforeCall`. A comment notes `finalizePost` "can throw RefreshToken after a mutation" (i.e., token-expiry is signalled via a typed error that triggers refresh-and-retry).
  — [Postiz interface source](https://raw.githubusercontent.com/gitroomhq/postiz-app/main/libraries/nestjs-libraries/src/integrations/social/social.integrations.interface.ts)
- Postiz public surface: public API (docs.postiz.com/public-api), NodeJS SDK `@postiz/node`, n8n custom node, Make.com integration, MCP server, CLI; "Public API & webhooks" in both cloud and self-hosted. — [Postiz GitHub](https://github.com/gitroomhq/postiz-app)
- Mixpost: PHP/Laravel; Lite edition is MIT-licensed open source; Pro/Enterprise are commercial. Features include a queue + calendar for scheduled posts and a media library (images, GIFs, video, stock images). — [Mixpost GitHub](https://github.com/inovector/mixpost)
- Mixpost requires PHP ^8.2 and depends on `laravel/horizon ^5.0` (Redis-backed queue, run under Supervisor) and php-ffmpeg; MySQL 8.0+/MariaDB 10.6+; FFmpeg optional, used for video thumbnails. — [Packagist inovector/mixpost](https://packagist.org/packages/inovector/mixpost); [linux-server-admin wiki](https://wiki.linux-server-admin.com/web-apps/social-media/mixpost/setup) (third-party)

### Inferences
- Recommended core data model (derived from Postiz but normalized for an API product): `organizations/workspaces` → `members` → `social_accounts` (encrypted tokens, expiry, scopes, status `active|needs_reauth|disabled`) → `posts` (logical post, owner, idempotency_key, status) → `post_targets` (one row per post×account: platform-specific settings JSON, scheduled_at, state machine `scheduled→publishing→pending_remote→published|failed|retrying`, attempts, last_error, remote_id, remote_url) → `media_assets` (+ per-platform `media_renditions`). Postiz collapses post and target into one `Post` row with a `group` key; a separate target table is cleaner for an API where one request fans out to N platforms and returns per-platform statuses.
- Two viable scheduler designs: (a) **BullMQ delayed jobs on Redis** — simplest, TS-native, what Postiz used through v2.11; (b) **Temporal** — durable timers, built-in retries, long-running "pending → finalize" polling (IG/TikTok/YouTube processing) modeled naturally; but adds Temporal server + its own Postgres + Elasticsearch (heavier ops; Temporal Cloud is the managed alternative). For an MVP/small team, a Postgres-as-source-of-truth + BullMQ (or pg-boss / Graphile Worker) approach with a minutely "sweeper" that re-enqueues due-but-unqueued targets is lower-ops; migrate to Temporal when multi-step workflows grow. Postiz's own move to Temporal is evidence that the async pending/finalize + token refresh + retry logic becomes painful in plain queues at scale.
- Idempotency: persist the target row before enqueueing; use deterministic job IDs (e.g., `post_target:{id}:attempt:{n}`) and transition state with a conditional UPDATE (`WHERE state='scheduled'`) to prevent double-posting; store `remote_id` immediately after platform success; never auto-retry a non-idempotent platform call whose outcome is unknown (timeout after send) without first checking the platform for the post.
- Token refresh: proactive refresh job (e.g., refresh tokens expiring within N hours) + reactive refresh on a typed `RefreshToken` error, with a per-account mutex (Redis lock) since several providers rotate refresh tokens on use; mark `needs_reauth` and fire a webhook/email when refresh fails (mirrors Postiz `refreshNeeded`).

### Gaps
- Could not read Postiz's Temporal workflow source (orchestrator app) or retry policy values; DeepWiki returned HTTP 429.
- Could not confirm whether Postiz encrypts `token`/`refreshToken` at rest (schema shows plain String fields; encryption could happen in application code — unverified).
- Mixpost DB schema and provider classes not inspected (official requirements page 404'd).

## 2. Media pipeline: storage, transcoding, per-platform validation

### Takeaway
Use Cloudflare R2 (zero egress, important because platforms like Instagram pull media by public URL) with presigned uploads, an ffmpeg worker for thumbnails/transcodes, and per-provider `checkValidity` style validation before scheduling. Postiz models media processing status on the `Media` row and handles async platform-side processing via pending/finalize.

### Cited Findings
- R2 pricing (current page): Standard storage $0.0185/GB-month (pre-2027 PAYG subscriptions keep $0.015 until 2027-03-15); Infrequent Access $0.01/GB-month (30-day minimum, $0.01/GB retrieval); Class A ops $4.50/million; Class B ops $0.36/million; **egress free**; free tier 10 GB-month, 1M Class A, 10M Class B per month. — [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- Instagram Graph API publishing: container flow — `POST /<IG_ID>/media` (image_url/video_url, media_type VIDEO/REELS/STORIES, or `upload_type=resumable` via rupload.facebook.com) → poll `GET /<container>?fields=status_code` (≈once/min, ≤5 min; statuses IN_PROGRESS/FINISHED/PUBLISHED/ERROR/EXPIRED; containers expire after 24h) → `POST /<IG_ID>/media_publish`. Carousels up to 20 children; images must be JPEG only; carousel cropped to first image's aspect ratio (default 1:1). Media must be on a publicly accessible server (Meta fetches via cURL). Limit: 100 API-published posts per 24h moving window (page also mentions 50 in carousel section — internal conflict). Usage via `GET /<IG_ID>/content_publishing_limit`. — [Meta IG content publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing)
- Postiz `Media` model has `status`, `processingError`, `thumbnail`, `thumbnailTimestamp` (suggests async processing/thumbnail generation); providers implement `checkValidity()` and `maxLength()`. — [Postiz schema](https://raw.githubusercontent.com/gitroomhq/postiz-app/main/libraries/nestjs-libraries/src/database/prisma/schema.prisma); [Postiz interface](https://raw.githubusercontent.com/gitroomhq/postiz-app/main/libraries/nestjs-libraries/src/integrations/social/social.integrations.interface.ts)
- Mixpost uses php-ffmpeg; FFmpeg needed to generate video thumbnails at upload. — [Packagist](https://packagist.org/packages/inovector/mixpost)

### Inferences
- Pipeline: client gets presigned PUT URL → upload to R2 → `media.uploaded` event → worker runs ffprobe (duration, codec, dimensions, aspect ratio, bitrate) → stores metadata → generates thumbnail + (on demand) platform renditions (e.g., H.264/AAC MP4, JPEG conversion for IG since PNG/WebP are not accepted) → validation rules table per platform+media type (min/max aspect ratio, duration, size, codec) evaluated at schedule time AND again at publish time.
- Serve media to platforms via short-lived presigned GET URLs or a public R2 custom domain; R2's free egress makes the "platform pulls by URL" pattern cheap.
- Run ffmpeg in a separate worker pool (CPU-bound) so publishing workers aren't starved; at small scale a single 4–8 vCPU Hetzner box suffices.

### Gaps
- Did not verify current TikTok, YouTube, LinkedIn, X, Threads, Pinterest media limits (aspect ratios, max durations/sizes) this session — needs a dedicated per-platform spec table from each platform's docs.

## 3. Public REST API, API keys, webhooks, MCP server, SDKs, n8n/Zapier/Make

### Takeaway
Market leaders expose one unified POST endpoint (content + platforms + media URLs + ISO-8601 scheduleDate), API-key auth, webhooks, SDKs, an MCP server, and n8n/Make/Zapier connectors. Publora's positioning is literally "publishing API for AI agents" with a hosted MCP server; MCP spec's current version is 2026-07-28.

### Cited Findings
- Ayrshare: one REST/JSON API replacing 14 network APIs; `/post` with `post`, `platforms`, `mediaUrls`, `scheduleDate` (ISO 8601 UTC); API key from dashboard; multi-user management on Launch/Business plans; SDKs in multiple languages. Networks: Bluesky, Facebook, Google Business, Instagram, LinkedIn, Pinterest, Reddit, Snapchat, Telegram, Threads, TikTok, WhatsApp, X, YouTube. — [Ayrshare docs intro](https://www.ayrshare.com/docs/introduction)
- Publora: single POST request publishes to all connected platforms ("Zero SDKs to install"); platforms Instagram, TikTok, YouTube, Facebook, Threads, Bluesky, X, Mastodon, LinkedIn, Telegram; hosted MCP at `https://mcp.publora.com` authenticated with API key, 20 personal + 52 agency tools (72); n8n, Zapier, Make listed; webhooks on Pro; pricing per connected account: Starter free (3 accounts, 15 posts/mo), Pro $29.95/mo for 5 accounts with unlimited posts, API+MCP, AI editor, webhooks; Agency from $59/mo (10 accounts, client workspaces). — [Publora](https://publora.com/)
- Postiz: public API, `@postiz/node` SDK, n8n custom node, Make.com integration, MCP server, CLI; self-hosters "point the MCP / CLI at your own instance". Postiz stores a single `apiKey` on Organization. — [Postiz GitHub](https://github.com/gitroomhq/postiz-app); [schema](https://raw.githubusercontent.com/gitroomhq/postiz-app/main/libraries/nestjs-libraries/src/database/prisma/schema.prisma)
- MCP specification latest version 2026-07-28: JSON-RPC 2.0; "Stateless, self-contained requests" with per-request capability negotiation; servers declare capabilities in a `server/discover` result; server features Resources, Prompts, Tools; client feature Elicitation; optional extensions including **Tasks** (async long-running operations with polling and durable handles), Skills over MCP, MCP Apps (inline interactive UI). Security principles: explicit user consent before tool invocation, tool annotations untrusted unless from trusted server. — [MCP specification](https://modelcontextprotocol.io/specification/latest)

### Inferences
- API design: `POST /v1/posts` (Idempotency-Key header required; body: text, per-platform overrides, media IDs or URLs, `scheduled_at`, `targets[]`), `GET /v1/posts/{id}` returning per-target status, `POST /v1/media` (returns presigned upload), `GET /v1/accounts`, `POST /v1/accounts/connect` (returns hosted OAuth link — essential for API customers onboarding their own end users, like Ayrshare's multi-user profiles), `/v1/webhooks`. Use API keys hashed (store prefix + SHA-256), scoped per workspace/profile, rotatable; multiple keys per org (improvement over Postiz single `apiKey`).
- Generate OpenAPI 3.1 from code (e.g., NestJS Swagger, or Hono/Fastify + Zod → OpenAPI) and generate SDKs (TypeScript/Python) with a generator such as Stainless/Speakeasy/openapi-generator; same spec drives docs and an n8n declarative node.
- Webhooks: events `post.published`, `post.failed`, `account.needs_reauth`, `media.processed`; HMAC-SHA256 signed, timestamped, retried with exponential backoff, delivery log; consider a managed service (e.g., Svix) to avoid building retries/portal.
- MCP server: remote Streamable-HTTP MCP server wrapping the same REST service layer (tools: list_accounts, create_post, schedule_post, upload_media_from_url, get_post_status, get_analytics); auth via API key header initially, OAuth for marketplace connectors; the Tasks extension fits "publish and poll status" flows.
- Zapier/Make/n8n: thin wrappers over REST with polling or REST-hook triggers on webhooks.

### Gaps
- Did not fetch Ayrshare's webhooks/idempotency/rate-limit docs or Zapier/Make developer platform docs.
- Did not verify the MCP authorization section (OAuth 2.1 / protected resource metadata) detail in the 2026-07-28 spec.

## 4. AI features: caption generation, repurposing, scheduling suggestions — LLM APIs and cost

### Takeaway
Caption generation/repurposing is a cheap, short-context task; small models cost fractions of a cent per call. Postiz tracks AI usage via a `Credits` table; Publora bundles an AI Editor and Idea Generator in Pro.

### Cited Findings
- Aggregator-reported prices (verify on vendor pages): Claude Haiku 4.5 $1.00 input / $5.00 output per million tokens; GPT-5 mini $0.25 / $2.00; Gemini 2.5 Flash-Lite $0.10 / $0.40; newer Gemini Flash versions reported at $1.50/$7.50 (sources conflict). — [anotherwrapper Haiku 4.5 vs GPT-5 mini](https://anotherwrapper.com/tools/llm-pricing/claude-haiku-4-5-20251001/gpt-5-mini-2025-08-07); [pricepertoken Haiku 4.5](https://pricepertoken.com/pricing-page/model/anthropic-claude-haiku-4.5); [anotherwrapper Flash-Lite](https://anotherwrapper.com/llm-pricing/gemini-2.5-flash-lite/claude-haiku-4-5-20251001)
- Postiz `Credits` model (type default "ai_images") and `AutoPost.generateContent` flag show AI usage metered internally. — [Postiz schema](https://raw.githubusercontent.com/gitroomhq/postiz-app/main/libraries/nestjs-libraries/src/database/prisma/schema.prisma)
- Publora Pro includes "AI Editor" and an "AI Idea Generator" that learns from past posts. — [Publora](https://publora.com/)

### Inferences
- Cost per call (assume ~1,500 input + 500 output tokens for "rewrite this post for LinkedIn, X and Threads"): Haiku 4.5 ≈ $0.004; GPT-5 mini ≈ $0.0014; Flash-Lite ≈ $0.00035. Even 100 AI calls/user/month at 10k users on Haiku ≈ $4k/mo, so meter with credits or cap per tier; most users will be far below that.
- Use an abstraction (e.g., Vercel AI SDK or OpenRouter) to swap providers; image generation (Postiz `ai_images` credits) is the expensive item and should be credit-metered.
- "Best time to post" suggestions: start with heuristics from the account's own analytics (engagement by hour-of-week), not an LLM.

### Gaps
- Vendor pricing pages not fetched directly; aggregator figures conflict for Gemini versions. Verify on anthropic.com/pricing, openai.com/api/pricing, ai.google.dev/pricing before finalizing.

## 5. Auth/multi-tenancy, billing/metering, token encryption, GDPR/app review

### Takeaway
Multi-tenant via organization/workspace rows with membership roles (Postiz: `UserOrganization` with SUPERADMIN/ADMIN/USER). Bill per connected account (Publora, Postiz `totalChannels`) with Stripe subscriptions; add Stripe Meters for overage/API/AI usage.

### Cited Findings
- Postiz tenancy: `Organization` + `UserOrganization` (role, disabled) + all domain tables keyed by `organizationId`; `Subscription` with tier, period, `totalChannels`, provider "stripe"; `Credits` for AI. — [Postiz schema](https://raw.githubusercontent.com/gitroomhq/postiz-app/main/libraries/nestjs-libraries/src/database/prisma/schema.prisma)
- Stripe usage billing: configure a Meter, send meter events (`POST /v1/billing/meter_events` with event_name, `payload[value]`, `payload[stripe_customer_id]`, optional timestamp within past 35 days / ≤5 min future); `identifier` field for idempotency/dedup; processed asynchronously; live-mode limit 1,000 calls/s per account and one concurrent call per customer per meter; v2 meter event streams allow 10,000 req/s with 100 events/request (15-min session tokens); dimension limits 10,000 unique combos/hour per meter and 100 per customer; errors surfaced via `v1.billing.meter.error_report_triggered` thin events. Recommends pre-aggregating usage. — [Stripe recording usage](https://docs.stripe.com/billing/subscriptions/usage-based/recording-usage-api)
- Publora prices per connected account, not posts. — [Publora](https://publora.com/)

### Inferences
- Encrypt OAuth tokens at rest with envelope encryption (AES-256-GCM data key per row/tenant, KEK in a KMS or at minimum an env-held key with rotation/versioning column); never return tokens via API; separate DB role for the publishing worker.
- Auth: hosted auth (Clerk / WorkOS / Better Auth / Supabase Auth) for dashboard users; API keys for programmatic access; enforce tenancy with organization_id on every query (Postgres RLS optional).
- Billing: per-account seat quantity on a Stripe subscription; meter events for posts over quota, API calls (for pure-API plans like Ayrshare), and AI credits, aggregated hourly and sent with deterministic `identifier`s.
- Platform app review (Meta, TikTok, LinkedIn, Google/YouTube) typically requires a public privacy policy, terms, data-deletion instructions/callback, and screencasts of each permission's use; plan weeks of lead time.

### Gaps
- Did not fetch Meta/TikTok/Google app-review or data-deletion requirement pages, nor GDPR guidance; Postiz token encryption unverified.

## 6. Hosting options and monthly cost at 100 / 1k / 10k users

### Takeaway
A Hetzner-based stack (app + workers on CPX VMs, managed or self-run Postgres/Redis) plus R2 keeps infra well under $100/mo up to ~1k users; at 10k users expect low hundreds to ~$1k/mo, dominated by compute for workers/ffmpeg, database, and (if used) Temporal. LLM usage can exceed infra cost and must be metered.

### Cited Findings
- Hetzner Cloud Regular Performance (EU, excl. VAT, lowest location): CPX02 1 vCPU/1 GB €5.49; CPX12 1/2 GB €9.99; CPX22 2/4 GB €16.99; CPX32 4/8 GB €30.49; CPX42 8/16 GB €59.49; CPX52 12/24 GB €85.49; CPX62 16/32 GB €110.99; 20 TB traffic in EU. US locations more expensive (CPX31 4/8 GB €62.99). General Purpose dedicated vCPU from €36.99/mo. — [Hetzner Regular Performance](https://www.hetzner.com/cloud/regular-performance/); [Hetzner Cloud](https://www.hetzner.com/cloud/)
- R2: $0.0185/GB-month, free egress, 10 GB free. — [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- Postiz with Temporal requires Postgres x2, Redis, Temporal Server, Elasticsearch — notably heavier footprint than a BullMQ stack. Mixpost minimum cited as 2 GB RAM, 2 CPU. — [Railway template](https://railway.com/deploy/postiz-with-temporal); [linux-server-admin wiki](https://wiki.linux-server-admin.com/web-apps/social-media/mixpost/setup)

### Inferences (rough estimates, not sourced quotes)
- 100 users (~500 accounts, ~5k posts/mo, ~50 GB media): 1× CPX32 (app+API+workers+Redis) + 1× CPX22 Postgres or managed Postgres small tier; R2 ≈ $1; Sentry/BetterStack free tiers → ≈ €50–80/mo (+ ~€10–20 backups).
- 1k users (~5k accounts, ~50k posts/mo, ~500 GB media): 2× app (CPX32), 1–2 worker VMs (CPX42 incl. ffmpeg), managed Postgres (≈$50–100), Redis (≈$10–30), R2 ≈ $9, load balancer ≈ €6 → ≈ $250–400/mo.
- 10k users (~50k accounts, ~500k posts/mo, ~5 TB media): app tier 3–4 VMs, worker autoscale 3–6 VMs, HA Postgres (≈$300–600), Redis HA, R2 ≈ $95 + ops, Temporal Cloud or self-hosted Temporal cluster (adds meaningful cost) , observability paid tiers ($100–300) → ≈ $1.5k–3k/mo. Vercel/Railway/Fly would be 2–4× more for equivalent always-on worker compute but save ops time; a hybrid (Next.js dashboard on Vercel, API+workers on Hetzner/Fly) is common.

### Gaps
- Did not fetch Vercel, Railway, Fly.io, Neon/Supabase, Upstash, or Temporal Cloud pricing pages this session; the above numbers for those are estimates and should be verified.

## 7. Observability and reliability for scheduled delivery

### Takeaway
Treat each post-target as a durable state machine in Postgres, with the queue/workflow engine as executor; add sweepers for missed jobs, per-platform circuit breakers and rate-limit budgets, and user-visible failure webhooks. Postiz encodes this via `Post.state` (QUEUE/PUBLISHED/ERROR), `error`, `releaseURL`, and pending/finalize provider methods.

### Cited Findings
- Postiz post states QUEUE/PUBLISHED/ERROR/DRAFT with `error`, `releaseId`, `releaseURL`, `publishedAt`; integrations have `refreshNeeded`/`disabled` flags. — [Postiz schema](https://raw.githubusercontent.com/gitroomhq/postiz-app/main/libraries/nestjs-libraries/src/database/prisma/schema.prisma)
- Provider `checkPostStatus`/`finalizePost` returning pending/ready/completed for async platform processing. — [Postiz interface](https://raw.githubusercontent.com/gitroomhq/postiz-app/main/libraries/nestjs-libraries/src/integrations/social/social.integrations.interface.ts)
- Temporal used by Postiz for scheduling, retries and token refresh workflows (per third-party deployment docs). — [Railway template](https://railway.com/deploy/postiz-with-temporal)
- Instagram publishing has a 24h rolling quota queryable via `content_publishing_limit` and container statuses incl. EXPIRED after 24h. — [Meta IG docs](https://developers.facebook.com/docs/instagram-platform/content-publishing)
- Stripe recommends 429-aware exponential backoff (general pattern). — [Stripe recording usage](https://docs.stripe.com/billing/subscriptions/usage-based/recording-usage-api)

### Inferences
- Practices: (1) minutely sweeper selecting `post_targets WHERE state='scheduled' AND scheduled_at < now() - 2min` to re-enqueue (catches lost Redis jobs); (2) classify errors: retryable (5xx, 429, network) vs. terminal (content policy, invalid media) vs. auth (→ refresh → `needs_reauth`); (3) exponential backoff with cap (e.g., 5 attempts over ~1h) then fail + webhook + email; (4) per-platform & per-account rate-limit budgets (IG 100/24h) checked pre-schedule; (5) circuit breaker per provider during outages, with automatic delayed retry and status page; (6) metrics: publish success rate per platform, schedule lag (actual − scheduled p50/p95), queue depth, token refresh failures, webhook delivery success; (7) tools: OpenTelemetry + Sentry for errors, Grafana/BetterStack for metrics/uptime, BullMQ Board or Temporal UI for job inspection; (8) synthetic canary posts to test accounts per platform every N hours to detect platform API breakages early.

### Gaps
- No public postmortems or engineering blog posts from Postiz/Ayrshare/Buffer on missed-post incidents were found in this session.

## Recommended stack summary (inference, synthesizing above)
- Language/monorepo: TypeScript, pnpm/Turborepo (as Postiz).
- Web dashboard: Next.js. API: NestJS (Postiz-proven) or Hono/Fastify + Zod → OpenAPI 3.1.
- DB: PostgreSQL + Prisma or Drizzle; Redis for rate limits/locks/cache.
- Jobs: BullMQ (MVP) with Postgres state machine + sweeper; move to Temporal (Cloud) when async multi-step flows dominate — Postiz made this move at v2.12.0.
- Storage: Cloudflare R2 + presigned uploads; ffmpeg worker.
- Providers: adapter classes per platform following Postiz's `SocialProvider` interface shape.
- Billing: Stripe subscriptions (per connected account) + Meters for overages/AI.
- AI: provider-agnostic SDK; small model (Haiku/GPT-5 mini/Flash-Lite class) for captions.
- Agent surface: OpenAPI → SDKs, remote MCP server (spec 2026-07-28), n8n/Make/Zapier wrappers, signed webhooks.
- Hosting: Hetzner VMs (or Railway/Fly for convenience) + managed Postgres; Vercel optional for the dashboard.
- Licensing caution: Postiz is AGPL-3.0 — copying its code into a closed SaaS triggers AGPL obligations; Mixpost Lite is MIT. Use them as design references, not code sources, unless intending to comply.
