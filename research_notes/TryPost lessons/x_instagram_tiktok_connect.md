# TryPost (trypostit/trypost, AGPL-3.0): connecting X, Instagram and TikTok, and their platform UX

Read from the main branch with the GitHub API and raw.githubusercontent on 2026-12-12. Nothing was cloned. These are ideas only; no code was copied.

## Shared connection architecture (applies to all three)

- **Routes:** `routes/app.php`
  - Start: `GET connect/{x|tiktok|instagram|instagram-facebook}` (needs auth and a current workspace).
  - Callback: `GET accounts/{platform}/callback`. It runs without workspace middleware and resolves the workspace from a "pending connection" saved when the flow started.
  - Confirm page: `GET/POST connect/{platform}/finish` (`SocialConnectionController`).
- **Base controller:** `app/Http/Controllers/Auth/SocialController.php`
  - `redirectToProvider` calls Socialite with `->scopes(consentScopes())`, which are the scopes saved on the pending connection.
  - `handleCallback` reads the scopes the provider reports as granted. If a scope needed to publish is missing, it refuses the connection (`refusalForMissingPublishScopes`), so it never stores an account that can only fail later.
  - It does not save the account right away. It builds "identity cards" (`PendingConnection::identity`, in `app/Support/Social/PendingConnection.php`). The user then confirms or selects on a finish page, which has a "Switch account" link.
  - A reconnect may only reuse a row when the provider returns the same identity. A different account is refused (`SocialAccount::connectIdentity`).
- **Scopes as config:** `config/trypost.php` → `platforms.{x,tiktok,instagram,instagram-facebook}`
  - `scopes`: can be overridden per env, e.g. `X_SCOPES`, `TIKTOK_SCOPES`, `INSTAGRAM_SCOPES`, `INSTAGRAM_FACEBOOK_SCOPES`.
  - `required_scopes`.
  - `permissions.{publish, followers, post_insights, post_history, thread_replies}.scopes`: maps each feature to the scopes it needs. This lets a self-hoster trim scopes, and the features that need them turn off cleanly. `app/Support/ChannelPermissions.php` reads it, and `resources/js/lib/app/channelPermissions.ts` mirrors it for the frontend.
- **Credentials:** `config/services.php`, keys `x`, `tiktok`, `facebook`, `instagram` (`*_CLIENT_ID`, `*_CLIENT_SECRET`, `*_CLIENT_REDIRECT`), with matching entries in `.env.example`.
  - `instagram-facebook` reuses the `facebook` app credentials. Its redirect is hard-coded to the named route.
  - Platform toggles: `X_ENABLED`, `TIKTOK_ENABLED`, `INSTAGRAM_ENABLED`, `INSTAGRAM_FACEBOOK_ENABLED`.
- **Token storage:** `app/Models/SocialAccount.php`
  - `access_token` and `refresh_token` use the `encrypted` cast and are `$hidden`. `token_expires_at` is stored alongside.
  - `meta` JSON holds platform extras: `x_subscription_type`, `ig_user_id`, `page_id`, and so on.
- **Refresh:**
  - `RefreshExpiringTokens` runs every 15 minutes and `CheckSocialConnections` runs daily (`routes/console.php`).
  - The work happens in `app/Jobs/RefreshSocialToken.php` and `app/Services/Social/ConnectionVerifier.php`.
  - Refreshes hold a lock (120 s) and use long timeouts, because X and TikTok refresh tokens are single-use and rotate. Losing a response would lose the token. If a refresh is rejected, they check whether the access token still works before disconnecting, since a concurrent refresh may already have consumed the token.

## 1. X

- **OAuth:** OAuth 2.0 Authorization Code with PKCE, through Laravel Socialite's built-in `x` driver (`laravel/socialite ^5.24`, which has PKCE on).
  - Controller: `app/Http/Controllers/Auth/XController.php`, a thin wrapper over `SocialController`.
  - `socialiteproviders/twitter` (OAuth 1.0a) is still listed in `composer.json`, but no code registers or uses it. It appears to be a leftover.
- **Scopes:**
  - Requested: `tweet.read tweet.write users.read media.write offline.access` (`config/trypost.php`, override with `X_SCOPES`).
  - Required: `tweet.read users.read media.write offline.access`.
  - Publish gate: `tweet.write`. `media.write` is for the v2 media upload.
- **Callback:** `{APP_URL}/accounts/x/callback`, route `app.social.x.callback`. Set as `X_CLIENT_REDIRECT` in `.env.example`.
- **Tokens:**
  - The access token TTL defaults to 7200 s (`Platform::defaultTokenTtlSeconds`).
  - `refreshXToken` POSTs to `api.x.com/2/oauth2/token` with `grant_type=refresh_token`, using HTTP Basic auth with the client id and secret, and stores the rotated refresh token.
  - `afterConnected` calls `verifyAccessToken`, which hits `/users/me?user.fields=subscription_type,verified_type`.
- **Long posts:**
  - `app/Actions/SocialAccount/SyncXSubscription.php` stores `x_subscription_type` and `x_verified_type` in meta. They are re-checked on connect and by the daily verify.
  - `SocialAccount::hasXLongPosts()` is true for `Basic`, `Premium` or `PremiumPlus`, or for `verified_type=business`. Those accounts get a 25,000-character limit (`X_LONG_POST_LENGTH`); everyone else gets 280 (`Platform::maxContentLength`).
  - The per-account limit is enforced in `app/Rules/ContentFitsPlatformLimits.php` and exposed as `max_content_length` in the API.
- **Threads:**
  - Replies live in `meta.thread_replies`, up to 24 (`ThreadReplies::MAX_REPLIES`).
  - `app/Services/Social/XPublisher.php` posts each reply with `reply.in_reply_to_tweet_id`. Each reply is checked against the same limit, and any reply can be a poll (`x_poll`).
  - The docs warn that X bills each reply as a separate post.
- **Per-post API cost:** this is handled by operator-side settings and in the UX. There is no per-user plan limit, and no "bring your own keys" for each user.
  - Self-hosting means you bring your own app: you set `X_CLIENT_ID` and `X_CLIENT_SECRET` and pay your own X bill.
  - **Link defusing (`X_DEFUSE_LINKS`, `config trypost.platforms.x.defuse_links`):** rewrites links in the X version only, e.g. `example(.)com`. X bills link posts at about $0.20 against $0.015 for plain posts (`app/Support/Admin/Quota/XPricing.php`) and gives them less reach.
    - The frontend mirror is `resources/js/lib/app/defuseXLinks.ts` and `resources/js/composables/app/useXLinkDefuser.ts`, so the editor counts characters and previews the defused text.
    - It defaults to off for self-hosters and is on for their Cloud service.
  - **Fewer reads:** publication discovery runs once a day (`X_PUBLICATION_DISCOVERY_INTERVAL_HOURS=24`), backfill is capped at 50 (`X_PUBLICATION_BACKFILL_LIMIT`), and metrics are read at about 1 h, then 2, 3, 7, 14 and 28 days.
  - **Admin cost dashboard:** `X_USAGE_MONITORING_ENABLED` plus `X_BEARER_TOKEN` (`app/Services/Admin/Quota/XQuotaReader.php`, `BuildXCostEstimate.php`, and `resources/js/components/admin/quotas/X{CostPerDay,CreditBalance,UsageCap,ReadsPerDay}.vue`) shows the credit balance, usage cap and estimated cost per day.
  - **PR #577 is not about X.** It is "Allow 20 posting times per day, a weekly goal up to 140" (queue slots per channel on web, API and MCP, up from 4 per day and 28 per week). It has no X-specific posting limit.
- **Multiple accounts (docs tip):** X cannot be forced to show a fresh login, so to connect a second account the user signs out of X first or uses "Switch account" on the confirm page.

## 2. Instagram: the two variants

### Why both exist
Both live on one Instagram card, `resources/js/components/app/channels/InstagramConnectStep.vue`.
- **`instagram` (Instagram Login):** the simplest option, with no Facebook Page needed.
- **`instagram-facebook` (Facebook Login):** needed for **music on reels**, because Meta's Instagram Audio API only works with Page tokens.
  - The UI lists features per card: standalone has `[automatic, metrics]`; the Facebook card has `[automatic, metrics, music]`.
  - Both lead to the same identity, the IG professional account id, so one IG account connects only one way.
  - A standalone channel can be "Link to a Facebook Page" without becoming a new channel. The composer's music picker offers "Save & link", which saves a draft and then starts the FB connect flow.

### `instagram` (Instagram API with Instagram Login)
- **Code:** `app/Http/Controllers/Auth/InstagramController.php` and the custom provider `app/Socialite/InstagramProvider.php`.
- **Scopes:** `instagram_business_basic, instagram_business_content_publish, instagram_business_manage_insights, instagram_business_manage_comments`.
  - `manage_comments` is used for the first comment. The public docs leave it out.
- **Auth URL:** `www.instagram.com/oauth/authorize?enable_fb_login=0&force_reauth=true`.
  - `enable_fb_login=0` matters: tokens issued through the FB-delegated path cannot be exchanged at `graph.instagram.com`.
- **Token exchange:**
  - The code is exchanged at `api.instagram.com/oauth/access_token`, sent as multipart. Meta's docs show it with `curl -F`.
  - It is then swapped for a long-lived token with `graph.instagram.com/access_token?grant_type=ig_exchange_token`. `client_id` is needed in practice even though Meta's docs don't list it.
  - The default TTL is 60 days (5,184,000 s).
  - Refresh: `graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token`. The new token is stored in both columns.
- **Meta stored:** `account_type` and `ig_user_id`, used to match the same account later connected via Facebook.
- **Account types:** Business or Creator. The UI hints that Instagram itself prompts personal accounts to convert to professional.

### `instagram-facebook` (Instagram Graph API with Facebook Login)
- **Code:**
  - `app/Http/Controllers/Auth/InstagramFacebookController.php`, which extends `MetaController.php` and uses the Facebook Socialite driver with the graph version from config.
  - Page walk: `app/Services/Social/Meta/ManagedPages.php`.
- **Scopes:** `public_profile, pages_show_list, pages_read_engagement, business_management, instagram_basic, instagram_content_publish, instagram_manage_insights, instagram_manage_comments`.
- **Login options:**
  - `reRequest()` re-asks for permissions the user declined.
  - When switching account it sends `auth_type=rerequest,reauthenticate`.
  - `GrantedPermissions` reads the scopes actually granted.
- **Page discovery:**
  - Reads `/me/accounts` plus Business Portfolio `owned_pages` and `client_pages`, because Business Portfolio admins (New Pages Experience) get nothing from `/me/accounts`.
  - The walk has a time budget (`META_PAGE_WALK_SECONDS=20`) and reports when it is incomplete.
  - It keeps only Pages that return an `access_token` (the user has a role on the Page) and have `instagram_business_account`.
  - It then looks up IG username and avatar in concurrent pools of 20.
- **Selection:** "Select accounts" page with checkboxes, then Finish.
- **Token stored:** the Page access token, with `token_expires_at` null and no refresh token.
  - There is no explicit `fb_exchange_token` step in their code.
  - Verification goes through `graph.facebook.com/me`, because `graph.instagram.com` reports a Page token as expired.
  - meta stores `page_id` and `page_name`.
- **Requirements panel** (`resources/js/components/app/channels/InstagramFacebookRequirementsList.vue`, strings in `lang/en/accounts.php` → `instagram_facebook_requirements`):
  - Business or Creator account.
  - Linked to a FB **Page**, not a profile.
  - Logged in as a Page admin with full control.
  - Select **all** Pages and IG accounts in the Meta dialog.

### Content and options
Code: `app/Services/Social/InstagramPublisher.php`, `resources/js/components/app/posts/editor/InstagramSettings.vue`, and validation in `app/Support/PostPlatformMetaRules.php`.
- **Content types:**
  - `instagram_feed`: a single image, a carousel of up to 10 items, or a single video, which publishes as REELS.
  - `instagram_reel` and `instagram_story` (stories send no caption).
  - `instagram_comment` is the first-comment type.
- **First comment:**
  - Implemented as "thread replies" with max 1 (`config replies.max=1`). Stories are excluded ("Stories don't support a first comment").
  - Posted after publish via `publishFirstComment`, with an unconfirmed-comment checkpoint so a retry does not post the comment twice.
- **Collaborators:** `meta.collaborators`, up to 3 usernames sent as a JSON array. Allowed on feed, carousel and reel, not stories, and not together with trial reels.
  - The UI warns: "Instagram can't confirm a username for us".
- **User tags:** `media[].meta.user_tags`, up to 20 per image, sent as JSON `user_tags` on single images, carousel children and stories.
- **Location:** not supported. No `location_id` anywhere.
- **Music:** `meta.audio` (`audio_id`, `audio_volume`, `video_volume`), reels only, `instagram-facebook` only.
  - Search and trending come from the Instagram Audio API (`app/Actions/SocialAccount/SearchInstagramAudio.php`), cached for 10 minutes and limited to 30 searches per minute per workspace.
  - Publishing refuses with "Music needs an Instagram account connected through Facebook" if the account was switched back.
- **Other options:**
  - Reels: `share_to_feed` (default true), trial reels (`trial_params` MANUAL or SS_PERFORMANCE, behind an "are trial reels available in your app?" confirm), and a reel cover (`cover_url` or `thumb_offset`).
  - Most types: `is_ai_generated` and alt text.
  - Limits: 5 hashtags at most, and feed images must be 3:4 to 1.91:1.

## 3. TikTok

- **OAuth:**
  - Code: `app/Http/Controllers/Auth/TikTokController.php` and `app/Socialite/TikTokProvider.php`, which extends `socialiteproviders/tiktok`. It reads the granted scopes before choosing which user fields to request.
  - Scopes: `user.info.basic, user.info.profile, user.info.stats, video.publish, video.upload, video.list`. Required: `user.info.basic`; publish gate: `video.publish`.
  - `TIKTOK_SCOPES` can trim this list when the app lacks Display API, which TikTok no longer offers to new apps. Analytics then degrade.
  - Refresh: `refreshTikTokToken` (rotating refresh token; `invalid_grant` is treated as dead).
- **creator_info:** `app/Services/Social/TikTokCreatorInfo.php`
  - Returns `privacy_level_options`, `comment/duet/stitch_disabled` and `max_video_post_duration_sec`, cached for 5 minutes. Failures are not cached.
  - Ban and limit errors arrive as HTTP 200 with `error.code`. `spam_risk_user_banned_from_posting` means the creator can't post. `spam_risk_too_many_posts` and `reached_active_user_cap` mean a limit was hit, so scheduled posts retry later.
  - Served to the composer by `app/Http/Controllers/App/ComposerAccountDataController.php` (`GET posts/composer/accounts/{account}`), and to the API and MCP by `TikTokCreatorInfoController` and `GetTikTokCreatorInfoTool`.
- **Audit-mandated UX:** `resources/js/components/app/posts/editor/TikTokSettings.vue`, strings in `lang/en/posts.php` → `form.tiktok`.
  - **Privacy:**
    - The dropdown has a placeholder ("Select who can view this post") and **no default**; the comments cite "UX Guideline Point 2b".
    - Options come from creator_info, with a fallback to the static list in `publishConfig`.
    - `SELF_ONLY` stays visible but disabled when Branded content is on (Point 3b: show it, don't hide it).
    - If branded content is turned on while privacy is SELF_ONLY, privacy is cleared and a toast explains why.
  - **Interaction toggles:**
    - Allow comments (video and photo) and Allow Duet / Allow Stitch (video only) all default to **off**.
    - If creator_info disables one, it is forced off and labelled "Turned off in your TikTok account settings".
  - **Max duration:** a warning when the video is longer than `max_video_post_duration_sec`.
  - **Disclosure:**
    - Turning on "Disclose video content" reveals "Your brand" (`brand_organic_toggle`) and "Branded content" (`brand_content_toggle`).
    - If neither is picked, the post is blocked ("You need to indicate if your content promotes yourself, a third party, or both").
    - The label shown is "Promotional content" for organic and "Paid partnership" for branded. Turning disclosure off clears both.
  - **Consent text:** "By posting, you agree to TikTok's [Branded Content Policy] (only when branded) and [Music Usage Confirmation]". The links come from `publishConfig`.
  - **Other:** a processing hint after publishing; Auto add music (photo only); `is_aigc` (video only).
- **Backend validation:** `app/Support/PostPlatformMetaRules.php`
  - The meta rules check `privacy_level` against the PrivacyLevel enum and the toggles as booleans.
  - `tiktokPrivacyViolation` requires a privacy level to schedule or publish, and refuses SELF_ONLY together with branded content.
  - `TikTokPublisher::resolveRequiredPrivacyLevel` repeats that check as a safety net on the queue path.
- **Publishing:** `app/Services/Social/TikTokPublisher.php`
  - **Video:** `POST /v2/post/publish/video/init/` with `source=PULL_FROM_URL`. This is the Direct Post endpoint.
  - **Photo:** `POST /v2/post/publish/content/init/` with `media_type=PHOTO`, `post_mode=DIRECT_POST`, `PULL_FROM_URL`, `photo_cover_index` 0 and 1 to 35 images.
    - Images wider than 1080 px are re-rendered to a compliant JPEG on the public disk, because TikTok pulls the bytes itself.
    - These copies are deleted only after the post reaches a final status.
  - **No inbox/draft mode:** `video.upload` is requested, but `MEDIA_UPLOAD` and the inbox endpoint are never used.
  - **PULL_FROM_URL domain verification:** not mentioned in code or docs. Media must be served from `APP_URL`, R2 or `AWS_URL`. A self-hoster still has to verify that URL prefix or domain in the TikTok developer portal; this is our inference and is undocumented.
- **Status handling** (`.ai/rules/tiktok.md`):
  - Status checks run at 5 s, 30 s, 1 min, then every minute for up to an hour.
  - A refused status fetch is not treated as a failure for 5 minutes, then fails as "unconfirmed". The post is never re-`init`ed, which avoids duplicates.
  - The video id comes only from status/fetch (`publicaly_available_post_id`), only for public posts, and is resolved later by a job every 15 minutes for up to 30 days. They never guess it from `video/list`.

## 4. Self-hosting setup docs (docs.trypost.it, found via llms.txt)

The pages are short accordion checklists, not detailed guides with app-review tips:
- **X:** https://docs.trypost.it/platforms/x-twitter.md
  - Steps: Developer Portal, create project/app, enable OAuth 2.0, set the scopes in User authentication settings, set the redirect `{APP_URL}/accounts/x/callback`, then fill in the env.
  - Notes: `offline.access` is required for background refresh; replies and poll reads are billed per post. The link-defusing note links to `self-hosting/configuration.md#link-defusing-on-x`.
- **Instagram:** https://docs.trypost.it/platforms/instagram.md
  - Two accordions:
    - Add the **Instagram** product (Instagram API with Instagram Login) with redirect `/accounts/instagram/callback`.
    - In the same Meta app, add **Facebook Login for Business** with redirect `/accounts/instagram-facebook/callback` (fixed, no env) and reuse `FACEBOOK_CLIENT_ID` and `FACEBOOK_CLIENT_SECRET`.
  - It lists permissions but gives **no App Review or Advanced Access guidance**.
- **Facebook:** https://docs.trypost.it/platforms/facebook.md
  - Facebook Login product, redirect `/accounts/facebook/callback`, and the page permissions.
  - `.env.example` notes that the Reel cover needs `pages_read_user_content` and `pages_manage_engagement`, which need Meta approval. Until then, leave them out of `FACEBOOK_SCOPES`.
- **TikTok:** https://docs.trypost.it/platforms/tiktok.md
  - Enable **Content Posting API** and **Login Kit**, add the scopes, set the redirect `/accounts/tiktok/callback`, and trim `TIKTOK_SCOPES` if Display API is missing.
  - It says **nothing about the TikTok audit, Direct Post approval, unaudited apps being limited to private posts, or URL-prefix verification for PULL_FROM_URL.**
- **General:** https://docs.trypost.it/self-hosting/configuration.md lists the env block per network. Media must be on a public URL (the `R2_URL` or `AWS_URL` the networks download from).

## Takeaways for our build
1. Keep scopes in config, with a map from each feature to the scopes it needs. Refuse a connection that lacks the publish scope, and switch features off cleanly when optional scopes are missing.
2. Store identities as pending, then confirm or select. Refuse a reconnect that returns a different identity. Add a "switch account" path, since X and Meta keep the user logged in.
3. Use rotating-refresh safety: a lock around each refresh, long timeouts, and a check that the old token still works before disconnecting.
4. X: use OAuth 2 PKCE with `offline.access`. Read `subscription_type` to choose a 280 or 25k limit. Consider defusing links, cutting down reads, and an operator cost dashboard.
5. Instagram: offer Instagram Login by default and a Facebook Page option for music. Use `enable_fb_login=0`, exchange for a long-lived token, and add the portfolio walk for pages.
6. TikTok: no default privacy, interactions default off, disclosure required with its labels, consent links shown, creator_info cached for 5 minutes, and status polling that never re-inits.
