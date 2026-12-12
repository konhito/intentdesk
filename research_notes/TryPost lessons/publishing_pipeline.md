# TryPost publishing pipeline: lessons for a clean-room TS (BullMQ + Postgres) design

Source: https://github.com/trypostit/trypost (Laravel 13, AGPL-3.0), main branch, read via the GitHub API and raw.githubusercontent.com on 2026-12-12. These notes paraphrase ideas only. No code was copied. Do not port code from the repo.

Paths below are repo-relative; prefix them with `https://github.com/trypostit/trypost/blob/main/`.

---

## 1. Data model (as relevant to publishing)

- **One `posts` row = one post on one channel.** A post group (`post_group_id`) fans out into one row per social account. Two status columns sit on each row:
  - `status` (Post\Status): the editorial lifecycle. `draft → pending_approval → scheduled → publishing → published | failed`. `isSettled()` = published or failed.
  - `publish_status` (Post\PublishStatus): the network lifecycle. `pending → publishing → retrying → pending_review → published | failed | rejected | deleted`.
    - `isFinished` = published, failed, rejected or deleted.
    - `isClosed` = finished or pending_review.
    - `wentOut` = published or deleted.
  - Files: `app/Enums/Post/Status.php`, `app/Enums/Post/PublishStatus.php`.
- **Other publish fields on the row:**
  - `platform_post_id`, `platform_url`, `published_at`, `submitted_at` (review clock)
  - `retry_at` (when a rate-limit wait ends)
  - `error_message` (user-safe text)
  - `error_context` (JSON holding the category, the platform code, the redacted raw response, retry counters, and **all checkpoints**)
  - `thread_reply_ids`, `publication_updated_at`, `connection_warning_sent_at`, `last_reconciled_at`
  - All publish-field writes go through `writePublication()`. It sets its own clock (`publication_updated_at`) and leaves `updated_at` alone, so a publish attempt doesn't look like a user edit (`app/Models/Post.php`).
- **State transitions clear the opposite side.** For example, `markPublicationPublished` nulls `error_message`, `error_context` and `retry_at`, and `markPublicationFailed` nulls `platform_post_id` and `platform_url`. Commit 3f6032c1 fixed rows that were "published with an error".
- **Social account status:** `connected | disconnected | token_expired`. The account also stores `token_expires_at`, `last_verified_at`, `disconnected_at` and `scopes` (`app/Enums/SocialAccount/Status.php`).

## 2. End-to-end flow

### 2.1 Scheduler (routes/console.php)
Every scheduled command runs with `withoutOverlapping()->onOneServer()`.
| Cadence | Command | Purpose |
|---|---|---|
| every minute | `ProcessScheduledPosts` | claim due posts, plus dispatch due rate-limit retries |
| 15 min | `RefreshExpiringTokens` | proactive token refresh |
| 15 min | `CheckUpcomingPostConnections` | verify accounts with posts due in the next hour, then warn the owner |
| 30 min | `RecoverStuckPosts` | fail posts stuck over 1h, and expire Google Business Profile reviews |
| 5 min | `ReconcileGoogleBusinessPosts` | poll Google Business Profile review state |
| 15 min | `ResolveTikTokVideoIds` | fill in the real TikTok video id after moderation |
| daily | `CheckSocialConnections` | full sweep of connection health |

### 2.2 Pick-up (app/Console/Commands/ProcessScheduledPosts.php)
- **Query:** the `due` scope is `status = scheduled AND scheduled_at <= now()`, excluding posts held because the author or workspace owner is blocked.
- **Claim by compare-and-set:** `UPDATE posts SET status='publishing' WHERE id=? AND status='scheduled'`. The job is dispatched only if exactly one row changed. This is the main guard against double-dispatch; there are no long-held locks.
- **Second pass, `dueForLimitRetry`:** `publish_status = retrying AND retry_at <= now()`. The claim is atomic: it sets `retry_at = NULL` in the same guarded UPDATE, then dispatches the per-platform job.
- **Rate-limit waits are kept in Postgres, not in delayed jobs**, so a worker restart or Redis flush cannot lose them.

### 2.3 Jobs
- **`app/Jobs/PublishPost.php`** (tries=1) marks the post publishing. If the channel was deleted it finalizes the post as failed; otherwise it dispatches `PublishToSocialPlatform`. Its `failed()` handler also finalizes.
- **`app/Jobs/PublishToSocialPlatform.php`** is the core job.
  - **Queue:** `social-{platform}`, one queue per platform (`Platform::queue()`), so one slow network cannot starve the others.
  - **Uniqueness and locking:** `ShouldBeUnique` keyed by post id (uniqueFor 960s), plus `WithoutOverlapping("social-publish:{id}")` middleware (release 60s, expire at timeout + 60).
  - **Timeouts:** timeout 900s. The Horizon supervisor timeout is 930 and Redis `retry_after` is 960. The rule is **job timeout < worker timeout < queue visibility timeout**.
  - **Attempt limits:** `tries = 0` (unlimited) and `maxExceptions = 1`. Retries are counted **by cause** in `error_context` instead of by the queue, and `#[CountCrashesAsExceptions]` is set.
  - **`handle()` order:**
    1. Refresh the row. Return immediately if it is closed or waiting for a limit retry (idempotent on redelivery).
    2. If the author or owner is blocked, put the post back to scheduled.
    3. If the account is disconnected or `token_expired`, fail at once with a category.
    4. If the stored scopes lack the ones publishing needs, fail as `permission` with a "reconnect" message (`app/Support/ChannelPermissions.php`).
    5. **Re-validate the media against the same rule used at save time** (`app/Rules/ContentTypeCompatibleWithMedia.php`). Skip this when resuming an in-flight remote checkpoint, because the media is already on the network.
    6. Set `publish_status = publishing` and broadcast it over websockets (`PostStatusUpdated` event).
    7. Run up to 2 attempts. A `TokenExpiredException` on the first attempt triggers `ConnectionVerifier::verify` (refresh) followed by one more try.
    8. Record the result. A Google Business Profile `state` maps to PendingReview or Rejected; everything else is Published. Store any thread reply ids.
    9. Kick off follow-up jobs: `ResolveTikTokVideoId`, `SetYouTubeCover` and `SetFacebookReelCover`, each delayed and dispatched `afterCommit`.
    10. `FinalizePostPublication`.
  - **Exception routing:**
    - `PlatformUnavailableException` → `rescheduleForRetry` (release with delay, publish_status `retrying`).
    - `SocialPublishException` that is a limit → `waitForLimitRetry` (DB `retry_at`). Once those retries are exhausted → fail.
    - Any other `SocialPublishException` → fail with `userMessage`, the category, the platform code and the redacted raw response.
    - Any other `Throwable` → fail with a **generic** message and category `unknown`.
- **`app/Actions/Post/FinalizePostPublication.php`:**
  - Runs in a DB transaction with `SELECT … FOR UPDATE`. It does nothing if `status` is already settled, which makes it **idempotent and notifies once**.
  - Maps the outcome onto the editorial status, then calls `ScheduleNextOccurrence` (recurring posts).
  - After commit it emails every workspace member (each member's preferences decide delivery) and sends analytics.

### 2.4 Recovery and retry
- **`app/Console/Commands/RecoverStuckPosts.php`:**
  - Picks up rows with `status = publishing` and `updated_at` more than 1h ago, where publish_status is in flight, `retry_at` is null, and `publication_updated_at` is more than 1h ago. These are failed with category `timeout`.
  - Cleans derived files, then finalizes.
  - The message is special-cased when an Instagram comment or Pinterest pin is "unconfirmed".
  - Also expires Google Business Profile `pending_review` rows after a 24h ceiling counted from `submitted_at`.
- **`app/Actions/Post/RetryFailedPost.php`** (the user or admin "Retry" button):
  - Only for rows that are `failed/failed` and still have a channel.
  - Takes a row lock and compares `error_context` against what it read before (an optimistic check). Then it resets the row to pending/publishing and redispatches.
  - **It keeps only the checkpoints:** `thread_progress` (the live segments of a thread are never posted twice). Network checkpoints such as the TikTok publish_id and the Instagram, Threads and Pinterest workflows are kept only when the error category is *resumable* (`platform_unavailable`, `timeout`, `token_expired`, `job_failed`).
  - **Human confirmation step (`RetryCheck`):** if an Instagram first comment or a Pinterest pin is "unconfirmed", the user must confirm they checked the network before the retry runs. This trades automation for no duplicates.

## 3. Publisher (adapter) structure

- **Adapter contract:** one class per network in `app/Services/Social/*Publisher.php`, chosen by a `match` on the platform. The informal contract is `publish(Post): array{id, url, state?, thread_reply_ids?, flags...}`, and it **throws** one of:
  - `SocialPublishException` subclass per platform (`app/Exceptions/Social/*PublishException.php`). It carries `userMessage`, an `ErrorCategory`, `platformErrorCode`, `rawResponse` and an optional `retryAt`, plus an "isNetworkRejection" flag meaning the documented code is caused by the user, so it is not reported to error tracking. Each also implements a static `fromApiResponse()` mapper.
  - `TokenExpiredException`.
  - `PlatformUnavailableException(message, httpStatus, context, retryDelaySeconds, maxRetries, failure, retryLadderSeconds)`. This doubles as the **"still processing, poll later" signal**. Its `context` carries the checkpoint to merge into `error_context`.
- **`ErrorCategory`** (`app/Exceptions/Social/ErrorCategory.php`): `media_format, rate_limit, permission, content_policy, server_error, unknown, platform_unavailable, timeout, token_expired, job_failed, refused`.
  - `isResumable` covers platform_unavailable, timeout, token_expired and job_failed.
  - `needsUserAction` covers media_format, rate_limit, permission and content_policy.
- **Shared concerns:**
  - `Concerns/HasSocialHttpClient.php`: 120s timeout, 3× retry on 429 only. An "interactive" variant (3s connect / 5s total, no retry) is used for composer reads.
  - `Concerns/PublishesThreads.php` plus `app/Support/ThreadProgress.php`: generic thread and reply posting with per-segment checkpoints.
  - `Concerns/HostsProcessedImages.php`: re-hosts processed images on a public disk for networks that pull by URL.
  - `app/Support/Social/MediaDownload.php`: streams media to a temp file with a retry ladder.
- **Per-network summary.** Details are in the subagent research summarized in sections 5 and 8.
| Network | Media transfer | Async / polling | Checkpoint |
|---|---|---|---|
| Instagram (IG login and FB login) | Meta pulls from public URLs; story images fitted to 9:16 with a blurred background and re-hosted | container → status → `media_publish` → permalink; **one status read per job attempt**, release 60s × 120 (~2h) | `instagram_workflow` (stage, container ids), media_id saved before permalink, `instagram_comment_pending` |
| Threads | public URLs | poll in-job up to 30×3s (90s cap), then release 60s × 120; container expiry (24h) / "not found" (code 24/4279009) → new container, up to 3× | `threads_workflow` keyed by sha1(segment+options) |
| Facebook Page | form-encoded Graph; feed video via `file_url`; Reels/Stories via rupload `upload_url` with `file_url` header | in-job poll 5s × 60; Reel cover set after processing by separate jobs | none (risky; avoid repeating transient steps) |
| TikTok | PULL_FROM_URL only; photos >1080px re-rendered and hosted | sleep 5s, then release at 5s/30s/60s, then every 60s to 1h, timed from `tiktok_init_at` | `tiktok_publish_id`, `tiktok_init_at`, derivative paths |
| YouTube (Shorts) | download, then Google client resumable upload in 10MB chunks | none at publish; cover via `SetYouTubeCover` (poll processing every 60s ×30) then `ApplyYouTubeCover` | none; a 5xx on the **final chunk** = permanent "unconfirmed" (no re-upload) |
| X | ≤5MB images single POST; video/GIF/large: INIT (JSON) / APPEND 1MB / FINALIZE `{}` / STATUS | in-job up to 20 checks (`check_after_secs` ≤30s), then release 60s × 30 | `x_media` map (media ids valid ~24h; STATUS 400/404 → reupload) |
| LinkedIn (member, org) | images: initializeUpload + PUT; video: chunked PUT by instructions + finalize w/ ETags; PDF single PUT | poll asset AVAILABLE 30×5s | none; 5xx before post creation is retryable |
| Bluesky | uploadBlob (JPEG <976KB); video to the video service with service-auth from the real PDS | getJobStatus backoff, retry the whole upload up to 3× in 420s | resume thread: check getPostThread for an existing reply first |
| Mastodon | multipart `/api/v1/media` | — | **`Idempotency-Key` header** (post id + content hash) |
| Pinterest | image base64; carousel URLs; video `/media` → S3 multipart | in-job 3s ×30 (90s), then release 60s ×120 | `pinterest_workflow` {key=sha1(media id,url), media_id}; `pinterest_pin_pending` |
| Google Business | photo via `sourceUrl` (hosted JPEG) | returns 200 before review → PendingReview → reconcile every 5 min, 24h ceiling | derived JPEG kept until review settles |
| Telegram | Telegram fetches URLs (5MB photo / 20MB other); global bot token | — | none |
| Discord | multipart `files[n]` + `payload_json`; global bot token; check that the channel belongs to the guild | — | none |

## 4. Idempotency, checkpoints, retries

### 4.1 Layers of double-post protection
1. **Compare-and-set claim** in the scheduler (`status scheduled → publishing`, and `retry_at → NULL` for limit retries).
2. **Job uniqueness** per post id, plus a per-post overlap mutex.
3. **Re-read the row at job start.** Exit if it is closed or waiting.
4. **Remote checkpoints in `error_context`** (`app/Support/Social/PublishCheckpoint.php`): save the remote id **immediately after the step that created it**, before any further call. On resume, skip creation and go straight to polling or publishing.
5. **"Pending" flags before non-idempotent calls.** `instagram_comment_pending` and `pinterest_pin_pending` are written *before* the POST. If the outcome is unknown (5xx, timeout, connection reset), the flag stays, so the system **refuses to resend automatically** and asks a human. The flag is rolled back only on a definite 4xx.
6. **Thread progress:** each published segment is stored as `{hash, id, url}`. A resume keeps the root even if it was edited, and keeps replies only up to the first one whose hash changed.
7. **Network-native idempotency where it exists:**
   - Mastodon has the `Idempotency-Key` header (valid 1h).
   - Threads returns the existing post id when `threads_publish` is called again on an already-published container.
   - Bluesky checks for an existing reply before posting it again.
8. **Final-step ambiguity is treated as "unconfirmed", never "retry".** Examples: the YouTube final chunk 5xx, the Pinterest pin, and TikTok's `invalid_publish_id` arriving more than 5 minutes after init. The user is told "check your profile before republishing".
9. **Terminal states are read-only.** Re-clicking Publish on a failed post once caused duplicates.
10. **Never guess remote ids heuristically.** Matching by caption or by "latest media in the list" assigned the wrong videos to 17 TikTok posts. Instagram returns `container_id_only` instead of guessing.

### 4.2 Retry policies (three distinct budgets)
- **Platform unavailable / still processing:** `release(delay)` of the same queue job, with publish_status `retrying` and `next_attempt_at` stored. The default is 6 × 600s (~1h). A publisher can override this with its own delay and max (e.g. 60s × 120 for container polling) or with a ladder (e.g. 60/120/300/600s for media downloads). **Each cause has its own counter key** (`retry_count`, `processing_retry_count`, `ladder_retry_count`), so the ladders don't use up each other's budgets (commits 5a97d234, 18e9b08f). Once the budget is spent the job fails, using an optional "failure" exception that was pre-baked for this case.
- **Rate limit / quota** (`app/Support/Social/LimitRetryPolicy.php`): back off 1h, then 2h, then 4h. If the network sent a reset time later than the backoff, that wins, capped at 24h. After the 3rd refusal the post fails. The wait is stored in `retry_at` in the DB. Expiring remote ids (TikTok publish_id, X media ids) are dropped before the wait; thread checkpoints are kept.
- **Token expired:** one in-job refresh and retry. After that the post fails and the account becomes `token_expired`.
- **`NetworkLimitReset`** (`app/Support/Social/NetworkLimitReset.php`):
  - Reads `Retry-After`, `x-rate-limit-reset`, `x-user-limit-24hour-reset`, `x-app-limit-24hour-reset`, `ratelimit-reset`, `x-ratelimit-reset` and `x-ratelimit-reset-after`.
  - Also reads `retry_after` in the body and `parameters.retry_after` (Telegram), plus Meta's `X-Business-Use-Case-Usage` header (`estimated_time_to_regain_access`, in minutes).
  - A number of 1e9 or more is treated as an epoch; a smaller number is seconds. The latest future instant wins.
- **Stuck-post sweeper:** anything in flight with no progress for 1h is failed with category `timeout`. Because that category is resumable, a manual retry keeps the checkpoints.

### 4.3 Which errors retry and which are permanent (cross-platform rules)
- **Transient:** connection errors, 5xx (YouTube: only 500/502/503/504), 429, Meta codes 1/2/4/17/32/80001/80002, and non-JSON bodies (WAF or truncated responses). These are safe to retry **only before the remote object exists** (e.g. media init/upload). A 5xx on the final create/publish call is ambiguous.
- **Token dead:**
  - Meta: 190, plus Facebook subcodes 458/459/460/463/464/467.
  - TikTok: `access_token_invalid/expired`. A bare 401 is *not* dead, because TikTok also returns 401 for missing scopes.
  - X: 401 or `unsupported-authentication`.
  - Mastodon: only 401 (403 can mean a scope problem).
  - Telegram/Discord: a 401 means the operator's bot token is broken. It never disconnects an account.
- **Limit:** see section 3 in each mapper. Examples: Instagram 2207042 (daily publishing limit), TikTok `spam_risk_too_many_posts`, YouTube `uploadLimitExceeded`, X `usage-capped`, Google Business Profile `RESOURCE_EXHAUSTED`.
- **Permanent (user action needed):** media format, content policy (duplicate post, empty text, caption limits), permission (scopes, bot no longer admin, board deleted).
- **Message normalization:**
  - A per-platform table maps documented codes to translated user messages. Next comes the provider's own message field, never shown for a 5xx body. The last resort is a generic message.
  - Only `SocialPublishException.userMessage` reaches the UI or email. Raw PHP errors once leaked server paths into emails (08e64ae0).
  - Raw responses are logged through `TokenRedactor`, which has gaps: refresh_token, Bluesky JWTs and client_secret are not redacted.
- **Error reporting:**
  - Only failures that could be our bug are reported to error tracking. Token expiry and documented user-caused rejections are logged, not reported.
  - Every log line carries post_id, platform, content_type and a **media snapshot** (url, mime, size, type), so a CDN miss can be told apart from an API rejection.

## 5. Tokens, disconnect detection, notifications
- **`app/Services/Social/ConnectionVerifier.php`:**
  - `verify()` calls the cheap verify endpoint with the current token *first*. It refreshes only on a 401 or when the token is hard-expired.
    - The reason: X and Bluesky use **single-use refresh tokens**, so refreshing needlessly during a race kills the token family.
    - Platforms with nothing to refresh rethrow instead: Facebook Page tokens, Mastodon, and the Telegram/Discord bot tokens.
  - `refreshToken()`:
    - Takes a **per-account distributed lock** (`token_refresh:{id}`, 120s, longer than the slowest refresh).
    - Re-reads the DB and skips the refresh if another process already rotated the refresh_token.
    - If it cannot get the lock and the stored token is expired, it throws "unavailable" rather than continuing with a dead token.
  - After a rejected refresh it reloads the account. If the access_token has changed (a concurrent winner), it verifies with the new one before declaring the account dead.
  - It never persists a blank token from a 200 response.
  - Refresh HTTP timeouts are 30s / 10s connect and deliberately generous: giving up on a request the provider already processed loses a single-use refresh token for good.
- **`app/Services/Social/TokenRefreshClient.php`** classifies refresh responses:
  - connection error, 5xx or 429 → unavailable
  - any other 4xx → expired
  - An optional body classifier handles providers that send transient errors as 4xx (Meta) or dead tokens as 200 (TikTok `invalid_grant`).
- **Proactive refresh** (`RefreshExpiringTokens` every 15 min → `RefreshSocialToken` job, unique per account for 900s):
  - **Rotating-refresh platforms** are refreshed 30 min before expiry. A wider window would only rotate more often.
  - **Instagram and Threads** extend their long-lived token instead and *cannot* be refreshed once expired, so they are refreshed 1 day early. If no expiry is given, assume 60 days. A null `token_expires_at` silently drops the account from every refresh path (545a7798).
  - Bluesky falls back to re-authenticating with the stored app password. `refreshSession` must be a truly **bodyless** POST.
- **Pre-publish safety net** (`app/Jobs/VerifyUpcomingPostConnections.php`): for posts due within 1h, it verifies the account only when the nearest post is less than 30 min away and the account was not verified in the last 40 min. This saves the API budget, which is billed on X.
  - **Status-flip claim:** it marks the account token_expired under a status lock, then claims the posts with a `connection_warning_sent_at` row lock (ordered by id to avoid deadlocks).
  - **Notification limits:** it emails a single `PostAtRisk` digest, with a 60-min re-notify cooldown and a 5-min grace after another process already sent `AccountDisconnected`.
- **Notifications:**
  - `FinalizePostPublication` sends `PostPublished` or `PostPublishFailed` to each workspace member, gated by per-user preferences.
  - Separately: `AccountDisconnected` and `PostAtRisk` emails, websocket `PostStatusUpdated` broadcasts, and outbound webhooks (`DispatchWebhook` on its own queue).

## 6. Limits and media
- **Text and media limits per platform** (`app/Enums/SocialAccount/Platform.php`):
  - Max characters: LinkedIn 3000, X 280 (long posts for subscribers), TikTok 2200, YouTube 5000, Facebook 10000, Instagram 2200, Threads 500, Pinterest 800, Bluesky 300, Mastodon 500, Telegram 4096 (caption 1024!), Discord 2000, Google Business 1500.
  - Max images: LinkedIn/Facebook/Instagram/Threads/Telegram/Discord 10, X/Bluesky/Mastodon 4, Pinterest 5, Google Business 1.
  - Instagram allows at most 5 hashtags.
  - Alt-text limits are also defined per platform.
  - Text-only posts are not supported on TikTok, YouTube, Instagram or Pinterest.
- **Per-content-type media rules:** `app/Enums/PostPlatform/ContentType.php`, enforced by `app/Rules/ContentTypeCompatibleWithMedia.php`.
  - Size caps: LinkedIn 5MB image / 5GB video / 10 min / PDF 100MB; Bluesky video 300MB / 10 min; Mastodon 10MB / 40MB; Telegram 5MB / 20MB; Discord 20MB.
  - Aspect ratios: Telegram 0.05–20; Google Business at least 250×250.
  - YouTube Shorts are at most 3 min and need a title.
- **Validation runs in three places:** in the composer, at schedule time (also for the API/MCP paths), and **again in the job** before calling the network.
- **Processing** (`app/Services/Media/MediaOptimizer.php`):
  - Uses Intervention Image (GD; Imagick only for the blurred 9:16 canvas). Images are re-encoded to JPEG per platform with a max width of 2048 and a byte budget (e.g. Bluesky 976KB). If still too big, it shrinks 10% at a time.
  - GIFs pass through untouched. Before decoding it estimates memory and skips the image if that exceeds 256MB.
  - **No ffmpeg; videos are never transcoded.** They are validated and rejected instead.
- **Covers and thumbnails always happen after publishing**, as separate jobs (YouTube, Facebook Reels). A cover failure becomes a warning on a published post, never a failure.
- **Hosted derivatives** (TikTok photos, Instagram/Facebook story canvases, Google Business JPEGs) are cleaned up only after the remote side has settled. The cleanup must swallow its own errors: a failed delete in `finally` once turned a live TikTok post into "failed" (3cf9af9c).

## 7. Queues and Horizon (config/horizon.php, config/queue.php)
- **Supervisors:**
  - `supervisor-1` on default/posthog/broadcasts: timeout 630, max 10 in production.
  - **`social-publishing`** on all *enabled* `social-{platform}` queues: balance=auto by time, min 1 / max 3 locally and max 10 in production, timeout 930, memory 256MB, tries 1.
  - `webhooks` (timeout 60), `analytics`, `media-imports`, `media-adoption` (up to 20 processes), `rss-feeds`.
- **Redis:** `retry_after` 960, which is above the 900s job timeout and the 930s supervisor timeout.
- **Lesson (ca497e1f):** one worker per platform queue (minProcesses 1 each) meant 19 idle workers at ~75MB each. Subscribe only to enabled platforms.
- **Other shared jobs:** `RefreshSocialToken` (unique per account), `ReconcileGoogleBusinessPost` (unique per post, tries 3, timeout 180), and the cover jobs (unique per post).

## 8. Gotchas from commit history and code comments
Short sha / PR in parentheses where known.

### Pipeline
- **Async publishes posted twice on retry** because a new container or publish_id was created every time. Checkpoint the remote id and resume it (45464255, #281).
- **Long in-job polling, then failure, creates a fresh container on each retry** that hits the same wall. Use a short bounded in-job wait (~90s), then checkpoint and release once a minute for up to 2h (#582 Threads, #588 Pinterest).
- **Outages were once marked Failed.** That led to the "Retrying" state. The first version looped forever, so a cap was added, plus a stuck-post sweeper (d336f790, #246).
- **A shared retry counter let different causes use up each other's budgets.** Use a counter per cause (#564).
- **CDN download dropped mid-transfer (cURL 18).** In-job retries pushed the job past its timeout. Use one try per run with 1/2/5/10-minute release delays, and reopen the file sink on each attempt (#564).
- **Cleanup in `finally` threw and hid a successful publish** (3cf9af9c).
- **Raw errors, including server paths, reached failure emails** (08e64ae0).
- **Only Unknown-category failures should go to error tracking**; the rest is noise (1f114d46, #390).
- **Contradictory row state** (published but carrying an error). Make terminal states read-only (3f6032c1).
- **horizon.php is evaluated before app config is loaded**, so read env() directly (ca497e1f, #321).

### Tokens
- **X refresh tokens are single-use** and reuse kills the token family. Verify first, rotate only when needed, use a 30-min window on a 15-min cron, and tolerate losing a race (2f4b9741).
- **Checking for "expiring soon" in 23 publishers rotated valid tokens.** Remove the check; refresh only when expired, or reactively (3dd1804c).
- **Refresh/verify race:** reload the account and use the newly saved token before disconnecting (ba8068f5).
- **Meta rate-limit codes 4/17 arrive as a 4xx OAuthException** and were disconnecting accounts (83ba72dd). Dead tokens also come under non-190 codes (100). Classify the known transient codes, treat everything else as dead, and treat a non-JSON body as transient (1adef778, #254).
- **Null token expiry on Instagram/Threads** dropped the account from refresh entirely (545a7798).
- **Bluesky:** `refreshSession` with a body is rejected (#316). Outages caused false "reconnect" emails (6f96d67d).
- **TikTok:** a dead refresh token can come back as HTTP 200 with an error in the body (1f114d46).

### Meta
- **Instagram 2207027 ("not ready")** on `media_publish` means keep the container and retry. Business Use Case (BUC) limits arrive as 400 (1f114d46).
- **Instagram sends user-fixable subcodes under the "transient" codes 1/4.** Check documented rejections before the transient check.
- **A failed Instagram carousel child is skipped**, not fatal. A blank id from `media_publish` means pending.
- **When the container is already PUBLISHED on resume, the media id is not exposed.** Do not guess from the `/media` list.
- **Threads containers can be "not found" right after creation, and expire after 24h** (#280).
- **Facebook:**
  - JSON bodies silently drop `attached_media` (eed10193).
  - A null message gives error 197; omit the key instead (3f6032c1).
  - The rupload flow must use `upload_url` with a `file_url` header; an invented transfer step returned 200 and uploaded nothing (c379c4c1, #361).
  - Page Stories are video-only (8dfa664f). A Reel cover needs extra scopes (#541).
  - A link only unfurls when sent in `link`. A scrape failure should retry once without the link.
  - Resending a thumbnail after a transient error can double-post the video.
- **Meta analytics retired the "plays" and "impressions" metrics** (#362).

### TikTok
- **`invalid_publish_id` arrived for publishes that had actually succeeded**, which caused a manual duplicate. Treat refusals as pending for 5 min, poll at 5s/30s/60s and then every minute, and never re-init (18252b43, #443).
- **Matching the video id by caption gave posts the wrong videos.** The id only appears after moderation and only for public posts. Use a sweep for 30 days (9d07bc00, #400).
- **Photos over 1080px are rejected under PULL_FROM_URL.** Host a resized derivative (c5fca040). creator_info needs `{}`, not `[]` (#224).
- **Other TikTok rules:**
  - `privacy_level` must be chosen explicitly (UX guideline).
  - Duet, stitch and comment are disabled by default.
  - creator_info is cached for 5 minutes, and refusals come back as 200 with an error code in the body.

### X
- **Chunk size:** 5MB chunks got an empty 413 at the edge, so use 1MB.
- **Request shapes:** FINALIZE needs the body `{}`; STATUS uses the `command=STATUS` query form; media ids must be strings (7d82cc3f, 8f4d33cc, 38d74e35).
- **APPEND loop leaked memory** (~4MB per chunk). Free buffers between chunks; the same fix was applied to LinkedIn and YouTube (5b065ce1, 317788eb).
- **Still processing after 20 polls failed the post.** Checkpoint the media ids and re-upload if STATUS returns 4xx. A duplicate-tweet 403 is a content error (1f114d46). Detect the MIME type from the bytes (4417aa99).

### LinkedIn
- **"Little text" markup:** unescaped `\ | { } @ [ ] ( ) < > # * _ ~` silently truncates the post while the API returns 201. Escape everything except URLs and real hashtags (b97cf334, #446).
- **Wait for assets to reach AVAILABLE before posting.** A 5xx before the post exists can be retried (49c77406).
- **Use `feed/update/{urn}` URLs** (#272).
- **The Posts API doesn't scrape links.** Build the article card from OpenGraph yourself.
- **Thread comments must be text-only and use the /v2 socialActions endpoint.** A 404 right after posting means "not yet available".

### Pinterest
- **Spurious 400 code 1** ("doesn't allow you to save Pins") that succeeds minutes later. Retry 5 × 2 min on its own counter (#543, #278).
- **Video pins need a key frame or cover** (27151bd9).
- **Video processing can take more than 5 min.**

### Bluesky, Mastodon, YouTube, Discord, Telegram, Google Business
- **Bluesky:**
  - Mention facets need DIDs (eaef12b3), and facet offsets are UTF-8 byte offsets.
  - Send `aspectRatio` (#526).
  - The video service fails jobs at random, so retry. An unconfirmed email blocks video (#396).
  - Video service-auth must be scoped to the real PDS from the DID doc, not to the entryway.
  - Link cards are client-built, with the thumbnail re-uploaded as a blob.
- **Mastodon:** text is plain, so editor HTML showed up literally; strip it (a1fef5aa, #447). Use the Idempotency-Key header. Array query params need the `id[]=` form.
- **YouTube:** a 502 returns an HTML page that became the user-facing error (1f114d46). Shorts are 3 min max and need a title. A 5xx on the final chunk means "unconfirmed".
- **Discord:**
  - Forum and media channels need threads (bf0494fb).
  - Validate that the channel belongs to the guild (cross-tenant risk).
  - Use `allowed_mentions: {parse: []}`.
  - Compute effective permissions, honouring the overwrite order.
- **Telegram:** captions are limited to 1024. If the text is longer, send the media and then the text as a second message.
- **Google Business:** a 200 arrives before review, which needs the reconcile loop. Location `pageSize` is silently clamped to 20. Unknown states are treated as pending (fail-closed).
- **Importing external posts** re-imported 3,037 of our own Facebook posts. Match by remote id and wait until it is resolved (#394, #495).

### Recurring themes
1. Processing time vs. job timeout.
2. Error classification: dead token vs. limit vs. transient, often hidden in 2xx/4xx/HTML bodies.
3. Refresh-token rotation races.
4. APIs that accept wrong payloads silently (JSON vs. form, null vs. omitted, `[]` vs. `{}`, unescaped markup).
5. Undocumented limits.
6. Rules enforced only in the UI.
7. Internals leaking into user messages.

---

## 9. Recommended clean design for our pipeline (TypeScript, BullMQ/Redis, Postgres)

### 9.1 Tables
- `post_targets`: one row per (post, channel). This is the unit of publishing.
  - Columns: `id, post_id, channel_id, platform, scheduled_at, state, attempt_seq, retry_at, next_poll_at, remote_id, remote_url, error_category, error_code, error_message_key, error_detail_redacted, checkpoint jsonb, counters jsonb, state_changed_at, settled_at, notified_at, version`.
- `publish_attempts`: an append-only audit log. Columns: `target_id, seq, started_at, finished_at, outcome, category, http_status, provider_code, redacted_response, media_snapshot`. Our upstream system keeps no attempt log, and debugging their posts depends on log lines.
- `channels`: `status (connected|needs_reconnect|disabled)`, `token_expires_at`, `refresh_strategy (rotate|extend|none)`, `last_verified_at`, `scopes`, `disconnected_at`, `warning_sent_at`.

### 9.2 Target states (single explicit state machine; transitions only via guarded UPDATE … WHERE state = $expected RETURNING)
```
draft -> scheduled -> queued -> publishing -> published
                                    |  \-> processing (remote accepted, polling) -> published | failed
                                    |  \-> waiting_retry (transient: retry_at) -> queued
                                    |  \-> waiting_limit (rate/quota: retry_at)  -> queued
                                    |  \-> pending_review (GBP-like) -> published | rejected
                                    |  \-> unconfirmed (ambiguous final step; human check) -> queued | failed
                                    \-> failed (terminal, category)        published -> deleted_remote
```
- **Terminal states:** `published`, `failed`, `rejected`, `deleted_remote`. They are read-only; a retry is a separate, explicit, audited transition back to `queued` that keeps checkpoints only for resumable categories.
- `unconfirmed` is a first-class state. Upstream encodes it as flags inside error_context; making it a state is cleaner.

### 9.3 Scheduling and jobs
- **Dispatcher tick:** every 15–30s, protected by a Postgres advisory lock (in place of BullMQ repeatable + onOneServer).
  - `UPDATE post_targets SET state='queued', attempt_seq=attempt_seq+1 WHERE id IN (SELECT id … WHERE (state='scheduled' AND scheduled_at<=now()) OR (state IN ('waiting_retry','waiting_limit') AND retry_at<=now()) ORDER BY scheduled_at LIMIT 500 FOR UPDATE SKIP LOCKED) RETURNING id, platform, attempt_seq`.
  - Then `queue.add('publish', {targetId}, {jobId: `${targetId}:${attempt_seq}`})`. The deterministic jobId deduplicates at the BullMQ level.
  - Write each enqueue to an outbox table in the same transaction if you need strict at-least-once delivery.
- **All long waits live in Postgres** (`retry_at`, `next_poll_at`), not in BullMQ delayed jobs. A Redis loss then costs only in-flight attempts, and the dispatcher re-derives everything. Short polling delays (under 2 min) may use BullMQ `delay`, but write `next_poll_at` too.
- **Queues:**
  - `publish:{platform}`, one per enabled platform, so per-network concurrency and rate limits can be set with the BullMQ `limiter` (e.g. X and Instagram low, Telegram high).
  - A separate `poll:{platform}` queue for status checks, so cheap polls don't sit behind uploads.
  - Also: `media`, `tokens`, `notify`, `webhooks`, `reconcile`.
- **Job options:**
  - `attempts: 1`. Retries are our own transitions, not BullMQ's.
  - `lockDuration` greater than the longest single step. Keep every step under ~5 min, and break long uploads into resumable chunk jobs.
  - Set `removeOnComplete` / `removeOnFail` with retention.
  - Make the stalled-job handler idempotent; it is equivalent to Redis `retry_after`.
- **Worker step:**
  1. `SELECT … FOR UPDATE NOWAIT`. If the state is not `queued` or `processing`, or the attempt_seq doesn't match, exit.
  2. Set `publishing`.
  3. Run the preflight checks: channel status, scopes, media re-validation (skipped when resuming a checkpoint), token freshness.
  4. Call `adapter.step()`.
  5. Persist the checkpoint after **every** remote side effect, using a single-row UPDATE.
  6. Translate the outcome into a transition.
  7. Finalize the parent post (lock the post row, compute the aggregate, notify once via a `notified_at` compare-and-set).
- **Sweepers:**
  - `stuck` (5 min cadence): rows in `publishing` with `state_changed_at` older than 2× lockDuration go to `waiting_retry`, with category `timeout` (resumable, checkpoint kept). Upstream fails these, which we think is too harsh.
  - `reconcile`: pending_review rows, plus late remote ids such as TikTok's.
  - `token-refresh`, `pre-publish-verify` and cleanup of hosted derivatives.

### 9.4 Adapter interface (own words)
```ts
interface PlatformAdapter {
  platform: Platform;
  capabilities: { textOnly; maxChars; maxMedia; mediaRules: MediaRule[]; threads; polls; altText; idempotencyHeader?: boolean };
  validate(target, media): ValidationIssue[];               // same fn used by composer, API, scheduler, worker
  prepareMedia?(target, media): Promise<PreparedMedia[]>;   // resize/re-host derivatives; returns cleanup handles
  step(ctx: PublishContext): Promise<StepResult>;           // resumable; reads ctx.checkpoint, must call ctx.save(checkpoint) after each remote side effect
  poll?(ctx): Promise<StepResult>;                          // status check for processing state
  classify(err: HttpErrorLike): ClassifiedError;            // pure mapper, unit-tested against recorded fixtures
  verify(channel): Promise<'ok'|'dead'|'unavailable'>;
  refresh?(channel): Promise<TokenSet>;                     // strategy: rotate|extend|none
  afterPublish?(ctx): FollowUp[];                           // covers, id resolution, first comment
}
type StepResult =
 | { kind: 'published'; remoteId; url; warnings? }
 | { kind: 'processing'; checkpoint; pollAfterSec; budgetKey; maxPolls }
 | { kind: 'pending_review'; remoteId }
 | { kind: 'unconfirmed'; checkpoint; userMessageKey };     // ambiguous non-idempotent step
type ClassifiedError = { category: 'transient'|'rate_limit'|'auth_dead'|'permission'|'media'|'content'|'unknown';
  retryAt?: Date; providerCode?: string; userMessageKey: string; userCaused: boolean; phase: 'before_remote_object'|'final_commit' };
```
- **Phase-aware retry rule:** a `transient` error in `before_remote_object` gets an automatic retry. A `transient` error in `final_commit` with no idempotency key goes to `unconfirmed`. If a native idempotency key exists (Mastodon), or the call is idempotent (Threads publish, polling), retry it.

### 9.5 Retry rules
| Cause | Policy | Budget (own counter) |
|---|---|---|
| transient before remote object | 1m, 2m, 5m, 10m, 10m… | ~6 attempts / 1h |
| processing poll | fixed per platform (TikTok 5s/30s/60s then 60s; IG/Threads/Pinterest 60s) | ~2h (TikTok 1h) |
| download/CDN failure | 1/2/5/10 min | 4 |
| rate limit / quota | max(network reset, 1h→2h→4h), cap 24h | 3 |
| platform-specific flake (Pinterest code 1) | 2m ×5 | own key |
| token expired | refresh under lock, retry once in-step | 1 |
| auth_dead / permission / media / content | fail now, mark channel if auth | — |

- **Extract the reset instant** from every header form listed in section 4.2. Keep separate per-cause counters in `counters` jsonb.
- **Drop expiring remote ids** (X media ids ~24h, TikTok publish_id) before a long wait; keep thread progress.

### 9.6 Tokens
- **Per-channel lock** (`pg_advisory_xact_lock(hash(channel_id))` or a Redis lock with TTL longer than the refresh timeout).
- **Single-flight refresh:** re-read the row inside the lock, and skip the refresh if the refresh_token has changed.
- **Verify before rotating** on single-use refresh-token platforms.
- **Proactive refresh windows:** `rotate` 30 min before expiry, `extend` (Instagram/Threads) 24h before. Treat a missing expiry as a 60-day default and never as null.
- **Classify refresh failures:** connection error, 5xx or 429 → unavailable (never disconnect). Any other 4xx → dead, except for per-provider body overrides (TikTok `invalid_grant` in a 200, Meta transient codes in a 4xx).
- **Never save a blank token.**
- **Pre-publish verify** in the T-30 min window, throttled by `last_verified_at` (40 min). Send one digest email with a cooldown.

### 9.7 Media
- **Validate in three places** (composer, schedule/API, worker) with one rule set per (platform, content type).
- **Images:** use sharp to produce per-platform derivatives (max dimension, byte budget, JPEG; keep GIF/PNG where the network allows). Re-host them under a public, short-lived path for pull-based networks (TikTok, Meta, Google Business Profile, Telegram). Clean up only after the post settles; cleanup must never throw into the publish path.
- **Video:** probe with ffprobe (duration, codec, fps, dimensions) at upload time, which upstream lacks. Optionally transcode with ffmpeg to a safe H.264/AAC MP4 profile for networks with strict specs (Instagram Reels, TikTok). Stream downloads to disk and upload in chunks (X 1MB, YouTube 8–10MB resumable, LinkedIn per instructions). Watch memory per chunk.
- **Covers and thumbnails:** always a follow-up job after the remote side is ready. A failure becomes a warning on a published target.

### 9.8 Observability and UX
- **Error output:** store `error_message_key` (i18n) plus a redacted detail. Show only mapped messages. Report to the error tracker only `unknown` errors and our own bugs. Include a media snapshot in logs.
- **Redaction:** cover access_token, refresh_token, JWTs, client_secret and Bearer tokens, both in URLs (cURL error messages include the URL) and in bodies.
- **Notifications:** send a websocket event on every transition. Email is sent once per post on settle (compare-and-set on `notified_at`), plus channel-at-risk and disconnect digests with cooldowns.
- **Tests:** keep a fixture library of real provider error bodies for each `classify()`. Most upstream bugs were classification errors.
