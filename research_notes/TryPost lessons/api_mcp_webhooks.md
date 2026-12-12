# TryPost: public API, MCP server and webhooks (lessons for our clean-room TS build)

Researched 2026-12-12. Sources were read over the web only: raw.githubusercontent.com, the GitHub API and docs.trypost.it. Nothing was cloned.
TryPost is AGPL-3.0. These notes describe behaviour and design ideas in my own words. Do not copy code, schemas or doc prose.

Key sources:
- Routes: https://github.com/trypostit/trypost/blob/HEAD/routes/api.php , https://github.com/trypostit/trypost/blob/HEAD/routes/ai.php
- MCP server: https://github.com/trypostit/trypost/blob/HEAD/app/Mcp/Servers/TryPostServer.php (86 tools under app/Mcp/Tools/*)
- Auth middleware: app/Http/Middleware/Api/LoadWorkspaceFromToken.php, app/Http/Middleware/Mcp/{AuthenticateMcp,LoadMcpWorkspace,ChallengeChatGptToolCalls}.php
- Passport: app/Providers/PassportServiceProvider.php. Rate limiters: app/Providers/AppServiceProvider.php, config/trypost.php, config/mcp.php
- Webhooks: app/Jobs/DispatchWebhook.php, app/Services/WebhookService.php, app/Enums/Webhook/{EventType,Status}.php
- Docs: https://docs.trypost.it/llms.txt , https://docs.trypost.it/api-reference/introduction.md , .../api-reference/guides/posting.md , .../api-reference/guides/media-uploads.md , .../ai/introduction.md , .../ai/tools-reference.md , .../knowledge-base/settings/webhooks.md , .../knowledge-base/settings/mcp.md
- OpenAPI: https://docs.trypost.it/openapi.json (OpenAPI 3.1, "TryPost API" v2.0.0, about 545 KB, 62 paths)
- Plugins: https://github.com/trypostit/trypost-agent (TypeScript, AGPL; skill and plugin manifests for Claude Code, Cursor, Grok, Codex and ChatGPT that point at the hosted MCP server)

---

## 1. REST API

**Base URL:** `https://app.trypost.it/api`. Self-hosted installs use `{APP_URL}/api`. The routes have no version prefix; the OpenAPI document says v2.0.0.

### Auth
- Every request sends `Authorization: Bearer <key>`. The key is a **Laravel Passport personal access token**.
- **A key belongs to one workspace.** `workspace_id` is stored on the token row when the key is issued. The middleware gets the workspace from the token, never from the user's current workspace in the app; a code comment says this stops a multi-workspace agent from acting on the wrong tenant. Resources in other workspaces return 404.
- **Only admins can use keys.** If the key's owner is not an admin (`manageTeam`), every request gets 403 "Insufficient workspace permissions." If the owner left the workspace, 403 "Workspace access denied."
- Expiry is optional (`expires_at` on create; with no value the key never expires). Passport's JWT `exp` is set 100 years ahead, and the real expiry is checked in the middleware (401 "Token expired."). `last_used_at` is updated on every call.
- Tokens are kept apart: an MCP OAuth token on REST gets 403 "Personal access token required.", and an API key on MCP gets 403 "MCP OAuth authorization required."
- On Cloud, an account with no active subscription gets **402** "Active subscription required." Self-hosted installs never return it.
- Keys can be managed through the API (`/api-keys`). The plain key appears only once: `{ token: {...meta}, plain_token }`.

### Rate limits
- REST: **60 req/min per workspace**, shared by every key in that workspace. Responses carry `X-RateLimit-Limit` and `X-RateLimit-Remaining`.
- Six endpoints that call the social network directly (Pinterest boards list/create, Discord channels, TikTok creator info, Instagram audio search/get) have a second limit of **60/min per user**, shared across all the user's workspaces and with the matching pickers in the app. Instagram audio adds 30 uncached lookups/min per workspace.
- Signed upload URLs are limited per workspace (60/min, workspace id read from the signed URL) with a per-IP backstop (1200/min), because MCP hosts share egress IPs.
- A 429 response has a `Retry-After` header and the body `{ "name": "rate_limit_exceeded", "message": "Rate limit exceeded. Please retry after N seconds." }`.

### Error format
- JSON is always returned for `api/*`, but the docs still tell clients to send `Accept: application/json`, because without it some errors (such as 409) come back as a redirect. **This is a pitfall we should avoid.**
- Validation errors (422) use the Laravel shape: `{ message, errors: { "meta.board_id": ["..."] } }`. On batch requests the key carries the index, e.g. `destinations.1.meta.privacy_level`.
- Other errors return only `{ message }`. The error body has **no machine-readable error code**; the 429 `name` field is the only one.
- Statuses: 200, 201, 204, 401, 402, 403, 404, **409** (another change to the same post or channel queue is in progress; retry), 422 (validation, or the action does not fit the current state), 429.
- Domain exceptions are mapped to 422 `{message}`.

### Pagination
- Page-number paging using Laravel's standard envelope `{ data, links{first,last,prev,next}, meta{current_page,from,last_page,path,per_page,to,total,links[]} }`.
- **There is no `per_page` parameter.** The server fixes the size at 25 today.
- **Gotcha:** the `links` URLs drop the request's filters, so following `next` on a filtered list returns unfiltered results. The docs warn about this.
- Response shapes are inconsistent: single resources come back unwrapped, and some lists come back as a bare array, `{platforms:[]}`, `{data:[]}`, `{posts:[]}` and so on. Timestamps use `Y-m-d H:i:s` UTC on some resources and ISO 8601 on others. **Avoid this.**

### Endpoint list (all under /api; auth:api + workspace.token + throttle:api unless noted)
| Method | Path | Purpose |
|---|---|---|
| POST | /uploads/{token} | Signed-URL upload with no bearer auth (`signed` + `throttle:signed-uploads`), used by the MCP local-file flow |
| GET | /analytics | Workspace analytics report |
| GET | /analytics/publications/{publication} | Metrics for one publication (including posts imported from the network) |
| POST | /uploads | Multipart upload with no post yet; returns a single-use `upload_token` that expires after 24 h |
| GET | /posts | List posts (filters: status, search, channels[], labels[], untagged, page) |
| POST | /posts/batch | Create one post per destination, sharing a `post_group_id` |
| POST | /posts | Create one post on one channel |
| GET | /posts/{post} | Get a post |
| PUT | /posts/{post} | Update a post (also changes status: draft, scheduled or publishing) |
| DELETE | /posts/{post} | Delete from TryPost only; the post stays on the network |
| PATCH | /posts/{post}/recurrence | Set recurrence (every N days/weeks/months/years, `times` more times) |
| DELETE | /posts/{post}/recurrence | Clear recurrence |
| POST | /posts/{post}/media | Multipart upload straight onto a post |
| POST | /posts/{post}/media/from-upload | Attach an `upload_token` |
| POST | /posts/{post}/media/from-url | Download 1–10 URLs; partial success is reported in `failed_urls` and `failures[]` |
| GET | /posts/{post}/metrics | Latest saved metrics |
| GET | /posts/{post}/preview | Exact text each network will receive, with length stats |
| GET | /posts/{post}/notes/mentionables | Members a note can @mention |
| GET/POST | /posts/{post}/notes | List or create internal notes |
| GET/PUT/DELETE | /posts/{post}/notes/{note} | One note |
| PUT/DELETE | /posts/{post}/notes/{note}/reactions | Add or remove an emoji reaction |
| POST | /posts/{post}/approve | Approve (empty body keeps the requested time; or send `scheduled_at` / `publish_now`) |
| POST | /posts/{post}/reject | Reject (post returns to draft, requester is emailed, no reason is stored) |
| GET | /content-types | Per-platform capability matrix: content types, limits, required meta, media rules |
| GET | /workspace | Workspace plus `me{is_admin,requires_approval,publishes_directly}` |
| GET/POST | /signatures; PUT/DELETE /signatures/{id} | Reusable text snippets |
| GET/POST/DELETE | /ideas (DELETE = bulk) | Ideas board |
| GET/PUT/DELETE | /ideas/{idea} | One idea |
| POST | /ideas/{idea}/duplicate | Duplicate an idea |
| PUT | /ideas/{idea}/move | Move to a stage and set the order |
| GET/POST | /idea-stages; PUT /idea-stages/order; PUT/DELETE /idea-stages/{id} | Board columns |
| GET/POST | /labels; PUT/DELETE /labels/{id} | Labels |
| GET | /social-accounts | Connected channels. Read-only; channels are connected in the UI only |
| GET/POST | /social-accounts/{id}/boards | Pinterest boards |
| GET | /social-accounts/{id}/tiktok-creator-info | TikTok privacy options and caps |
| GET | /social-accounts/{id}/instagram-audio[/{audioId}] | Reel music search or lookup |
| GET | /social-accounts/{id}/channels | Discord channels |
| GET | /channels/{id}/insights | Channel insights compared with the previous period, plus 12-month growth |
| GET | /channels/{id}/insights/publications | Channel's top posts |
| GET/PUT | /channels/{id}/posting-schedule | Weekly posting times (PUT replaces the whole schedule) |
| POST | /channels/{id}/posting-schedule/generate | Generate times from network best-practice windows for a weekly goal |
| POST | /channels/{id}/posting-schedule/copy | Copy another channel's schedule |
| GET | /channels/{id}/queue/slots | Free queue slots (at most 30, within 90 days, UTC) |
| PUT | /channels/{id}/queue/order | Reorder queued posts among the slots they already hold |
| PUT | /channels/{id}/queue/slot | Move a post into a specific free slot |
| GET | /repurpose-source-formats | reel / video / story |
| GET/POST | /repurposes; GET/PUT/DELETE /repurposes/{id} | Rules that republish videos posted outside TryPost |
| GET | /repurposes/{id}/items | Source videos seen, with skip reasons |
| POST | /repurposes/{id}/{activate,pause,resume,disable} | Lifecycle actions |
| GET/POST | /webhooks; GET/PUT/DELETE /webhooks/{id} | Webhook CRUD |
| POST | /webhooks/{id}/send-test | Signed `webhook.test` ping |
| POST | /webhooks/{id}/rotate-secret | Rotate the secret (the old one stops working immediately) |
| GET | /webhooks/{id}/logs | Delivery logs |
| POST | /webhooks/{id}/logs/{log}/replay | Re-deliver with a new envelope id |
| GET/POST | /api-keys; DELETE /api-keys/{id} | API key management |

That is about 62 paths and about 95 operations. There is no AI generation endpoint, and creating a post never calls AI.

### Create-post shape (described in my own words)
Request for `POST /posts` (one channel per post):
- `social_account_id` (required); `content_type` (optional, inferred like the app does, e.g. a Pinterest video becomes a video pin); `meta` (per-network settings at the top level, with required keys per network: TikTok `privacy_level`, Pinterest `board_id`, Discord `channel_id`, a YouTube title, and so on; unknown keys are dropped)
- `content`, and `media[]` where each item has exactly one of `url` | `upload_token` | `id` (copied from existing media), plus an optional `alt`
- `status`: `draft` (the default) | `scheduled` | `publishing`. A scheduled post needs `scheduled_at` (ISO, future, before 2038-01-19) **or** `queue: next|top` **or** `queue_slot` (an exact free-slot instant)
- `label_ids[]`. Threads go in `meta.thread_replies[]` as `{text, media?|poll?}`: at most 24 on X, Bluesky and Mastodon, 1 for a LinkedIn first comment
- A legacy `platforms` field is rejected with 422
- Batch (`/posts/batch`): shared `content/media/status/scheduled_at/queue/label_ids` plus `destinations[]{social_account_id, content_type?, content?, media?, meta?}`. `status` is required and `queue_slot` is not allowed. One validation error rejects the whole batch. Returns `{posts:[...]}`.

Response: 201 with the Post object. Fields: id, post_group_id, author{id,name}, content, media, status, schedule_mode, scheduled_at, published_at, approval_requested_by/at, approved_by/at, recurrence{interval,frequency,remaining}, origin, publish_status, platform, content_type, meta, platform_url, error_message, display_name/username/avatar (a snapshot of the channel), social_account, labels, created_at, updated_at. People appear only as `{id,name}`, never with an email.

Two status layers:
- `status`: draft | pending_approval | scheduled | publishing | published | failed
- `publish_status`: pending | publishing | retrying | pending_review | published | failed | rejected | deleted (deleted on the network)

Threads resume after a partial failure: replies that already went live are kept, and a retry continues from the next one.

There is **no Idempotency-Key** anywhere in the API, the OpenAPI document or the docs. A 409 is returned when there is concurrent contention on a post or queue.

### Approval behaviour
- API keys belong to admins, who publish directly, so **REST posts never wait for approval**.
- Approval matters for MCP and the app: a member flagged `requires_approval` who schedules, queues or publishes gets `pending_approval` instead. Editing an approved scheduled post or adding media to it sends it back for approval. A pending post is visible only to approvers and the requester.
- Approve with an empty body to keep the requested time or queue position, or override with `scheduled_at` or `publish_now`. If the requested time has passed, one of the two is required (422 otherwise). Reject sends the post back to draft and emails the requester. The REST endpoints exist so admins can decide on members' requests.

---

## 2. MCP server

- **Endpoint:** `https://app.trypost.it/mcp/trypost`, Streamable HTTP over Laravel MCP (`Mcp::web`). Server name `TryPost`, version 1.0.0, with an icon. It sets server-level **instructions**: a dense paragraph covering the domain, "call list-content-types-tool first", the media upload lifecycle, "times are UTC", and how approval works.
- Middleware order: ChallengeChatGptToolCalls → AuthenticateMcp(api guard) → LoadMcpWorkspace → throttle:mcp.
- **No resources and no prompts**, tools only. Pagination is 200 per page (default and maximum). `config/mcp.php` has a tool-search setting (at most 10 tool calls per search and 64 KB of output), which suggests the framework's tool-search or code-mode support.

### Auth (OAuth 2.1)
- Passport acts as the authorization server, exposed through `Mcp::oauthRoutes()`: RFC 9728 protected-resource metadata (including a per-path nested variant), RFC 8414 AS metadata, **Dynamic Client Registration**, **PKCE**, and a single scope **`mcp:use`**. Tokens refresh automatically.
- Redirect domains allow `*`. There is an allowlist of private-use URI schemes for native clients (RFC 8252): claude, claude-code, cursor, vscode, windsurf, zed, codex, chatgpt, raycast, warp, jetbrains, goose and about 15 more.
- **The workspace is chosen on the consent screen** ("This connection will only access the selected workspace"), and the grant is tied to that workspace. To use another workspace you connect again. Settings → MCP lists each user's own connected apps with "last used" and lets them disconnect.
- **Any workspace member** can connect, unlike REST, which is admin-only. Every tool re-checks the same policy as the matching app page. There are three permission tiers: any member, members who publish directly (approve/reject/recurrence/queue reorder/repurpose), and admins (posting schedules, webhooks, API keys).
- ChatGPT-specific handling: anonymous `initialize` and `tools/list` are allowed for ChatGPT, identified by its egress IP ranges, so it can list tools before sign-in. A 401 on `tools/call` is rewritten into a tool result with `isError` and `_meta["mcp/www_authenticate"]`, because ChatGPT only prompts for sign-in that way. `tools/list` is overridden to add `securitySchemes: [{type: oauth2, scopes: [mcp:use]}]` to every tool.
- The OAuth endpoints are throttled to 30/min per IP, except GET requests and the ChatGPT and Claude egress ranges (Claude: 160.79.104.0/21).
- Usage tracking: one PostHog "tool called" event per user per UTC day, not one per call.

### Rate limits
Per OAuth token, meaning one client for one user in one workspace: **240 req/min and 2,400 req/hour**. Only enforced in production. Counted separately from REST.

### Tool annotations
Every tool declares `IsReadOnly`, `IsDestructive` and `IsOpenWorld(false)`. Descriptions are long and include constraints, who may call the tool, and return shapes. Names are kebab-case with a `-tool` suffix (e.g. `create-post-tool`). The suffix is noise we should drop.

### Full tool list (86), grouped
**Posts (21)**
- list-posts-tool: list posts with filters and pages
- get-post-tool: one post with channel fields flattened
- create-post-tool: one post on one channel (draft/time/queue next|top|slot/publish now)
- create-posts-tool: fan out to several channels with a shared group id
- update-post-tool: edit text/media/type/meta (meta is merged; null clears a key)/status/schedule/labels
- publish-post-tool: publish a draft or scheduled post now, at a time, or into the queue, validated first
- approve-post-tool: approve a pending post (keep the requested time, or a new time, or now)
- reject-post-tool: reject a pending post and return it to draft
- preview-post-tool: the exact text each network receives, with length stats
- delete-post-tool: delete in TryPost only
- attach-media-from-url-tool: download URLs and append them
- request-media-upload-tool: one-time signed upload URL (15 min) with size caps and the form field name
- attach-media-from-upload-tool: attach an upload token
- get-post-metrics-tool: saved analytics for a published post
- list-post-notes-tool, create-post-note-tool, update-post-note-tool, delete-post-note-tool: internal notes with @mentions
- list-post-note-mentionables-tool: members who can be mentioned
- add-post-note-reaction-tool, remove-post-note-reaction-tool: emoji reactions

**Recurrence (2)**: set-post-recurrence-tool, clear-post-recurrence-tool

**Analytics (4)**: get-analytics-report-tool (workspace report), get-analytics-publication-tool (one publication), get-channel-insights-tool (channel compared with the previous period, plus growth), list-channel-publications-tool (a channel's top 50 posts)

**Platform (1)**: list-content-types-tool (per-network rules: media, limits, required meta, thread support)

**Signatures (4)**: list/create/update/delete-signature-tool

**Ideas (7)**: list/get/create/update-idea-tool, delete-ideas-tool (bulk, up to 500), duplicate-idea-tool, move-ideas-tool

**Idea stages (5)**: list/create/update/delete-idea-stage-tool, reorder-idea-stages-tool

**Labels (4)**: list/create/update/delete-label-tool

**Social accounts, schedule and queue (14)**: list-social-accounts-tool; get/update/generate/copy-posting-schedule-tool; list-free-slots-tool; reorder-queue-tool; move-post-to-slot-tool; list-pinterest-boards-tool; create-pinterest-board-tool; list-discord-channels-tool; search-instagram-audio-tool; get-instagram-audio-tool; get-tiktok-creator-info-tool

**Repurpose (11)**: list/get/create/update/delete-repurpose-tool; activate/pause/resume/disable-repurpose-tool; list-repurpose-items-tool; list-repurpose-source-formats-tool

**Webhooks (9)**: list/get(with secret)/create/update/delete-webhook-tool; send-webhook-test-tool; rotate-webhook-secret-tool; list-webhook-logs-tool; replay-webhook-log-tool

**Workspace (1)**: get-workspace-tool (also returns the caller's permissions)

**API keys (3)**: list/create/delete-api-key-tool

The total is 86, matching the docs (https://docs.trypost.it/ai/tools-reference.md). The MCP tools mirror REST almost one-to-one. The one convenience addition is `publish-post-tool`, which REST covers with PUT plus a status.

### What the MCP server deliberately cannot do
- **No AI content generation** (captions, images, video, alt text). The assistant writes the text itself. Repurpose may still shorten captions with AI in the background.
- Cannot connect, reconnect or disconnect channels (that needs the network's OAuth in a browser).
- Cannot turn ideas into posts, manage templates, members or invites, or touch billing.
- Cannot cross workspaces; each grant is tied to one workspace.
- Cannot upload local files directly in cloud chat clients. It issues a signed URL that a CLI agent (or the user) uploads to with curl. Cloud chat clients can only use public URLs or existing media ids.
- Deleting a post never removes it from the network.
- The recommended workflow is set out in the docs: get-workspace (approval?) → list-social-accounts (limits and timezone) → settle the timezone (no tool returns the user's own zone) → list-content-types → resolve required meta → media → create → preview → publish → metrics.

---

## 3. Webhooks

- **Events (8)**: `post.created`, `post.scheduled`, `post.unscheduled`, `post.published`, `post.failed`, `post.deleted`, `post.deleted_on_network`, `post.restored`, plus `webhook.test` for pings. Events fire on a status change, not on every save. There is **no wildcard** and no events for notes, approvals, channels, members, or for posts while they are publishing. Detecting deletion on the network depends on metrics polling, which only runs during a post's first ~30 days.
- **Envelope**: `{ id (delivery uuid, kept across retries, new on replay), type, data, created_at (time of this attempt) }`. `data` is a full post snapshot: id, workspace_id, user_id, status, created_via (web/api/mcp/repurpose), content, timestamps, author, workspace{id,name}, labels, media, publish_status, social_account_id, platform, content_type, platform_post_id, platform_url, error_message, display_*, meta. For `post.deleted`, `data` is only `{id, workspace_id}`.
- **Signing**: `X-Webhook-Signature` is the hex HMAC-SHA256 of the JSON body, keyed with the per-webhook secret. **There is no timestamp in the signature and no `t=` replay protection.** Because `created_at` changes on each retry, the signature changes with it. The secret can be revealed again at any time and rotated; rotation takes effect immediately, so retries already queued fail. User-Agent: `TryPost.it/1.0 (+https://trypost.it)`.
- **Transport**: POST JSON, 10 s timeout, **redirects not followed** (a 3xx is a failure). SSRF guard blocks private, loopback and link-local endpoints (self-hosters can opt out). Runs on a dedicated `webhooks` queue (Horizon).
- **Retries**: **3 attempts, a fixed 60 s apart**. There is no exponential backoff.
- **Auto-disable**: after **5 failed deliveries in a row** (each having used all retries) the webhook becomes `paused` and the account owner gets an email that cannot be turned off. One success resets the counter. Status is `enabled`, `disabled` (by the user) or `paused` (by the system). Events during a pause are **dropped, not buffered**. Re-enabling resets the failure count.
- **Delivery log**: each delivery has a row with payload, attempts, response status, the first 2,000 characters of the response body, and delivered_at or failed_at. The UI updates it live over Reverb websockets. Logs are kept for **7 days** (prune command). **Replay** works even when the webhook is paused or disabled and does not re-enable it. A test ping is not logged.
- There is no limit on the number of webhooks, and creating one does not send a ping.

---

## 4. Developer experience
- Docs run on **Mintlify** (docs.trypost.it, source in the `trypostit/trypost-docs` repo). They are agent-friendly: `llms.txt` and `llms-full.txt`, a `.md` URL for every page, a "Documentation Index" banner on each page, and a Cloudflare AI-search endpoint for agents (`/.well-known/search?q=`).
- Structure: Getting started; Platforms (13 networks, one page each); **API reference** (Introduction, guides for Posting and Media uploads, then one page per operation generated from OpenAPI); **Build with AI** (MCP intro, tools reference, and 18 client setup guides: Claude, Claude Code, Desktop, ChatGPT, Cursor, VS Code, Copilot, Gemini CLI, Codex, Devin, Perplexity, Grok, OpenCode, Antigravity, Hermes, Muse and others); Knowledge base; Self-hosting.
- **OpenAPI 3.1** is public at https://docs.trypost.it/openapi.json and is the source of the reference pages.
- **No official SDKs** (no npm, PyPI or Composer packages were found). The only companion repo is `trypost-agent`: skills and plugin manifests that register the hosted MCP URL for Claude Code, Cursor, Grok, Codex and ChatGPT (`npx skills add trypostit/trypost-agent`).
- **No n8n, Zapier or Make integration** was found in the repo, docs or search results. Automation tools would have to use plain HTTP plus webhooks.
- The ChatGPT app is first-class: anonymous discovery, an in-chat sign-in challenge and per-tool securitySchemes.

---

## 5. Compared with Publora (facts as given in the brief; not independently checked)
| | TryPost | Publora |
|---|---|---|
| REST auth | Bearer Passport PAT, one per workspace, admin only, optional expiry | `x-publora-key` header |
| Create | `POST /api/posts` (one channel) + `/posts/batch` | `POST /api/v1/create-post` (RPC-style) |
| Idempotency | **none** (409 on contention only) | `Idempotency-Key` |
| Versioning | none in path | `/api/v1` |
| MCP | 86 tools, OAuth 2.1 + DCR + PKCE, one scope, workspace chosen at consent | 72 tools |
| Webhooks | 8 post events, HMAC, 3 retries at 60 s, auto-pause after 5, 7-day log, replay | single attempt, no retries |
| OpenAPI | yes (3.1) | ? |
| SDKs / n8n / Zapier | none | ? |

**Gaps we can beat**
1. Idempotency-Key on every POST (TryPost has none), with stored responses kept for 24 h.
2. Versioned path (`/v1`) and a date-based version header.
3. Consistent response envelope, ISO 8601 everywhere, and cursor pagination that keeps filters and has a `limit` parameter.
4. Machine-readable error codes (`{error:{type,code,message,param,doc_url,request_id}}`) and RFC 9457 problem+json. TryPost has only `message`.
5. Signatures that include a timestamp (`t=...,v1=...`) to prevent replays, plus a secret-rotation grace period during which both secrets work. TryPost's rotation cuts off immediately.
6. Exponential-backoff retries over hours (TryPost uses 3 × 60 s), and buffering while paused or redelivery on resume instead of dropping events.
7. More events: approval requested/approved/rejected, channel disconnected/token expired, note created, publish retrying, metrics updated. Wildcard subscriptions.
8. Scoped keys (read-only, posts:write, webhooks:manage), keys for non-admins that respect approval, and keys that are not tied to one person (service accounts).
9. Granular MCP OAuth scopes and multi-workspace grants with an explicit `workspace_id` argument (optional). Per-tool annotations.
10. Official TS SDK generated from OpenAPI, an n8n community node, Zapier/Make apps, and a CLI.
11. MCP resources and prompts (TryPost has neither): e.g. `content-types` as a resource, and a "draft-week-of-posts" prompt.
12. A dry-run or validate endpoint (`POST /posts/validate`) that returns per-network errors without saving anything. TryPost only validates on schedule or publish.
13. Rate-limit headers on every response, including the reset time, plus a `/usage` endpoint.

---

## 6. Proposed surface for our product (original design)

### REST, `https://api.<ours>/v1`, Bearer `sk_live_...` / `sk_test_...` scoped keys
Conventions: JSON only (no redirects). Cursor pagination `?limit=&cursor=` returning `{data, has_more, next_cursor}`. `Idempotency-Key` on every POST. Errors as `{error:{type,code,message,param,request_id}}`. ISO 8601 UTC everywhere. Every response has a `Request-Id` and `RateLimit-*` headers.

- `GET /v1/me`: key info, workspace, scopes, permissions
- `GET /v1/accounts`, `GET /v1/accounts/{id}`: connected channels and their limits
- `POST /v1/accounts/connect-links`: returns a hosted URL a user can open to connect a channel (TryPost cannot do this from the API)
- `GET /v1/accounts/{id}/options/{kind}`: network lookups such as boards, discord-channels, creator-info and audio
- `GET /v1/platforms`: capability matrix (content types, media rules, required meta)
- `POST /v1/posts`: one or many targets in a single call (`targets[]` with per-target overrides); returns a post group
- `POST /v1/posts/validate`: dry-run validation per target
- `GET /v1/posts` (filters stay on the cursor), `GET/PATCH/DELETE /v1/posts/{id}`
- `POST /v1/posts/{id}/publish`, `/schedule`, `/unschedule`, `/retry`
- `POST /v1/posts/{id}/approve`, `/reject` (with a stored `reason`), `/request-approval`
- `GET /v1/posts/{id}/preview`, `GET /v1/posts/{id}/metrics`
- `PUT/DELETE /v1/posts/{id}/recurrence`
- `GET/POST /v1/posts/{id}/comments` (internal notes)
- `POST /v1/media` (direct upload or presigned), `POST /v1/media/import` (from a URL, async with status), `GET /v1/media/{id}`
- `GET/PUT /v1/accounts/{id}/schedule`, `GET /v1/accounts/{id}/slots`, `PUT /v1/accounts/{id}/queue`
- `GET /v1/analytics/overview`, `GET /v1/analytics/accounts/{id}`, `GET /v1/analytics/posts/{id}`
- `/v1/ideas`, `/v1/labels`, `/v1/snippets` (signatures): CRUD
- `/v1/webhook-endpoints` CRUD plus `/test`, `/rotate-secret` (with a grace period), `GET /v1/webhook-endpoints/{id}/deliveries`, `POST /v1/webhook-deliveries/{id}/redeliver`
- `GET /v1/events`: event log readable by polling (useful for Zapier polling triggers)
- `/v1/api-keys` CRUD (scoped)

### MCP, `https://mcp.<ours>/mcp`: OAuth 2.1 + DCR + PKCE (and CIMD), granular scopes (`posts:read`, `posts:write`, `posts:publish`, `analytics:read`, `admin`)
Tool names are snake_case with no suffix, and every tool has readOnly/destructive/idempotent hints. About 40 to 45 focused tools instead of 86:
- Context: `whoami`, `list_workspaces`, `list_accounts`, `get_platform_rules`
- Posts: `list_posts`, `get_post`, `create_post` (multi-target, draft by default), `validate_post`, `update_post`, `schedule_post`, `publish_post`, `unschedule_post`, `retry_post`, `delete_post`, `preview_post`, `duplicate_post`
- Approvals: `list_pending_approvals`, `approve_post`, `reject_post`
- Media: `import_media_from_url`, `create_upload_url`, `get_media`
- Queue/schedule: `get_posting_schedule`, `set_posting_schedule`, `list_free_slots`, `reorder_queue`
- Calendar: `get_calendar` (a date range across accounts, which agents ask for often)
- Analytics: `get_analytics_overview`, `get_account_insights`, `get_post_metrics`, `top_posts`
- Ideas/labels/snippets: `list_ideas`, `create_idea`, `update_idea`, `convert_idea_to_post` (TryPost cannot do this), `list_labels`, `manage_label`, `list_snippets`
- Network lookups: `lookup_account_options` (a single tool with a `kind` parameter)
- Webhooks (admin scope): `list_webhooks`, `create_webhook`, `list_webhook_deliveries`, `redeliver_webhook`
- Connect: `get_connect_link` (returns a URL for the user to open)
- MCP **resources**: platform rules, account list, brand/voice guide. **Prompts**: "plan a week", "repurpose a URL into a thread", "weekly performance recap".

### Webhook events (with a `*` wildcard and per-namespace wildcards)
- `post.created`, `post.updated`, `post.scheduled`, `post.unscheduled`, `post.publishing`, `post.published`, `post.partially_published` (post groups), `post.failed`, `post.retrying`, `post.deleted`, `post.deleted_on_network`, `post.restored`
- `approval.requested`, `approval.approved`, `approval.rejected`
- `account.connected`, `account.disconnected`, `account.token_expiring`, `account.token_expired`
- `media.ready`, `media.failed` (async imports)
- `metrics.updated` (opt-in), `comment.created`
- `webhook.test`, `webhook.disabled`

Delivery design:
- Envelope `{id, type, api_version, created_at, workspace_id, data}`
- Signature header in the form `t=<unix>,v1=<hmac(t.body)>`, with a 5-minute tolerance
- Two active secrets during rotation
- Exponential backoff for about 24 h (around 8 attempts)
- Auto-disable after N consecutive failed events over a time window, with email and in-app alerts and **buffered redelivery** when the endpoint is re-enabled
- Delivery log kept 30 days, with manual and bulk redeliver
- `/v1/events` available for reconciliation
