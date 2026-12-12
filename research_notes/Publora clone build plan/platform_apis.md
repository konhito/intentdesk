# Platform Publishing APIs for a Multi-Platform Scheduler (Publora-style), as of Dec 2026

Method note: about 15 tool calls covered official docs where reachable (docs.x.com, learn.microsoft.com/linkedin, developers.google.com, developers.facebook.com search snippets) plus vendor blogs (socialync, adaptlypost, postiz, ayrshare, bundle.social, activepieces) and developer forums. TikTok's own developer site returned a TLS error to the fetcher, so TikTok details rely on official-doc search snippets plus a 2026 vendor guide. Items marked **[unverified, prior knowledge]** come from the researcher's background knowledge and were NOT re-checked this session. The report writer should treat them as lower confidence and check the listed doc URL.

## Q1. Per-platform posting profile (API, OAuth/scopes, review, content types, upload, limits, cost, gotchas)

### Takeaway
All 12 platforms can be posted to by a third-party app, but how hard it is varies a lot:
- **Open, free, no review:** Bluesky, Mastodon and Telegram.
- **Paid per request but self-serve:** X.
- **Gated review, from weeks to effectively closed:** Meta (FB/IG/Threads), LinkedIn company pages, TikTok public posting, YouTube public uploads, Pinterest Standard, Google Business Profile and Reddit.

### Cited Findings

**X / Twitter (X API v2)**
- **Pricing model:** the X API is now "pay-per-usage pricing. No subscriptions". You buy credits upfront, and requests fail when credits run out — [X docs: Pricing](https://docs.x.com/x-api/getting-started/pricing)
- **Write prices per request:**
  - Post: Create $0.015
  - Post: Create (with URL) $0.200
  - Post: Create (summoned) $0.010
  - Interaction: Delete $0.010
  - Media Metadata $0.005
  - No separate media-upload price is listed.
  - Source: [X docs: Pricing](https://docs.x.com/x-api/getting-started/pricing)
- **Conflicting price:** other docs.x.com tables (Activity API event pricing) show post.create at $0.005/event. That figure probably covers webhook events, not post creation, but this could not be confirmed — [X docs: event pricing](https://docs.x.com/x-api/activity/event-pricing.md) vs [X docs: Pricing](https://docs.x.com/x-api/getting-started/pricing)
- **Read cap and spend controls:** pay-per-usage is capped at 3M Post reads per monthly billing cycle; more needs Enterprise. Developers can set a max spend per billing cycle, and requests are blocked once it is reached — [X docs: Pricing](https://docs.x.com/x-api/getting-started/pricing)
- **Promotional credits:** $20 in credits after the first saved card plus first purchase; X matches the first auto-recharge up to $50; up to 20% back in xAI API credits — [X docs: Pricing](https://docs.x.com/x-api/getting-started/pricing)
- **Timeline of the 2026 changes (secondary sources):** one reports the per-post rates came from an April 2026 pricing update effective April 20, 2026. Another says legacy Basic subscribers moved to pay-per-use after June 1, 2026 — [socialync](https://www.socialync.io/blog/x-api-pricing-and-posting-2026.md); [opentweet](https://opentweet.io/x-api-pricing); [blotato](https://www.blotato.com/blog/twitter-api-pricing). Not confirmed on an official X page.
- **Media upload:**
  - Dedicated v2 chunked endpoints: `/2/media/upload/initialize`, `/append`, `/finalize`. The older `command=INIT/APPEND/FINALIZE` style is the "previous protocol". Chunked upload is recommended for all video; simple upload is for images and small files only — [X docs: chunked media upload](https://docs.x.com/x-api/media/quickstart/media-upload-chunked)
  - [X docs: best practices](https://docs.x.com/x-api/media/quickstart/best-practices)
- **OAuth 2.0 (PKCE) tokens (secondary source):** access tokens last about 2 hours. The `offline.access` scope is needed to get a refresh token, and refresh tokens rotate on each use, so the new one must be stored — [DEV Community guide](https://dev.to/alex97po/x-twitter-media-upload-the-chunked-init-append-finalize-flow-33bb)
- **[unverified, prior knowledge]** Typical scopes are `tweet.read tweet.write users.read media.write offline.access`. Threads of posts are built by chaining `reply.in_reply_to_tweet_id`. No app review is needed beyond the developer agreement.

**LinkedIn (Share on LinkedIn / Posts API / Community Management API)**
- **What the Community Management API (CMA) covers:**
  - Page management: org posts, comments, reactions.
  - Page and member analytics.
  - "Profile Management": posts, comments and reactions on behalf of individual profiles.
  - Employee advocacy.
  - Source: [LinkedIn CMA overview](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview)
- **Tiers:** CMA is a "Vetted Product" with a Development Tier (limited call volume) and a Standard Tier. Standard needs a screencast demonstrating each use case — [CMA overview](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview)
- **Development Tier rate limits:** raised from 100 to 500 requests per app, and from 10 to 100 per member — [CMA overview FAQ](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview)
- **New app required:** CMA Development access can only be requested on a new developer app that has no other API products — [CMA overview FAQ #4](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview)
- **`r_member_social` is closed:** "We're not accepting access requests", so reading a member's own posts is unavailable — [CMA overview FAQ #6](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview)
- **Eligibility:**
  - "Only available to registered legal organizations for commercial use cases only."
  - You must provide a verified business email (personal emails fail), legal name, registered address, website and privacy policy.
  - A super admin of the org's LinkedIn Page must verify the app.
  - The app name and logo cannot contain LinkedIn or Microsoft marks.
  - Source: [LinkedIn CMA App Review](https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review)
- **Standard Tier review requirements:**
  - The app must be fully integrated.
  - Provide test credentials.
  - Provide a high-resolution, downloadable, narrated screencast showing the full OAuth flow, posting to a Page, how a member's comment is displayed, and which commenter profile fields are shown.
  - Also required: a valid privacy policy and compliance with data-storage requirements.
  - If rejected, you must create a NEW app and restart at Development tier; you cannot re-apply on the same app.
  - Source: [LinkedIn CMA App Review](https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review)
- **Versioning:** Marketing API versions are monthly. Version 202601 sunsets January 15, 2027, so plan for regular version migrations (`LinkedIn-Version` header) — [CMA overview](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview)
- **[unverified, prior knowledge]** Personal-profile posting via the self-serve "Share on LinkedIn" product needs `w_member_social` plus OpenID (`openid profile email`), with no review. Org posting needs `w_organization_social` (CMA). Access tokens last 60 days; programmatic refresh tokens (365 days) are only issued to approved partners, so self-serve apps must re-authorize every 60 days. Media goes through the Images/Videos/Documents APIs: an initializeUpload call, then a PUT to the returned upload URL; large videos are multipart. Content types are text, image, multi-image, video, document (PDF carousel), article/link and poll. Check [Posts API docs](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api).

**Meta: Facebook Pages + Instagram (Graph API via Facebook Login, or Instagram API with Instagram Login)**
- **Advanced Access:** requires App Review and Business Verification whenever the app is used by people without a role on the app or its business. Permissions include `instagram_business_content_publish` and `pages_manage_posts` — [Meta Access Verification](https://developers.facebook.com/docs/development/release/access-verification/); [Instagram App Review](https://developers.facebook.com/docs/instagram-platform/app-review)
- **Access Verification is separate:** it is independent of App Review, and each permission still needs Advanced Access before non-role users can grant it — [Meta Access Verification](https://developers.facebook.com/documentation/development/release/access-verification)
- **Business Verification delays (user reports):**
  - Verification "in review since Oct 1, 2026 – 22 business days", blocking Advanced Access for an Instagram publishing app — [Meta community forum](https://communityforums.atmeta.com/questions-and-discussions-26/business-verification-in-review-since-oct-1-2026-22-business-days-blocking-advanced-access-for-an-instagram-publishing-app-181550)
  - Another post reports 10+ days blocking App Review submission — [Meta community forum](https://communityforums.atmeta.com/questions-and-discussions-26/business-verification-in-review-10-days-blocking-app-review-submission-177498)
- **IG publishing limit (conflicting):** Meta's current Content Publishing guide says 100 API-published posts per 24-hour moving window, with a carousel counting as one. The `content_publishing_limit` reference still says 50. Trust the live `content_publishing_limit` endpoint value — [IG Content Publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing/); [IG content_publishing_limit](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/content_publishing_limit)
- **IG publishing flow:** single image, video, story and reel are all a two-step container flow (create container, then `media_publish`). The limit is enforced at `POST /<IG_ID>/media_publish` — [IG Content Publishing](https://developers.facebook.com/documentation/instagram-platform/content-publishing)
- **[unverified, prior knowledge]**
  - IG media must be at a public URL that Meta pulls (`image_url`/`video_url`); resumable upload via rupload.facebook.com is also supported for video.
  - IG carousels hold up to 10 items (Meta has been raising this to 20 in some surfaces; verify).
  - IG accounts must be Business or Creator. Instagram Login does not require a linked Facebook Page.
  - IG-Login long-lived tokens last 60 days and are refreshable. Facebook Page tokens derived from a long-lived user token do not expire.
  - FB Pages: text, link, photos, multi-photo (via unpublished photos), video, reels and stories endpoints.
  - Meta App Review needs a screencast per permission, a privacy policy URL and a data-deletion callback. Graph API versions deprecate on a roughly 2-year cycle.

**Threads API**
- **Publishing limit:** 250 API-published posts per 24-hour moving window per profile, with a carousel counting as one. Check usage via the `threads_publishing_limit` endpoint — [Threads Posts docs](https://developers.facebook.com/docs/threads/posts/); [Threads overview](https://developers.facebook.com/docs/threads/overview)
- **Tokens:** long-lived tokens are valid for 60 days and refreshed via `GET /refresh_access_token` before expiry — [Threads overview](https://developers.facebook.com/docs/threads/overview)
- **Grant expiry:** grants from public-profile users last 90 days, and refreshing extends the grant another 90 days — [Threads get started](https://developers.facebook.com/documentation/threads/get-started)
- **No grace period:** a token not refreshed within 60 days is lost and the user must reconnect — [bundle.social](https://bundle.social/blog/threads-posting-api)
- **App Review:** each of `threads_basic` and `threads_content_publish` must pass App Review before the app is published; until then only invited testers can use it (vendor source) — [Ayrshare Threads integration](https://www.ayrshare.com/threads-api-integration-authorization-posting-analytics-with-ayrshare/)
- **[unverified, prior knowledge]** Content types: text (500 chars), image, video and carousel (2–20 items). Same container plus `threads_publish` pattern, with media pulled from a public URL. Reply chains are possible via `reply_to_id` (needs `threads_manage_replies`).

**TikTok Content Posting API**
- **Unaudited restrictions:**
  - "All content posted by unaudited clients will be restricted to private viewing mode."
  - At most 5 users can post per 24 hours, and their accounts must be private when posting.
  - Public attempts fail with `unaudited_client_can_only_post_to_private_accounts`.
  - Sources: [TikTok Direct Post reference](https://developers.tiktok.com/doc/content-posting-api-reference-direct-post); [TikTok Content Sharing Guidelines](https://developers.tiktok.com/doc/content-sharing-guidelines); [adaptlypost](https://adaptlypost.com/blog/why-does-my-app-need-approval-post-tiktok)
- **Scopes:** `video.publish` (Direct Post to profile) and `video.upload` (send a draft to the creator's inbox) — [socialync TikTok guide 2026](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md)
- **Daily cap:** about 15 posts/day per creator account, varying by creator and shared across ALL API clients (error `spam_risk_too_many_posts`). There is also an app-level 24h active-creator cap (`reached_active_user_cap`) based on audit estimates — [socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md); [TikTok Content Sharing Guidelines](https://developers.tiktok.com/doc/content-sharing-guidelines)
- **Mandatory UX for audit:**
  - Call `creator_info/query` when rendering the post screen and show the creator nickname.
  - Enforce `max_video_post_duration_sec`.
  - Offer a privacy dropdown with NO default, built from `privacy_level_options`.
  - Comment/Duet/Stitch toggles start unchecked, with options the creator disabled greyed out.
  - Show the Music Usage Confirmation consent line before the publish button.
  - No watermarks or promotional text.
  - Source: [socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md)
- **Audit rejections:** TikTok rejects apps that copy content from other platforms and internal "upload to our own accounts" tools — [socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md)
- **Video flow:**
  - Endpoints: `/v2/post/publish/creator_info/query/`, then `/v2/post/publish/video/init/` with `FILE_UPLOAD` or `PULL_FROM_URL`, then poll `/v2/post/publish/status/fetch/`.
  - Chunks are 5–64 MB (final chunk up to 128 MB), 1–1000 chunks, uploaded in order.
  - `PULL_FROM_URL` requires a verified domain or URL prefix, otherwise `url_ownership_unverified`.
  - Captions up to 2,200 UTF-16 runes.
  - Source: [socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md)
- **Photo posts:** `/v2/post/publish/content/init/`, up to 35 images, all public URLs on a verified domain — [socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md); [TikTok photo post reference](https://developers.tiktok.com/doc/content-posting-api-reference-photo-post)
- **Rate limit:** 6 requests/min per user token on Direct Post init endpoints — [socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md)
- **Private posts stay private:** posts made while unaudited do not become public after the audit (third-party claim) — [adaptlypost](https://adaptlypost.com/blog/why-does-my-app-need-approval-post-tiktok)
- **No fee:** no API fee is listed — [socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md)

**YouTube Data API v3**
- **Default quota:** 10,000 units per day per project — [YouTube Quota & Compliance Audits](https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits)
- **`videos.insert` cost (conflicting):**
  - The determine-quota-cost page lists 1,600 units — [YouTube quota cost](https://developers.google.com/youtube/v3/determine_quota_cost)
  - Other doc versions show 100 units, or 1 unit in a separate "Video Uploads" bucket with a default of 100 calls/day — [videos.insert reference](https://developers.google.com/youtube/v3/docs/videos/insert)
  - This looks like a 2025–2026 quota restructuring but is unconfirmed; check the live Cloud Console quota page.
- **Private-only for unverified projects:** uploads from unverified API projects created after 28 July 2020 are restricted to private viewing until the project passes a compliance audit — [videos.insert reference](https://developers.google.com/youtube/v3/docs/videos/insert)
- **Audit path:** more quota requires a compliance audit against the YouTube API Services ToS, via the "Audit and Quota Extension Form". Projects audited in the last 12 months can use the "Audited Developer Requests Form" — [YouTube Quota & Compliance Audits](https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits); [YT API form](https://support.google.com/youtube/contact/yt_api_form)
- **[unverified, prior knowledge]**
  - Scope `https://www.googleapis.com/auth/youtube.upload` is a "sensitive" scope, so Google OAuth app verification is also needed (privacy policy, homepage, demo video). Google access tokens last 1 hour; refresh tokens are long-lived, but expire after 7 days while the OAuth consent screen is in "Testing" mode.
  - Uploads use a resumable protocol. Shorts are just vertical videos 3 minutes or shorter, with no special endpoint.
  - Community posts are not available via the API.

**Pinterest API v5**
- **Tiers:** Trial access is for exploring; Standard is recommended for production and has higher rate limits — [Pinterest access tiers](https://developers.pinterest.com/docs/key-concepts/access-tiers/)
- **Trial cannot create Pins in production:** `POST /v5/pins` returns 403 "Apps with Trial access may not create Pins in production." — [Pinterest community FAQ](https://community.pinterest.biz/t/frequently-asked-questions-pinterest-api/2083)
- **Upgrade review:** the upgrade request needs a screen recording of the OAuth flow plus a core action such as creating a Pin (third-party). 2026 community threads report upgrades pending 2–5+ weeks, repeat rejections, and apps stuck in "Trial access pending" (401 code 3) — [Pinterest community: upgrade pending 2+ weeks](https://community.pinterest.biz/t/standard-access-upgrade-still-pending-after-2-weeks/50925.md); [community: app approvals](https://community.pinterest.biz/t/update-developer-app-approvals/45527?page=6); [n8n community](https://community.n8n.io/t/pinterest-api-trial-standard-any-success-stories-tips-for-standard-access-approval/257516)
- **Rate limits (third-party, unverified):** Trial about 1,000 requests/day; Standard about 100 req/s per user per app — [lilachbullock](https://www.lilachbullock.com/pinterest-api/)
- **[unverified, prior knowledge]**
  - Scopes: `pins:write`, `boards:read`, `boards:write`, `user_accounts:read`.
  - Pins can be image (URL or base64), multi-image/carousel (2–5) or video. Video uses a registered media upload (`POST /v5/media`, then an S3 upload, then a status poll).
  - Access token 30 days; refresh token 365 days (continuous refresh tokens introduced 2025).

**Bluesky (AT Protocol)**
- **[unverified, prior knowledge]**
  - No app review and no cost.
  - Auth: an App Password with `com.atproto.server.createSession` (access JWT about 2h, refresh JWT about 90 days), or the newer AT Protocol OAuth (DPoP, PAR, client metadata document), which became the recommended path in 2024–2025.
  - Posting: `com.atproto.repo.createRecord` with `app.bsky.feed.post`.
  - Facets are needed for links and mentions, and link cards must be built by the client.
  - Images: up to 4 per post via `uploadBlob` (about 1 MB each, historically).
  - Video: via video.bsky.app service auth, with daily upload limits.
  - Threads are built with reply refs; 300-character (grapheme) limit.
  - Rate limits apply per account (points system, e.g. 5,000 points/hour; createRecord = 3 points).
  - Docs: https://docs.bsky.app

**Mastodon**
- **[unverified, prior knowledge]**
  - Per-instance OAuth 2.0: register the app dynamically on each instance via `POST /api/v1/apps`. Scopes are `write:statuses write:media` (or `write`). Tokens do not expire by default, and there is no review.
  - Media: `POST /api/v2/media` (async processing for video, poll `GET /api/v1/media/:id`), up to 4 attachments.
  - Statuses: `POST /api/v1/statuses` with a `scheduled_at` option. The default limit is 500 chars, but instances vary.
  - Rate limits are per instance (default 300 requests per 5 min; media 30 per 30 min).
  - Docs: https://docs.joinmastodon.org

**Telegram Bot API**
- **[unverified, prior knowledge]**
  - Free, with no review. Create a bot via @BotFather (bot token); users add the bot as an admin of their channel or group. No OAuth.
  - Methods: `sendMessage`, `sendPhoto`, `sendVideo`, `sendMediaGroup` (2–10 album items), `sendPoll`, `sendDocument`. Media can be multipart upload, URL or file_id.
  - Cloud Bot API upload limit is 50 MB (20 MB for URL-fetched photos/files); a self-hosted Bot API server allows up to 2 GB.
  - Rate limits: about 30 msgs/sec globally and about 20 msgs/min per group/channel.
  - Docs: https://core.telegram.org/bots/api

**Reddit API**
- **Approval required (Responsible Builder Policy, Nov 2025):** developers must "request access and get explicit approval before accessing any Reddit data through our API". Self-service access closed, and commercial use needs explicit written approval — [Responsible Builder Policy (mirror of support.reddithelp.com/hc/articles/42728983564564)](https://kapook.pages.dev/bl-https://support.reddithelp.com/hc/articles/42728983564564); [r/redditdev announcement thread](https://r.datuan.dev/r/redditdev/comments/1oug31u/introducing_the_responsible_builder_policy_new/npx2fbl/?context=3)
- **Rejections:** applicants report rejections as "not in compliance with Reddit's Responsible Builder Policy and/or lacks necessary details" — [r/redditdev thread](https://r.datuan.dev/r/redditdev/comments/1oug31u/introducing_the_responsible_builder_policy_new/nobt04v)
- **Possible further deadlines:** CPO Magazine lists 2026–2027 cutoffs, including Oct 31, 2026 as the end of new public API access requests. Not confirmed by an official Reddit source — [CPO Magazine](https://www.cpomagazine.com/digital/reddits-2026-api-changes-what-enterprise-data-and-privacy-teams-need-to-know/)
- **[unverified, prior knowledge]**
  - OAuth2 scopes are `submit identity read`, with `duration=permanent` for refresh tokens (access token 1h).
  - Free tier is 100 QPM per OAuth client; commercial use has been priced at $0.24 per 1K calls since 2023.
  - Posting uses `/api/submit` (self/link/image/video/gallery). Native media upload goes through the undocumented `/api/media/asset.json` lease to S3.
  - Each subreddit has its own rules, flair requirements and spam filters.

**Google Business Profile (GBP) APIs**
- **Access request:** submit the GBP API contact form, choose "Application for Basic API Access"; requests are reviewed within 14 days. Approval is per Google Cloud project and grants a default quota across 8 APIs. A quota of 0 means access has not been granted — [GBP FAQ](https://developers.google.com/my-business/content/faq); [GBP prerequisites](https://developers.google.com/my-business/content/prereqs); [GBP usage limits](https://developers.google.com/my-business/content/limits)
- **Quota increases:** requests can be denied if average usage is under 70% of current limits — [GBP FAQ](https://developers.google.com/my-business/content/faq)
- **Posts still on v4:** localPosts remain on the legacy v4 Google My Business API, while accounts and locations moved to v1 APIs — [upload-post GBP guide](https://www.upload-post.com/google-business-profile-api/)
- **Separate allowlists:** an Aug 2026 forum report says Basic Access approval did not unlock the v4 reviews endpoint, which needed a separate allowlist — [Google dev forum](https://discuss.google.dev/t/business-profile-api-reviews-endpoint-mybusiness-googleapis-com-cant-be-enabled-basic-access-pending-10-business-days/389462)
- **Default rates (third-party):** about 300 QPM per API — [activepieces](https://www.activepieces.com/blog/google-my-business-api-access-limits-setup-2026.md)
- **[unverified, prior knowledge]**
  - Scope `https://www.googleapis.com/auth/business.manage` (sensitive, so OAuth verification is needed).
  - Post types: STANDARD ("What's new"), EVENT, OFFER, ALERT.
  - Media is a single photo/video by public `sourceUrl`.
  - About 10 edits/min per location for post creation.

### Inferences
- **One shared pipeline:** almost every gated platform (IG, Threads, TikTok photo, TikTok PULL_FROM_URL, GBP) pulls media from a public or verified URL. The product therefore needs a public media CDN on a verified domain (for TikTok) and per-platform transcoding and validation before scheduling.
- **Two-phase publishing:** IG, Threads and TikTok are asynchronous (create container or init, poll status, then publish). The scheduler must be a job queue with status polling and retries, not a fire-and-forget call.
- **Shared limits:** per-account caps are shared with other apps (TikTok about 15/day across all clients), so publish failures from caps are expected and must surface clearly to users.

### Gaps
- No access to TikTok's official site (TLS error); TikTok audit turnaround time and official token lifetimes (believed: access 24h, refresh 365 days) are unverified.
- The current YouTube `videos.insert` unit cost is unresolved (1,600 vs 100 vs separate 100 uploads/day bucket).
- LinkedIn's personal-profile (Share on LinkedIn, `w_member_social`) details and token TTLs were not re-verified this session.
- Meta App Review timelines for publishing permissions have no official SLA; only forum anecdotes exist.
- The official X page for the date of the pay-per-use switch and the fate of legacy Basic ($200/mo) and Pro ($5,000/mo) was not found.
- Bluesky, Mastodon and Telegram sections were not re-verified this session (budget); details are from prior knowledge.

## Q2. Which platforms need lengthy app review before production, and what are the requirements?

### Takeaway
The heaviest gates are:
- **Meta** (Business Verification, App Review and Advanced Access for FB, IG and Threads; often weeks).
- **LinkedIn CMA** for company pages (legal entity, two-tier vetting, narrated screencast, re-apply only on a new app).
- **TikTok** (audit, or all posts are private and limited to 5 users/day).
- **YouTube** (compliance audit, or uploads are private).
- **Pinterest** (Trial to Standard with a demo video; 2–5+ weeks reported).
- **GBP** (access form, about 14 days).
- **Reddit** (explicit approval since Nov 2025; commercial use effectively closed or negotiated).

X, Bluesky, Mastodon and Telegram need no review.

### Cited Findings
- **LinkedIn:**
  - Registered legal org, commercial use only, verified business email, privacy policy, website, and Page super-admin verification of the app — [LinkedIn CMA App Review](https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review)
  - Standard tier needs a narrated, downloadable screencast plus test credentials; on rejection you must start over with a new app — [same](https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review)
- **Meta:**
  - Advanced Access needs App Review plus Business Verification — [Meta Access Verification](https://developers.facebook.com/docs/development/release/access-verification/)
  - Business Verification reported stuck 10–22+ business days in Oct 2026 — [Meta forum](https://communityforums.atmeta.com/questions-and-discussions-26/business-verification-in-review-since-oct-1-2026-22-business-days-blocking-advanced-access-for-an-instagram-publishing-app-181550)
  - Apps migrating to Instagram Login may be auto-granted Advanced Access for the corresponding IG permission without App Review — [Meta Access Verification](https://developers.facebook.com/documentation/development/release/access-verification)
- **Threads:** App Review is needed for `threads_basic` and `threads_content_publish`; testers only until then — [Ayrshare](https://www.ayrshare.com/threads-api-integration-authorization-posting-analytics-with-ayrshare/)
- **TikTok:**
  - Unaudited means private only and 5 users/24h — [TikTok Content Sharing Guidelines](https://developers.tiktok.com/doc/content-sharing-guidelines)
  - The audit checks the mandated post-screen UX — [socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md)
- **YouTube:** unverified projects get private-only uploads; the audit goes through the Audit and Quota Extension Form — [YouTube audits](https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits)
- **Pinterest:** Standard is required to create Pins in production; reviews are slow and opaque — [Pinterest community](https://community.pinterest.biz/t/standard-access-upgrade-still-pending-after-2-weeks/50925.md)
- **GBP:** 14-day review via the contact form — [GBP FAQ](https://developers.google.com/my-business/content/faq)
- **Reddit:** explicit approval is required, plus written approval for commercial use — [Responsible Builder Policy mirror](https://kapook.pages.dev/bl-https://support.reddithelp.com/hc/articles/42728983564564)

### Inferences
- **Order of approvals:** form a legal entity, get a business domain email, publish a privacy policy, terms and data-deletion page, and verify the business with Meta before building integrations. These are the critical-path items.
- **Expected calendar time:** 1–3 months to have all gated platforms live publicly. Use the unaudited or private modes (TikTok private, YouTube private, Pinterest trial) to build demo videos for the reviews.
- **Reddit:** likely not viable for a commercial scheduler without a partnership; consider deferring it.

### Gaps
- No official published SLAs for Meta, TikTok, YouTube or Pinterest reviews; all timelines are anecdotal.

## Q3. Which have hard costs, and what does a posting app pay?

### Takeaway
X is the only platform with a mandatory per-request charge for posting: $0.015/post, but $0.20 if the post contains a URL. Reddit charges commercial API users, but access is now gated. Others are free to call; their costs are compliance and hosting.

### Cited Findings
- **X per-request prices:** create $0.015, with URL $0.200, delete-interaction $0.010, media metadata $0.005; prepaid credits; spend caps available — [X docs: Pricing](https://docs.x.com/x-api/getting-started/pricing)
- **No fee listed** for TikTok's Content Posting API — [socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md)
- **Reddit commercial use** requires explicit written approval (pricing is negotiated) — [Responsible Builder Policy mirror](https://kapook.pages.dev/bl-https://support.reddithelp.com/hc/articles/42728983564564)

### Inferences
- **Worked example:** 10,000 X posts/month cost about $150; if all contain links, about $2,000. The 13x link surcharge matters for a scheduler whose users post blog links.
- **Options:** pass X costs through (per-post credits or higher tiers), or suggest putting links in a reply. Replies are also posts, so that costs $0.015 + $0.20? Unclear whether a link in a reply is also charged $0.20; needs verification.
- **Media cost:** media upload appears to carry no separate listed charge.

### Gaps
- Whether the URL surcharge applies to replies or threads, and whether the media upload endpoint is billed, is not stated on the pricing page.
- Reddit's current commercial pricing is not confirmed (the $0.24/1K calls figure dates from 2023).

## Q4. Token lifetimes and refresh handling per platform

### Takeaway
Refresh handling differs per platform, so each needs its own logic:
- **X:** 2h access tokens with rotating refresh tokens.
- **Meta/IG/Threads:** 60-day long-lived tokens that must be proactively refreshed; Threads permission grants also expire after 90 days.
- **Google (YouTube, GBP):** 1h access tokens with long-lived refresh tokens.
- **LinkedIn:** 60-day tokens, with refresh only for approved partners.
- **Mastodon and Telegram:** non-expiring tokens.

### Cited Findings
- **X:** access token about 2h; `offline.access` scope; refresh tokens rotate on each use — [DEV Community](https://dev.to/alex97po/x-twitter-media-upload-the-chunked-init-append-finalize-flow-33bb)
- **Threads:**
  - Long-lived token 60 days, refreshed via `/refresh_access_token` — [Threads overview](https://developers.facebook.com/docs/threads/overview)
  - 90-day permission grants for public profiles, extended on refresh — [Threads get started](https://developers.facebook.com/documentation/threads/get-started)
  - No grace period after expiry — [bundle.social](https://bundle.social/blog/threads-posting-api)
- **Google:** refresh tokens expire after 7 days while the OAuth consent screen is in "Testing" mode **[unverified, prior knowledge]**.
- **[unverified, prior knowledge]**
  - IG Login long-lived token 60 days, refreshable after 24h.
  - FB Page tokens non-expiring when derived from a long-lived user token.
  - LinkedIn access 60 days, refresh 365 days for approved Marketing partners only.
  - TikTok access 24h, refresh 365 days.
  - Pinterest access 30 days, refresh 365 days (continuous).
  - Bluesky access JWT about 2h, refresh about 90 days (or OAuth DPoP tokens).
  - Mastodon tokens do not expire; Telegram bot tokens do not expire.
  - Reddit access 1h with a permanent refresh token.

### Inferences
- **Refresh worker:** build a central token-refresh job that refreshes Meta/Threads tokens about weekly, refreshes X/TikTok/Google tokens just before use, and saves rotated refresh tokens atomically. Losing a rotated X refresh token means the user must reconnect.
- **Reconnect notifications:** add an "account needs reconnection" alert flow, which is unavoidable for LinkedIn (60 days without partner refresh) and for Threads/IG lapses.

### Gaps
- Official TikTok, LinkedIn and Pinterest TTLs were not re-verified this session.

## Q5. Which are easiest to launch with first?

### Takeaway
**Tier 1 (days, no review):** Bluesky, Mastodon, Telegram, X (only needs a card and credits), and LinkedIn personal profiles via self-serve Share on LinkedIn.

**Tier 2 (weeks):** Facebook Pages, Instagram and Threads together through one Meta app and one Business Verification; Google Business Profile (about 14 days).

**Tier 3 (slow or uncertain):** LinkedIn company pages (CMA), TikTok audit, YouTube audit and Pinterest Standard.

**Reddit:** last or skip.

### Cited Findings
- **Bluesky, Mastodon, Telegram:** no review or approval gate was found in any source; see the per-platform notes in Q1 (prior knowledge).
- **X:** self-serve credit purchase — [X docs: Pricing](https://docs.x.com/x-api/getting-started/pricing)
- **LinkedIn company pages:** multi-stage vetting — [LinkedIn CMA App Review](https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review)
- **TikTok and YouTube:** content is private until audited — [TikTok guidelines](https://developers.tiktok.com/doc/content-sharing-guidelines); [YouTube videos.insert](https://developers.google.com/youtube/v3/docs/videos/insert)
- **Pinterest:** Trial cannot create production Pins, and reviews take weeks — [Pinterest community FAQ](https://community.pinterest.biz/t/frequently-asked-questions-pinterest-api/2083)
- **Reddit:** gated since Nov 2025 — [r/redditdev](https://r.datuan.dev/r/redditdev/comments/1oug31u/introducing_the_responsible_builder_policy_new/npx2fbl/?context=3)

### Inferences
- **Launch sequence:** ship an MVP on X, Bluesky, Mastodon, Telegram and LinkedIn personal accounts. Submit Meta Business Verification, the LinkedIn CMA Development tier, the GBP access form, the TikTok audit, the YouTube audit and the Pinterest upgrade on day one, in parallel, since they are calendar-bound rather than effort-bound.
- **Alternative:** many competitors use aggregator APIs (Ayrshare, upload-post, bundle.social, Blotato) as a stop-gap while approvals are pending. This is a build-vs-buy option to note for the plan.

### Gaps
- No primary source compares time-to-approval across platforms; the tiering is inferred from requirements and anecdotes.
