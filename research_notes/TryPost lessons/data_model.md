# TryPost data model: ideas for a clean-room design

Source studied: https://github.com/trypostit/trypost (Laravel 13, AGPL-3.0), `main` branch, read on 2026-12-12 via the GitHub API and raw.githubusercontent.com. Nothing was cloned or downloaded. These notes describe concepts in our own words. **Do not copy code, names verbatim from enum files, or migration text into our build.** Ideas and data-model shapes are fine to reuse; the expression must be ours.

Base raw URLs used:
- Migrations: `https://raw.githubusercontent.com/trypostit/trypost/main/database/migrations/<file>.php`
- Models: `.../main/app/Models/<Model>.php`
- Enums: `.../main/app/Enums/<Group>/<Enum>.php`
- File list: `https://api.github.com/repos/trypostit/trypost/git/trees/main?recursive=1`

---

## 0. Headline findings

1. **They started with post + post_platforms fan-out, then abandoned it.** In Oct 2026 they merged `post_platforms` into `posts` (migrations `2026_10_08_222940_prepare_post_platforms_for_merge_into_posts`, `..._222942_add_target_columns_to_posts_table`, `..._222943_backfill_posts_from_post_platforms`, `..._222944_drop_post_platforms_table`). Now **one `posts` row = one destination (one social account)**, and posts created together share a `post_group_id` (`2026_10_01_182550_add_post_group_id_to_posts_table`). The "partially published" post status and webhook event were deleted as part of this. This is the biggest lesson in the repo.
2. **UUID primary keys everywhere** (Laravel `HasUuids`, `uuid('id')->primary()`), including pivots referencing UUIDs. Only exceptions: OAuth access token ids (80-char string, Passport) and Laravel infra tables.
3. **Almost no soft deletes.** Only `workspace_labels` and `workspace_signatures` use `softDeletes()`. Posts, accounts, media, webhooks are hard-deleted with FK cascades / null-on-delete.
4. **Lots of JSON columns** (`meta`, `media`, `scopes`, `events`, `destinations`, `posting_schedule`, `metrics`) with typed casts/DTOs on the app side.
5. **Secrets encrypted at the app layer**: social `access_token` / `refresh_token` and webhook `signing_secret` use Laravel's `encrypted` cast (stored as `text`). Columns are also hidden from serialization.
6. Roles were simplified from a `role` string (admin/member/viewer) to **two booleans on the membership**: `is_admin`, `requires_approval` (`2026_10_01_222005_add_permissions_to_user_workspace_and_invites_tables`, `..._222710_drop_role_...`).

---

## 1. Tenancy: users, accounts, workspaces

Hierarchy: **User -> Account (billing entity) -> Workspaces (brands) -> everything else.**

| Table | Purpose | Key columns | Notes |
|---|---|---|---|
| `users` | login identity | uuid id, name, email (unique), email_verified_at, password (nullable, hashed cast), google_id (unique, nullable), github_id, 2FA secret/recovery codes/confirmed_at, account_id (FK accounts, null on delete), current_workspace_id, locale/theme/time_format/week_starts_on/default_post_action enums, persona/goals/referral/UTM/click-id marketing columns, registration_ip, blocked_at | Source: `0001_01_01_000000_create_users_table.php` + many `add_*_to_users_table` migrations. A user belongs to exactly one account. |
| `accounts` | the billing/customer entity (Stripe customer) | uuid id, owner_id (FK users), name, plan_id (FK plans), stripe_id (indexed), pm_type, pm_last_four, trial_ends_at, onboarding_* timestamps + skipped steps JSON, lifecycle_stage + changed_at, activated_at, first_paid_at | `2026_01_14_231040_create_accounts_table.php`, `2026_10_19_143226_add_lifecycle_to_accounts_table.php`. The account owner is implicitly a super-admin of every workspace. |
| `workspaces` | brand/project container; tenancy boundary for content | uuid id, account_id (FK, cascade), user_id (creator, null on delete), name | Started with many brand columns (tone, colors, font, voice traits, content language); all dropped in `2026_09_30_141929_drop_brand_columns_from_workspaces_table.php`. Now minimal. |
| `user_workspace` | membership pivot | composite PK (user_id, workspace_id), is_admin bool, requires_approval bool, timestamps | Role string removed. |
| `invites` | pending invitations at **account** level | uuid id, account_id, invited_by (FK users), email (lowercased by migration `2026_10_06_104748_lowercase_invite_emails`), is_admin, requires_approval, workspaces (JSON array of workspace ids), accepted_at; unique (email, account_id) | Invite grants access to several workspaces at once. Workspace list stored as JSON instead of a pivot (weak: no FK integrity). |
| `plans` | pricing catalogue | uuid id, slug (unique; values: workspace, socials, workspaces), name, stripe_monthly_price_id, stripe_yearly_price_id, workspace_limit, sort, is_archived | Social/member/credit limits were dropped from the table (`2026_06_21_184042_drop_limit_columns_from_plans_table`, `2026_09_08_173445_drop_monthly_credits_limit...`), limits now live in code/config. |
| `subscriptions`, `subscription_items` | Laravel Cashier (Stripe) mirror | account_id, type, stripe_id, stripe_status, stripe_price, quantity, trial_ends_at, ends_at | Billable is the **account**, not the user. |
| `invoices` | local Stripe invoice ledger for revenue reporting | stripe ids, status, billing_reason, plan_id, interval, offer_id, currency, money amounts as **bigint minor units**, USD-normalized copies + fx rate, fee/net, card brand/country, period + lifecycle timestamps | `2026_12_02_173925_create_invoices_table.php`. Good pattern: integer minor units. |
| `offers`, `account_offer` | discounts/promos | - | admin tooling |
| `notification_preferences` | per-user toggles | user_id unique; booleans per event (post_published, post_failed, account_disconnected, note added, collaboration) | One row per user with a column per event; adding events = migration. |
| `media_source_connections` | per-user OAuth to Canva/Google Drive/Photos | user_id, source, external ids, access/refresh token, expires_at; unique (user_id, source) | |

### Roles / permissions
- Final model: membership has `is_admin` and `requires_approval`. Account owner is always admin and never needs approval.
- Old enum mapping (from the migration): admin -> is_admin, viewer -> requires_approval, member -> neither.
- No per-resource ACL, no custom roles.

### API keys / auth
- Uses **Laravel Passport**. API keys are Passport personal access tokens in `oauth_access_tokens` (`2026_05_03_210118_create_oauth_access_tokens_table.php`) with an added **`workspace_id`** column: every key is scoped to one workspace + the issuing user. Columns: id (80 char), user_id, client_id, workspace_id, name, scopes, revoked bool, expires_at (null = never), last_used_at.
- Same OAuth server is used for MCP clients (`oauth_auth_codes.workspace_id` added in `2026_08_06_144847`). Enum `AccessToken/ExpiryStatus`: active, expiring_soon, expired (derived, not stored).
- Token issuance: `app/Actions/ApiKey/IssueApiKey.php` (plain token shown once).

---

## 2. Social accounts ("channels")

Table `social_accounts` (`2026_01_14_232320_create_social_accounts_table.php` + later migrations):

- uuid id, workspace_id (FK cascade), **position** (int, ordering; index (workspace_id, position))
- platform (string enum), platform_user_id, username, display_name, avatar_url (text)
- **access_token (text, encrypted cast)**, **refresh_token (text, nullable, encrypted cast)**, token_expires_at, scopes (JSON), meta (JSON; page ids, extra ids, etc.)
- status (connected / disconnected / token_expired), error_message, disconnected_at, last_used_at, last_verified_at
- **timezone** (default UTC), **posting_goal** (small int, posts per week target), **posting_schedule** (JSON, see Queue)
- Unique (workspace_id, platform, platform_user_id) added later (`2026_08_21_130941_...`) after deduping. Same network identity may appear in different workspaces.
- `is_active` (pause flag) was added then removed in favour of the schedule model (`2026_09_29_133421_...`).
- Model hides access_token, refresh_token, meta from JSON (`app/Models/SocialAccount.php`).
- Per-platform token behaviour lives in the Platform enum, not the DB: `hasTokenRefreshFlow()`, `extendsAccessTokenOnRefresh()` (Instagram/Threads long-lived extension before expiry), `defaultTokenTtlSeconds()`. Refresh uses a cache lock to avoid parallel refreshes of single-use refresh tokens (comments in SocialAccount.php).
- No explicit `needs_reauth` flag column; status=`token_expired` plays that role. No separate `token_type`, no `refresh_token_expires_at` (some networks, e.g. LinkedIn, have refresh expiry; consider adding).

### Platform list (`app/Enums/SocialAccount/Platform.php`)
linkedin, linkedin-page, x, tiktok, youtube, facebook, instagram (direct login), instagram-facebook (via FB page), threads, pinterest, bluesky, mastodon, telegram, discord, google_business.
Note: a single network can appear as several "platforms" (LinkedIn profile vs page, Instagram via two auth paths). `network()` groups them.

Identity type enum: profile, page, channel, location, server.
"Gated feature" enum (capabilities requiring scopes/app review): publish, thread_replies, followers, post_insights, post_insights_extended, post_history, private_post_read, facebook_reel_cover.

---

## 3. Posts (current, post-merge design)

Table `posts`, one row per destination. Columns grouped by meaning:

**Identity / grouping**
- uuid id, workspace_id, **post_group_id** (uuid, indexed, no FK; siblings created together share it), user_id (author)
- created_via: web / mcp / api / repurpose. origin: trypost (made in app) / network (discovered natively on the network via analytics import).
- repurpose_item_id (FK, null on delete)

**Content**
- content (text, widened in `2026_10_03_044854`), media (JSON array of media item snapshots: id, path, url, mime, type, size, source, alt text, cover, user tags...; DTO `app/Dto/MediaItem.php`)
- platform, content_type (see enum below), meta (JSON: per-network options such as privacy, title, board, poll, **thread_replies**...)
- platform_name / platform_username / platform_avatar: **snapshot of the account identity at the time** (so history survives account deletion; social_account_id is null-on-delete)

**Editorial lifecycle (`status`)**: draft, pending_approval, scheduled, publishing, published, failed.

**Delivery lifecycle (`publish_status`)**: pending, publishing, retrying, pending_review (submitted; network still processing/moderating, e.g. TikTok/YouTube), published, failed, rejected (network refused), deleted (removed on the network later).
Two state machines on one row: one for the user workflow, one for the network delivery. Good separation.

**Scheduling**
- scheduled_at, published_at, schedule_mode (queue / custom; null for drafts)
- recurrence_interval, recurrence_frequency (day/week/month/year), recurrence_remaining, recurrence_anchor_at, recurrence_origin_at

**Approval**
- approval_requested_at, approval_requested_by (FK users), approved_by (FK users), approved_at, approval_queue_position (next/top: where to place it in the queue once approved). Decisions enum approved/rejected (not stored as a column; rejection returns to draft + notifications).

**Delivery bookkeeping**
- social_account_id (FK, null on delete), platform_post_id, platform_url (text), error_message, error_context (JSON; also used as a checkpoint for resumable threads), thread_reply_ids (JSON list of remote ids)
- submitted_at, last_reconciled_at (polling async network status), retry_at, connection_warning_sent_at (notified that a scheduled post's account is disconnected), publication_updated_at, scheduled_before_media_checks (legacy flag)

**Indexes** (from `2026_10_08_222942_add_target_columns_to_posts_table.php` and others):
(workspace_id, status, scheduled_at), (status, scheduled_at), (status, published_at), (schedule_mode, status, scheduled_at), (workspace_id, origin), (social_account_id, status, scheduled_at), (social_account_id, publish_status, published_at), (social_account_id, platform_post_id), (platform_post_id), (publish_status, last_reconciled_at), (publish_status, retry_at), (workspace_id, publish_status, published_at). These map one-to-one to worker queries (due posts, reconcile pollers, retry scanner, per-channel queue, analytics join).

### Content types (`app/Enums/PostPlatform/ContentType.php`)
Per network "format": instagram feed/reel/story/comment; linkedin post, linkedin page post, linkedin comment; facebook post/reel/story; tiktok video/photo; youtube short; x post/poll; threads post/"ghost" post/poll; pinterest pin/video pin/carousel; bluesky post; mastodon post/poll; telegram post; discord message; google business post. The enum carries all media rules (max count, aspect ratio, max bytes, duration, alt-text support, cover support, crop presets). Rules-in-code, not DB.

### Threads / first comment / per-platform overrides
- **Overrides**: because each destination is its own row, per-network text, media and options are simply that row's `content`, `media`, `meta`. No override layering; siblings are edited independently (group-level edits fan out in app code).
- **Threads / replies**: stored inside `meta.thread_replies` as an ordered list of `{text, media, poll?}` (max 24 globally, per-network max in config). Publisher posts root then each reply to the previous one, storing a hash per segment in `error_context` so a retry resumes after the last successful segment (`app/Services/Social/Concerns/PublishesThreads.php`, `app/Support/ThreadReplies.php`). Remote ids saved to `thread_reply_ids`.
- **First comment**: same mechanism; on Instagram/LinkedIn the "reply" content type is a comment (instagram_comment / linkedin_comment), so a "thread" there = first comment(s).

### History of the fan-out design (lesson)
Original: `posts` (content, media JSON, status) + `post_platforms` (post_id, social_account_id, platform, content_type, status, enabled flag, platform_post_id, url, error, meta). Problems they hit, judging by migrations: disabled-but-present target rows (`enabled=false`), targets with lost accounts, a "partially_published" aggregate status, cross-workspace account references, analytics keyed to post_platform. They collapsed to one row per target with a group id and had to write a large defensive backfill with parity assertions.

---

## 4. Collaboration on posts

- `post_notes` (renamed from post_comments; `2026_09_25_131638`): uuid id, post_id (cascade), user_id (null on delete), body text, timestamps; index (post_id, created_at). Threaded replies (parent_id) and JSON reactions were **removed** (`2026_10_02_141102`) and replaced by proper tables:
- `post_note_reactions`: uuid id, post_note_id, user_id, emoji (64, binary collation on MySQL); unique (note, user, emoji).
- `post_note_mentions`: composite PK (post_note_id, user_id).

## 5. Labels, signatures, templates

- `workspace_labels`: uuid, workspace_id, name, color (7 char hex), **soft deletes**. Pivots `post_workspace_label`, `idea_workspace_label` with composite PKs.
- `workspace_signatures`: uuid, workspace_id, name, content text, **soft deletes** (reusable snippets appended to posts).
- `post_templates`: uuid, workspace_id, user_id, visibility (private/workspace), emoji, title(120), description, body; indexes (workspace_id, visibility, created_at), (workspace_id, user_id).

## 6. Ideas (kanban)

- `idea_stages`: uuid, workspace_id, name(60), position; defaults backfilled per workspace.
- `ideas`: uuid, workspace_id, user_id, idea_stage_id (null on delete), title, body, media JSON, position; indexes (workspace_id, idea_stage_id, position), (workspace_id, created_at).

## 7. Media

Table `medias` (`2026_01_14_232323_create_medias_table.php` + `2026_10_01_000001_add_owners_to_medias_table.php`):
- uuid id, group_id, polymorphic mediable_type/mediable_id (now nullable, legacy), **explicit nullable owner FKs: workspace_id, post_id, idea_id, rss_feed_item_id** (restrict on delete), collection (default/assets), type (image/video/document), path (indexed), original_filename, mime_type, size (bigint), order, meta JSON (width, height, duration, alt, cover...), upload_token (unique uuid, for direct/pre-signed uploads).
- Posts ALSO keep a JSON snapshot of media in `posts.media`. So media is both a library row and a denormalized copy on the post. Files are reference-counted by `path` when deleting (several rows may point to one stored object after duplicating posts).
- Media sources enum: ai, unsplash, giphy, google_drive, google_photos, canva.

## 8. Queue / posting schedule

- No separate `queues` or `time_slots` table. Each social account stores `posting_schedule` JSON: exactly 7 days (Sun=0..Sat=6), each `{day, enabled, times: ["HH:MM", ...]}`, max 20 times/day, interpreted in the account's `timezone` (DST-aware slot generation) - `app/Support/PostingSchedule.php`.
- A queued post is just a post with schedule_mode=queue and a concrete scheduled_at taken from the next free slot. Reordering/reflowing rewrites scheduled_at (`app/Actions/Post/Queue/*`).
- `posting_goal`: weekly target used for suggestions.

## 9. Analytics

Designed to survive account deletion and reconnection:
- `analytics_publications`: one row per remote post (ours or discovered natively). workspace_id, social_account_id (null on delete), **social_account_key** (stable uuid identity independent of the account row), network, platform_user_id, platform, remote_id, post_id (unique, null on delete; replaced post_platform_id), provider_published_at, origin, content_type, availability, permalink, excerpt, preview/provider metadata JSON, account identity snapshot, first_seen/last_seen/provider_synced_at, metric_failures, post_dismissed_at. Unique (social_account_key, remote_id).
- `analytics_publication_daily_snapshots`: publication_id, date, collected_at, provider_observed_at, metrics JSON **plus promoted typed columns** (reactions, comments, shares, saves, views, impressions, reach, engagement, exposure + exposure_kind, watch time ms, avg watch time ms). Unique (publication_id, date).
- `analytics_account_daily_snapshots`: per account per day followers_count + metrics JSON, provenance, precision; unique (social_account_key, date); index (workspace_id, network, platform_user_id, date).
- `analytics_sync_states`: per (account or identity_key) x collector: status, checkpoint JSON, target_since, oldest_reached_at, high_watermark_at, last_success_at, last_error_category. Backfill + incremental cursor bookkeeping.
- Enums: metric key/unit/precision/time basis/provenance (how the number was obtained: observed vs derived), availability.

## 10. Webhooks

- `webhooks`: uuid, workspace_id, endpoint, events JSON (list of event names), status (enabled/disabled/paused), signing_secret (**encrypted cast**), consecutive_failures, paused_at, last_sent_at; index (workspace_id, status). Auto-pause after repeated failures.
- `webhook_logs` (= deliveries): uuid, webhook_id, event_type, payload JSON, response_status, response_body, delivered_at, failed_at, attempts; replay + prune commands (`app/Actions/Webhook/ReplayWebhookLog.php`, `app/Console/Commands/PruneWebhookLogs.php`). Secret rotation action exists.
- Event types: post.created, post.scheduled, post.unscheduled, post.published, post.deleted_on_network, post.restored, post.failed, post.deleted. (post.partially_published removed when fan-out merged.)
- Gaps: no idempotency/event id column, no next_attempt_at, no account.* events (disconnect), no workspace-level event table separate from per-endpoint deliveries.

## 11. Activity log

- `activity_log` (spatie/laravel-activitylog, `2026_11_27_133318`): uuid, log_name, description, nullable uuid morph subject, event, nullable uuid morph causer, attribute_changes JSON, properties JSON. Added very late; no workspace_id column (tenant filtering needs joins through subject).

## 12. Other domains (lower priority for us)

- `repurposes` / `repurpose_items`: watch a source account (e.g. reels) and auto-post to destinations (JSON list); status, paused_reason, polling timestamps; items unique (repurpose_id, source_media_id).
- `rss_feed_collections`, `rss_feeds` (url + sha256 url_hash unique per workspace, fetch scheduling, consecutive_failures), `rss_feed_items` (guid_hash unique per feed).
- Automations tables were created (May 2026) and dropped (Sep 2026).
- AI usage table created then dropped.
- Changelog entries/views, PostHog analytics enums, admin enums: product-ops, not core.

---

## 13. Smart choices worth adopting

1. **One row per destination + group id** instead of parent/child fan-out. Scheduler, retries, analytics linking, webhooks and per-network overrides all become row-local. Keep a lightweight group for "edit all siblings" UX.
2. **Separate editorial status from delivery status** on the same row.
3. **Snapshot account identity onto the post** (name, username, avatar) and use null-on-delete FKs so history survives disconnects.
4. **Stable identity key for analytics** (`social_account_key`) decoupled from the account row, so reconnecting/re-adding an account keeps metric history.
5. **Daily snapshots with typed hot columns + JSON tail** for metrics; provenance/precision flags on numbers.
6. **Resumable threads** via per-segment hash checkpoints.
7. **Async reconciliation fields** (submitted_at, last_reconciled_at, retry_at) with indexes per poller.
8. **Encrypted tokens/secrets at the app layer** + hidden from serialization.
9. **Workspace-scoped API keys** with optional expiry and last_used_at.
10. **Unique (workspace, platform, platform_user_id)** on accounts; **per-account timezone + weekly schedule** for queues.
11. Money as integer minor units; USD-normalized copies for reporting.
12. Composite indexes designed directly from worker queries.
13. Migrations that assert invariants (parity checks) before destructive changes.

## 14. Mistakes / tech debt observed

1. The post/post_platforms split itself (later reverted at large cost, including deleting/drafting inconsistent data).
2. Heavy JSON for relational data: `invites.workspaces` (no FK), `repurposes.destinations`, `webhooks.events`, `posts.media` duplicating `medias` rows (two sources of truth, path refcounting).
3. Polymorphic `mediable` kept alongside new explicit owner FKs (half-migrated).
4. `post_group_id` has no table/FK; group-level metadata (shared original content, group schedule) has nowhere to live.
5. Many boolean/timestamp "flag" columns accumulating on `posts` (scheduled_before_media_checks, connection_warning_sent_at) - the posts table is very wide (~45 columns).
6. Role model churn (string role -> booleans) and notification preferences as one column per event.
7. Plan limits moved out of DB into code - fine for SaaS, but limits aren't data-driven.
8. Workspace brand columns added then dropped; automations and AI usage tables added then dropped (feature churn in schema).
9. Activity log without tenant column; webhook logs without event id/idempotency key or next-attempt time.
10. No soft delete/trash for posts; deleting a post is permanent.
11. `users.account_id` means a user can belong to only one paying account (agencies working for several clients' accounts cannot).
12. MySQL-first choices (string enums, json, collation hacks) rather than DB-enforced enums/checks.

---

## 15. Proposed clean schema for our TypeScript / Drizzle / Postgres build (our own design)

Conventions: `uuid` PKs (uuidv7 generated in app for index locality), `timestamptz` everywhere, `created_at`/`updated_at` on all tables, Postgres enums (`pgEnum`) or text + CHECK for state machines, `jsonb` only for genuinely open-ended per-network options. Every tenant-owned table carries `organization_id` and/or `workspace_id` for row-level filtering (optionally Postgres RLS). Soft delete via `deleted_at` only where we offer a trash (posts, media, labels).

**Identity & tenancy**
- `users`: id, email (citext unique), name, avatar_url, email_verified_at, password_hash (nullable), locale, timezone, created_at.
- `user_identities`: id, user_id, provider (google/github/...), provider_user_id; unique (provider, provider_user_id).
- `organizations` (billing entity): id, name, owner_user_id, plan_id, billing_customer_id, trial_ends_at.
- `organization_members`: org_id, user_id, org_role (owner/admin/member/billing); PK (org_id, user_id). Lets one user belong to many orgs (fixes TryPost's single-account limitation).
- `workspaces`: id, organization_id, name, slug, default_timezone, deleted_at.
- `workspace_members`: workspace_id, user_id, role (admin/editor/contributor/viewer), requires_approval bool; PK (workspace_id, user_id).
- `invitations`: id, organization_id, email (citext), invited_by, token_hash, org_role, expires_at, accepted_at, revoked_at.
- `invitation_workspaces`: invitation_id, workspace_id, role, requires_approval (real FK instead of JSON).
- `api_keys`: id, workspace_id, created_by_user_id, name, prefix (shown), key_hash (sha256), scopes text[], expires_at, last_used_at, revoked_at.

**Billing (minimal)**
- `plans`: id, slug, name, limits jsonb or explicit columns (max_channels, max_members, max_workspaces, max_scheduled_posts), price ids, archived_at.
- `subscriptions`: id, organization_id, provider, provider_subscription_id, status, plan_id, interval, current_period_end, cancel_at.

**Channels**
- `social_accounts`: id, workspace_id, platform (enum), network (enum, derived grouping), identity_type, external_id, username, display_name, avatar_url, status (connected / needs_reauth / disconnected / revoked), status_reason, timezone, position, posting_goal, capabilities text[] (granted features), metadata jsonb, last_verified_at, disconnected_at, identity_key uuid (stable across reconnects); unique (workspace_id, platform, external_id).
- `social_account_credentials` (split out so token rows can be locked/rotated independently and never selected by accident): social_account_id PK, access_token_enc bytea, refresh_token_enc bytea, token_type, scopes text[], access_expires_at, refresh_expires_at, refreshed_at, refresh_failures int, key_version int (for envelope-encryption key rotation).
- `posting_slots`: id, social_account_id, weekday smallint (0-6), local_time time, enabled bool; unique (social_account_id, weekday, local_time). (Relational alternative to TryPost's JSON schedule; easy to query free slots in SQL.)

**Content**
- `post_groups`: id, workspace_id, author_user_id, title/internal_note, base_content text, base_media jsonb (or join), created_via (app/api/mcp/automation), source (app/imported), approval_state, deleted_at. Real table for what TryPost left as a bare `post_group_id`.
- `posts` (one per destination): id, workspace_id, group_id, social_account_id (null on delete), platform, content_type (enum), status (draft/pending_approval/scheduled/publishing/published/failed/cancelled), delivery_status (pending/in_flight/retrying/awaiting_network/published/failed/rejected/removed_on_network), schedule_mode (queue/fixed/now), scheduled_at, published_at, content text, options jsonb (per-network options validated by zod per content_type), account_snapshot jsonb (name, username, avatar), external_post_id, external_url, deleted_at; indexes mirroring workers: (status, scheduled_at) partial WHERE status='scheduled', (delivery_status, next_attempt_at), (social_account_id, scheduled_at), (workspace_id, published_at), (external_post_id).
- `post_segments`: id, post_id, position (0 = root, 1..n = thread replies / first comment), kind (root/reply/first_comment), text, poll jsonb, external_id, published_at, content_hash; unique (post_id, position). Replaces meta.thread_replies + thread_reply_ids + hash checkpoint in error_context.
- `post_media`: post_id (or segment_id), media_id, position, alt_text, crop jsonb, cover jsonb, user_tags jsonb; PK (segment_id, position). Media referenced by FK; no JSON duplication.
- `publish_attempts`: id, post_id, attempt_no, started_at, finished_at, outcome (success/retryable_error/fatal_error/rejected), error_code, error_category, error_message, provider_response jsonb, next_attempt_at. Moves error_message/error_context/retry_at off the posts row and gives a history.
- `post_recurrences`: post_group_id PK, frequency, interval, remaining, anchor_at, origin_at.
- `approvals`: id, post_group_id, requested_by, requested_at, decided_by, decided_at, decision (approved/rejected), comment, queue_position_on_approve.
- `post_notes`, `post_note_reactions`, `post_note_mentions`: same shape as TryPost (sound).
- `labels` (workspace_id, name, color, deleted_at) + `post_group_labels`, `idea_labels`.
- `signatures`, `post_templates`: as TryPost.
- `idea_stages`, `ideas` (+ `idea_media`).

**Media**
- `media_assets`: id, workspace_id, uploaded_by, kind (image/video/document/gif), storage_key (unique), mime_type, byte_size, width, height, duration_ms, checksum_sha256, source (upload/url/unsplash/canva/ai...), source_ref jsonb, status (pending_upload/processing/ready/failed), upload_token, deleted_at. Ref-count via `post_media` joins, delete storage only when unreferenced.
- `media_variants` (optional): asset_id, purpose (thumbnail/transcode/platform-crop), storage_key, width, height.

**Analytics**
- `analytics_publications`: id, workspace_id, account_identity_key, social_account_id (null on delete), post_id (unique, null on delete), external_post_id, platform, content_type, origin (ours/native), published_at, permalink, excerpt, first_seen_at, last_synced_at, availability; unique (account_identity_key, external_post_id).
- `analytics_publication_daily`: publication_id, date, impressions, reach, views, likes, comments, shares, saves, clicks, watch_time_ms, extra jsonb, provenance, collected_at; PK (publication_id, date).
- `analytics_account_daily`: account_identity_key, date, workspace_id, followers, extra jsonb, provenance; PK (account_identity_key, date).
- `analytics_sync_cursors`: account_identity_key, collector, status, cursor jsonb, high_watermark_at, oldest_reached_at, last_success_at, last_error; PK (account_identity_key, collector).

**Webhooks & events**
- `events` (outbox): id (uuidv7, doubles as idempotency id), workspace_id, type, subject_type, subject_id, payload jsonb, occurred_at. Single source for webhooks, activity feed and analytics.
- `webhook_endpoints`: id, workspace_id, url, description, secret_enc, event_types text[], status (active/paused/disabled), consecutive_failures, paused_at, last_success_at.
- `webhook_deliveries`: id, endpoint_id, event_id, attempt, status (pending/succeeded/failed/abandoned), request_headers jsonb, response_status, response_body (truncated), duration_ms, next_attempt_at, delivered_at; unique (endpoint_id, event_id, attempt); index (status, next_attempt_at).
- Event types to expose: post.created/updated/scheduled/unscheduled/publishing/published/failed/deleted/removed_on_network, post.approval_requested/approved/rejected, account.connected/needs_reauth/disconnected.

**Audit**
- `audit_log`: id, organization_id, workspace_id, actor_type (user/api_key/system), actor_id, action, subject_type, subject_id, changes jsonb, ip, user_agent, created_at; index (workspace_id, created_at). Tenant columns from day one (TryPost's activity_log lacks them).

**Notifications**
- `notification_preferences`: user_id, event_type, channel (email/in_app/push), enabled; PK (user_id, event_type, channel). Rows instead of a column per event.
