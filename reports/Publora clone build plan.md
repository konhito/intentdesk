# Build the posting API agents can trust

A Publora-style product is buildable by a small team in about five to six months, but the code is not the hard part. Platform approvals are the critical path, and the market has already priced away the obvious wedges. Publora is a social media scheduler that has turned into an "API/MCP-native" publishing layer: one API key and one POST request reach 10 networks, and Publora holds the platform app approvals so its customers don't have to ([Publora](https://publora.com/), [Publora API](https://publora.com/api)). At least eight competitors now sell the same promise. Ayrshare, Upload-Post, Zernio (formerly Late), bundle.social, Outstand, Postproxy, Buffer and the open-source Postiz all offer posting APIs or MCP servers, and per-account prices have fallen to about $1 at volume ([Zernio pricing](https://zernio.com/pricing), [Postproxy vs Outstand](https://postproxy.dev/compare/outstand/)). "Built for AI agents" and "cheapest per account" are therefore no longer wedges. **The recommended wedge is reliability as the product for agent-driven publishing.** That means retried and signed webhooks, proactive token-expiry alerts with re-auth links, dry-run validation per platform, idempotent writes, typed SDKs, and a one-click OAuth MCP connector. These target the two biggest complaint categories, silent failures and forced re-authentication, which Publora's own docs show it has not fully solved. The plan has five phases. On day one, form the legal entity and file every gated platform application. Ship an MVP on the review-free networks (X, Bluesky, Mastodon, Telegram and LinkedIn personal profiles) in about eight weeks. Add Meta, YouTube and TikTok as their reviews clear, then layer on distribution and agency features. Demand is real. The open-source Postiz grew from about $14K MRR in November 2025 to **$541,822 MRR from 15,859 subscriptions**, Stripe-verified on TrustMRR on 2026-12-12, after repositioning for AI agents ([TrustMRR](https://trustmrr.com/startup/postiz), [Solo Business Hub](https://www.solobusinesshub.com/success-stories/postiz/)). Its go-to-market tactics can be copied even though its AGPL code should be treated as a design reference only. A younger AGPL project, TryPost, raises a real fork-or-build choice. Forking it saves roughly two to three months of code but no platform-approval time, and it commits you to shipping an open-source product on a PHP stack. Whichever path you take, build your own brand, not one that resembles Publora's.

## Publora is an agent-first posting API with a scheduler on top

Publora first launched on Product Hunt in June 2025 as a "Google Docs-styled social media scheduler with API access." It relaunched in June 2026 as "a publishing API for agents to post on 10 social platforms," finishing #1 Product of the Day ([Product Hunt](https://www.producthunt.com/products/publora)). Its About page now calls the API and MCP server the core product and the dashboard "one more client" on top of them ([Publora About](https://publora.com/about)). The 10 publishable networks are Instagram, TikTok, YouTube, Facebook Pages, Threads, Bluesky, X, Mastodon, LinkedIn and Telegram. Pinterest can be connected but not published to ([OpenAPI spec](https://docs.publora.com/openapi.json)). Supported post types are text, image, video, carousel, story, reel and multi-part threads. Up to three first comments can be added, each with a delay of up to 24 hours ([create-post docs](https://docs.publora.com/raw/endpoints/create-post)).

The workflow is short. A user signs up free, connects accounts through OAuth in the dashboard (accounts cannot be connected through the API), creates a key, lists connection IDs, then calls `POST /create-post` with content, target connection IDs, an optional ISO scheduled time, per-platform settings and up to 10 public media URLs ([Publora API](https://publora.com/api)). Agencies get a richer Company API with workspace headers, required idempotency keys, a draft→approve→schedule flow, client "connection links," roles and an audit log. The hosted MCP server at `mcp.publora.com` exposes **72 tools (20 personal, 52 agency)** over Streamable HTTP with bearer or OAuth auth ([MCP tools reference](https://docs.publora.com/raw/mcp/tools-reference)). Distribution is LLM-first: llms.txt and raw-markdown docs, a Context7 mirror, an MIT Skills repo, Zapier, n8n, Make and IFTTT integrations, editor plugins, and a GitHub Action for "social posts as code" ([GitHub org](https://api.github.com/orgs/publora/repos), [changelog](https://docs.publora.com/raw/changelog)).

Pricing is per connected account on a graduated ladder. The free Starter plan allows 3 accounts, 15 posts a month and a 7-day horizon, includes the API and MCP, and excludes X. Pro costs **$5.99/account for accounts 1–5, $2.99 for 6–20 and $0.99 for 21+**, or $3.99/$1.99/$0.66 billed yearly. Agency starts at $59/month for 10 accounts ([Publora pricing](https://publora.com/pricing)). Traction is modest but real: "2,200+ active users" and a claimed G2 rating of 4.8 from 14 reviews ([Publora](https://publora.com/)). Revenue is undisclosed.

Publora's docs also reveal the gaps a challenger can exploit. Webhooks get **one delivery attempt with no retries** and auto-disable after five failures ([webhooks docs](https://docs.publora.com/raw/endpoints/webhooks)). The `token.expiring` event can be selected but is never dispatched. Per-minute rate limiting is "planned but not enforced," and platform-side rate-limit failures are not retried ([rate-limits guide](https://docs.publora.com/raw/guides/rate-limits)). There are no official SDKs. LinkedIn feed-read tools stay disabled because LinkedIn has closed `r_member_social` ([MCP tools reference](https://docs.publora.com/raw/mcp/tools-reference)). Its tech appears to be Next.js behind Cloudflare, and its 24-hex IDs suggest a MongoDB backend, but that is inferred and unconfirmed.

## "Has MCP" and "$1 per account" are already taken

The market has split into three pricing models. **Per-profile premium:** Ayrshare charges $149/month for one profile and $599 for 30 ([Ayrshare pricing](https://www.ayrshare.com/pricing)). **Graduated per-account ladders:** Zernio charges $6, then $3, then $1 per account, and its first two accounts are free ([Zernio pricing](https://zernio.com/pricing)); Publora sits in this group. **Per-post usage:** Outstand charges $19 for 3,000 posts, then $0.005–0.007 per post; bundle.social charges $100/month for 10,000 posts with unlimited accounts ([bundle.social pricing](https://bundle.social/pricing.md), [Postproxy vs Outstand](https://postproxy.dev/compare/outstand/)). Upload-Post defines a "profile" as a bundle of up to 22 networks and charges $24 for five such profiles ([Upload-Post comparison](https://www.upload-post.com/pricing-comparison)). Postproxy charges $17/month for five profiles, and it already offers one-click Claude and ChatGPT connectors, seven typed SDKs, and a queue with jitter and per-platform failure states ([Postproxy vs Outstand](https://postproxy.dev/compare/outstand/)).

Consumer schedulers anchor the SMB price at roughly $5–6 per channel. Buffer, at about $29M ARR from about 85,000 paying customers, now ships its own MCP server ([ARR.club](https://www.arr.club/buffer/buffer-arr-hit-29m-with-85000-paying-customers), [SocialPilot roundup](https://www.socialpilot.co/insights/best-social-media-mcp-servers)).

The most instructive competitor is **Postiz**, covered in its own section below because it is the incumbent in exactly the agent channel this plan targets. Market-size estimates range from $6.5B to $37B depending on definition ([Mordor](https://www.mordorintelligence.com/industry-reports/social-media-management-software-market), [Grand View](https://grandviewresearch.com/industry-analysis/social-media-management-market-report)). The bottom-up signal matters more: the indie and SMB tier supports several businesses in the $1–30M ARR range, and the agent-driven segment is growing fastest.

The complaints customers repeat show where the opening is. Reviewers cite costs that "rise quickly with many accounts" ([G2 Buffer pricing](https://www.g2.com/products/buffer/pricing)), posts that fail without a clear reason, and LinkedIn "token fatigue" disconnects ([G2 Postly](https://www.g2.com/products/postly/reviews)). One user wrote that time-sensitive Facebook posts failed without anyone knowing, and that "an email notification is a must" ([HubSpot community](https://community.hubspot.com/t5/HubSpot-Ideas/Social-Publishing-Failure-Notices/idc-p/310766)). Disconnects come from token expiry, password changes and permission updates ([Cloud Campaign](https://www.cloudcampaign.com/answers/why-social-accounts-disconnect)). Agents make this worse, because an autonomous agent cannot see a dashboard banner.

### Recommended wedge: a delivery guarantee for agent publishing

Position the product as **the publishing API with a delivery guarantee**. The promise: every post either publishes, or your agent and your inbox learn exactly why within minutes, with a machine-readable fix.

Concretely, that means:
- every write is idempotent;
- a `dry_run` / validate endpoint returns per-platform errors before scheduling;
- webhooks are signed, retried with exponential backoff, and come with a delivery log and replay;
- `account.needs_reauth` and `token.expiring` events fire days ahead, with a hosted re-auth link the agent can forward to the human;
- a public per-platform status page;
- typed TypeScript and Python SDKs generated from OpenAPI;
- an OAuth MCP connector listed in the Claude and ChatGPT directories and the MCP registry, not just an API-key server.

This attacks the documented weaknesses of Publora (no webhook retries, `token.expiring` never dispatched, no SDKs). Among the cited competitors, only Postproxy markets the reliability angle ([Postproxy vs Outstand](https://postproxy.dev/compare/outstand/)).

Hold two secondary wedges for later phases. The first is a white-label "connect your socials" flow for SaaS builders, which is Ayrshare's core market at $149–599/month. The second is flat-priced agency plans with client approval portals, positioned between per-account ladders and bundle.social's $100 per-post-capped tier.

Avoid leading with price. The floor is already about $1 per account, so competing on price alone is a race to the bottom. Regional networks such as VK, LINE and Xiaohongshu are a plausible niche, but demand and API feasibility for them were not researched, so treat them as untested.

## Postiz proves the agent channel pays: $541,822 MRR and climbing

Postiz is the incumbent in the agent posting channel, not just another rival. On 2026-12-12 TrustMRR's Stripe-verified page showed **$541,822 MRR, 15,859 active subscriptions, $594,681 in revenue over the last 30 days and $2.45M all-time revenue** ([TrustMRR](https://trustmrr.com/startup/postiz)). That works out to about $34 per subscription, which is consistent with most customers on the $29–39 tiers. The growth curve explains why. Postiz had about $14K MRR in November 2025 and $17K in January 2026, then reached $114K in June, $324K+ in October and $446,739 on November 20, 2026 ([Solo Business Hub](https://www.solobusinesshub.com/success-stories/postiz/)). A secondary source dates the jump to the "agentic pivot" ([Superframeworks](https://superframeworks.com/case-study/postiz)). The founder, Nevo David, previously drove Novu's repository past 20–30K stars. Postiz is bootstrapped and largely run by him alone ([Solo Business Hub](https://www.solobusinesshub.com/success-stories/postiz/)). The March 2026 figure is disputed ($21K vs $43K), but the trajectory isn't.

The product is broad but not deep. Postiz's API docs list **31 providers**, including niche channels such as Lemmy, Nostr, Farcaster, Skool, Whop, Twitch, Kick, VK, Medium, Dev.to, Hashnode, WordPress and Listmonk ([Postiz API docs](https://docs.postiz.com/public-api)). Its hosted MCP at `mcp.postiz.com` has **22 tools**. They cover integrations, scheduling, analytics, media, and AI image, video and clip generation, with OAuth 2.1 dynamic client registration ([Postiz MCP docs](https://docs.postiz.com/mcp/introduction.md)). It has no comment, inbox, workspace or webhook-management tools, against Publora's 72. Cloud pricing has no free tier, and the API, webhooks, MCP and CLI are included on every plan ([Postiz pricing](https://postiz.com/pricing)):

| Postiz Cloud plan | Monthly | Annual (per mo) | Channels | Team seats | AI images / videos / clip-minutes per month |
|---|---|---|---|---|---|
| Standard | $29 | $23 | 5 | none | 0 / 3 / 60 |
| Team | $39 | $31 | 10 | unlimited | 100 / 10 / 120 |
| Pro | $49 | $39 | 30 | unlimited | 300 / 30 / 300 |
| Ultimate | $99 | $79 | 100 | unlimited | 500 / 60 / 600 |

Postiz also sells a paid service that gets self-hosters' own Meta and YouTube apps approved. Its FAQ says these approvals take more than a month and several review rounds ([Postiz pricing](https://postiz.com/pricing)). In other words, it makes money from the exact bottleneck described in the next section.

**Its weaknesses line up with the reliability wedge.** The most-discussed open GitHub issues are about connections and tokens:
- #918, "Could not add provider," with 56 comments
- Instagram broken by Meta's forced "Unified login" (#2350)
- LinkedIn personal OAuth (#1582) and LinkedIn Pages via the Community Management API (#2400)
- YouTube token refresh (#1595)
- a rejected TikTok audit because the post screen didn't follow TikTok's UX rules (#1563)

([GitHub issues](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+is%3Aopen+sort%3Acomments-desc)). A Temporal worker bug that "silently stops polling" (#2035) is the failure mode the delivery-guarantee pitch targets. AppSumo reviewers rate it 2.2–2.3/5, citing posts that "intermittently fail with vague errors" and unanswered tickets ([AppSumo](https://appsumo.com/products/postiz/reviews/)).

For developers, the API is shallow:
- create-post is limited to **100 requests/hour on every plan**;
- request bodies are capped at 50 MB;
- the MCP accepts the API key in the URL ([Postiz API docs](https://docs.postiz.com/public-api)).

Self-hosting is officially a "secondary option." Cloudron dropped its package because of the Temporal dependency ([Cloudron forum](https://forum.cloudron.io/post/119958)). AGPL-3.0 also stops SaaS builders from embedding Postiz in a closed product. A competitor can win the developers Postiz underserves with higher limits, deeper MCP tools (comments, validation, webhooks), detailed error codes and embeddable licensing.

**Its go-to-market playbook is the most copyable asset in this report.** It had four parts ([Superframeworks](https://superframeworks.com/case-study/postiz)):

1. **Open source as the funnel.** Stars went from 3K to 14K in three months after the September 2024 open-sourcing, helped by coordinated launch weeks on Hacker News, Reddit, Dev.to and Medium timed to hit GitHub Trending. Self-hosters who don't want to run servers or chase app approvals convert to Cloud. Hostinger, Railway and ZAP-Hosting offer one-click installs ([Hostinger](https://www.hostinger.com/vps/docker/postiz)).
2. **Repeated Product Hunt launches.** Postiz finished #1 of the day four times: November 2024, May 2025, October 2025 and a May 2026 relaunch ([PH awards](https://www.producthunt.com/products/postiz/awards), [hunted.space](https://hunted.space/dashboard/postiz/launches/postiz-2)).
3. **Building in public.** Revenue-milestone posts on dev.to and IndieHackers, and TrustMRR verification, which itself works as marketing ([dev.to](https://dev.to/nevodavid/i-did-it-my-open-source-company-now-makes-142k-monthly-as-a-single-developer-1179)).
4. **The agent pivot, which did the most.** Postiz rebranded as "the ultimate agentic social media scheduling tool" and shipped the postiz-agent CLI, a hosted MCP and a ClawHub skill for OpenClaw. It generated **programmatic landing pages for every agent-by-platform combination**, such as posting to LinkedIn from Claude, Cursor or n8n. A viral OpenClaw article naming Postiz then produced a signup spike.

The launch plan below adopts all four. The one thing that can't be copied is a 43.6k-star repository ([GitHub](https://github.com/gitroomhq/postiz-app)), and that gap is the strongest argument for at least open-sourcing the MCP server, CLI and SDKs.

## Platform approvals, not code, set the launch calendar

The twelve candidate networks fall into three tiers. The table below combines official docs with forum and vendor reports. Items marked † come from the researchers' background knowledge and should be re-checked against the linked docs before you build.

| Platform | Gate before public posting | Hard cost | Token behavior | Launch tier |
|---|---|---|---|---|
| X | Self-serve; prepaid credits ([X pricing](https://docs.x.com/x-api/getting-started/pricing)) | **$0.015/post, $0.20 with URL** | ~2h access, rotating refresh ([DEV](https://dev.to/alex97po/x-twitter-media-upload-the-chunked-init-append-finalize-flow-33bb)) | 1 |
| Bluesky | None† ([docs](https://docs.bsky.app)) | Free | App password or AT Protocol OAuth† | 1 |
| Mastodon | None; per-instance app registration† ([docs](https://docs.joinmastodon.org)) | Free | Non-expiring† | 1 |
| Telegram | None; bot added as channel admin† ([docs](https://core.telegram.org/bots/api)) | Free | Bot token, non-expiring† | 1 |
| LinkedIn (personal) | Self-serve "Share on LinkedIn"† | Free | 60 days, no refresh for non-partners† | 1 |
| Facebook / Instagram | Business Verification + App Review + Advanced Access ([Meta](https://developers.facebook.com/docs/development/release/access-verification/)) | Free | 60-day long-lived tokens† | 2 |
| Threads | App Review for `threads_basic` + `threads_content_publish` ([Ayrshare](https://www.ayrshare.com/threads-api-integration-authorization-posting-analytics-with-ayrshare/)) | Free | 60 days, refresh required, no grace period ([Threads](https://developers.facebook.com/docs/threads/overview)) | 2 |
| Google Business Profile | Access form, ~14-day review ([GBP FAQ](https://developers.google.com/my-business/content/faq)) | Free | Google OAuth | 2 |
| TikTok | Audit, or all posts private and max 5 users/day ([TikTok](https://developers.tiktok.com/doc/content-sharing-guidelines)) | Free | Unverified | 3 |
| YouTube | Compliance audit, or uploads stay private ([YouTube](https://developers.google.com/youtube/v3/docs/videos/insert)) | Free; 10k units/day default | 1h access, long-lived refresh† | 3 |
| LinkedIn (company pages) | Community Management API, two vetting tiers, narrated screencast ([LinkedIn](https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review)) | Free | 60 days† | 3 |
| Pinterest | Trial→Standard upgrade; 2–5+ weeks reported ([Pinterest community](https://community.pinterest.biz/t/standard-access-upgrade-still-pending-after-2-weeks/50925.md)) | Free | Unverified | 3 |
| Reddit | Explicit approval since Nov 2025; commercial use needs written approval ([policy mirror](https://kapook.pages.dev/bl-https://support.reddithelp.com/hc/articles/42728983564564)) | Negotiated | — | Skip |

### Gates that need a demo, a legal entity, or long lead time

Several gates require a working product to demo. **LinkedIn's Community Management API** is open only to "registered legal organizations for commercial use cases." Applicants need a verified business email, a privacy policy, and verification of the app by a super-admin of the company's LinkedIn Page. Development access can only be requested on a *new* app that has no other LinkedIn products. If the Standard-tier review rejects you, you must create another new app and start over ([LinkedIn CMA review](https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review), [CMA overview](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview)). Keep the self-serve personal-posting app and the CMA app separate.

**Meta Business Verification** sat "in review" for 10 to 22+ business days in October 2026 forum reports, and it blocks App Review ([Meta forum](https://communityforums.atmeta.com/questions-and-discussions-26/business-verification-in-review-since-oct-1-2026-22-business-days-blocking-advanced-access-for-an-instagram-publishing-app-181550)).

**TikTok** audits the post screen itself. It must call `creator_info` and show the creator's nickname, offer a privacy dropdown with no default, start the interaction toggles unchecked, and show a music-usage consent line. TikTok also rejects tools that copy content from other platforms ([socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md)). A vendor reports that posts made before the audit stay private afterward ([adaptlypost](https://adaptlypost.com/blog/why-does-my-app-need-approval-post-tiktok)).

LinkedIn's Marketing API ships a new version every month; version 202601 sunsets January 15, 2027 ([CMA overview](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview)). Plan a recurring migration chore.

### Three engineering constraints that follow

First, **X is the only mandatory per-request cost, and the link surcharge dominates it.** 10,000 X posts a month cost about $150, or about $2,000 if every post carries a URL ([X pricing](https://docs.x.com/x-api/getting-started/pricing)). The official docs did not confirm when pay-per-use started or whether the $0.20 surcharge applies to links in replies. That is why Publora keeps X off its free tier and bundle.social passes X costs through from prepaid credit ([bundle.social](https://bundle.social/pricing.md)).

Second, **publishing is asynchronous for the networks that matter most.** Instagram uses a container flow: create the container, poll its status about once a minute, then publish. Containers expire after 24 hours, and Meta fetches the media from a public URL ([Meta IG publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing)). TikTok uses init, upload, then a status poll, and its `PULL_FROM_URL` mode requires a verified domain ([socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md)). The scheduler therefore has to be a durable job system with polling, not a fire-and-forget cron job, and media must be served from a public CDN on a verified domain.

Third, **caps are shared and conflicting.** TikTok allows about 15 posts a day per creator, counted across *all* apps the creator uses ([socialync](https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026.md)). Threads allows 250 per 24 hours ([Threads posts](https://developers.facebook.com/docs/threads/posts/)). Instagram's own docs say both 100 and 50, so read the live `content_publishing_limit` value ([IG limit](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/content_publishing_limit)). YouTube's `videos.insert` cost is listed variously as 1,600 units or a separate uploads bucket of 100 per day, so check the Cloud Console quota page ([quota cost](https://developers.google.com/youtube/v3/determine_quota_cost)).

There is a build-versus-buy shortcut. While approvals are pending, you could route the gated networks through an aggregator such as Ayrshare or Upload-Post. Ayrshare starts at $149/month and would erase your margin, so use this only to keep design partners happy, never as the long-term product.

## A Postgres state machine beats a heavyweight workflow engine at MVP scale

Postiz is the most useful reference design, though not a code source, because its AGPL-3.0 license would impose source-disclosure obligations on a closed SaaS that copies its code. Mixpost Lite is MIT-licensed if you want permissively licensed reference code ([Mixpost GitHub](https://github.com/inovector/mixpost)).

Postiz models each network as a `SocialProvider` class. The class implements auth-URL generation, `authenticate`, `refreshToken`, `post`, `comment`, per-platform `checkValidity`, and `checkPostStatus`/`finalizePost` methods that return pending, ready or completed for asynchronous media. Token expiry is signalled through a typed RefreshToken error ([Postiz interface](https://raw.githubusercontent.com/gitroomhq/postiz-app/main/libraries/nestjs-libraries/src/integrations/social/social.integrations.interface.ts)). Postiz ran on BullMQ until v2.12.0, then moved to Temporal ([Postiz migration](https://docs.postiz.com/installation/migration)). The Temporal stack adds a second Postgres, Elasticsearch and a Temporal server ([Railway template](https://railway.com/deploy/postiz-with-temporal)). The move tells you where the pain eventually lands: long-running pending→finalize polling, token refresh and retries. It does not mean a three-person team should start there.

**Recommended stack.** Use a TypeScript monorepo (pnpm or Turborepo) with three parts: a Next.js dashboard; an API service on Hono or Fastify with Zod schemas that generate OpenAPI 3.1 (NestJS is the proven alternative); and a worker service. Data lives in PostgreSQL via Drizzle or Prisma, with Redis for locks, rate-limit budgets and BullMQ queues. Postgres is the source of truth. Add a minutely sweeper that re-enqueues any target that is due but unqueued, which covers lost Redis jobs. Plan to move to Temporal Cloud only once multi-step asynchronous flows dominate.

The rest of the stack:
- **Media:** Cloudflare R2 with presigned uploads. Egress is free, which matters because Meta and TikTok pull media by URL. Storage is $0.0185/GB-month and the first 10 GB are free ([R2 pricing](https://developers.cloudflare.com/r2/pricing/)). An ffmpeg worker pool handles probing, thumbnails and renditions, for example JPEG conversion for Instagram, which accepts JPEG only.
- **Auth:** a hosted provider (Clerk, WorkOS or Better Auth) for dashboard users. API keys are hashed, scoped per workspace and rotatable; Postiz stores a single plaintext `apiKey` on the organization, so do better.
- **Billing:** Stripe subscription quantities per connected account, plus Stripe Meters for X pass-through, overages and AI credits, sent with deterministic `identifier` values for deduplication ([Stripe metering](https://docs.stripe.com/billing/subscriptions/usage-based/recording-usage-api)).
- **Webhooks:** a managed service such as Svix, so retries, replay and a delivery portal, the core of the wedge, come built in.
- **MCP:** a remote Streamable-HTTP server, following the 2026-07-28 spec, that wraps the same service layer as REST. The spec's Tasks extension fits the "publish, then poll status" pattern ([MCP spec](https://modelcontextprotocol.io/specification/latest)).
- **AI captions:** a small model behind a provider-agnostic SDK. At about 1,500 input and 500 output tokens per call, Claude Haiku 4.5 costs about $0.004 per rewrite at the aggregator-reported $1/$5 per million tokens ([pricepertoken](https://pricepertoken.com/pricing-page/model/anthropic-claude-haiku-4.5)). Meter it with credits, as Postiz does.

**Core data model.** Postiz combines a logical post and its per-platform copies into one `Post` row with a `group` key ([Postiz schema](https://raw.githubusercontent.com/gitroomhq/postiz-app/main/libraries/nestjs-libraries/src/database/prisma/schema.prisma)). An API that fans one request out to N networks and reports status per network is cleaner with an explicit target table.

| Table | Key fields | Purpose |
|---|---|---|
| `organizations`, `members` | role (owner/admin/member), plan, stripe_customer_id | Multi-tenancy; every row carries organization_id |
| `workspaces` | organization_id, name, white-label settings | Agency clients / SaaS end-customers |
| `api_keys` | key_prefix, sha256_hash, scopes, workspace_id, last_used_at | Multiple rotatable keys |
| `social_accounts` | platform, remote_id, encrypted access/refresh tokens, expires_at, scopes, status (`active`/`needs_reauth`/`disabled`), refresh_lock_version | Connected profiles; AES-256-GCM envelope encryption |
| `posts` | workspace_id, idempotency_key, content, created_via (api/mcp/ui), approval_state | The logical post |
| `post_targets` | post_id, social_account_id, settings JSON, scheduled_at, state (`scheduled→publishing→pending_remote→published`/`failed`/`retrying`), attempts, last_error_code, remote_id, remote_url | One row per post × account; the delivery state machine |
| `media_assets`, `media_renditions` | r2_key, probe metadata, status, per-platform variant | Upload once, transcode per platform |
| `webhook_endpoints`, `events` | url, secret, event type, delivery attempts | Outbound notifications and audit trail |
| `usage_events` | type (x_post, ai_call, post), quantity, stripe_identifier | Metering source of truth |

Three rules keep delivery honest. First, persist the target row before enqueueing, and move it between states with a conditional `UPDATE … WHERE state='scheduled'` so a post can never publish twice. Second, store `remote_id` the moment the platform confirms. Third, never blindly retry a call whose outcome is unknown (for example, a timeout after sending); check the platform first. Classify every error as retryable (5xx, 429, network), terminal (content policy, bad media) or auth (refresh, then `needs_reauth`). Refresh tokens proactively, roughly weekly for Meta and Threads and just before use for X and Google, behind a per-account lock, because X rotates its refresh token on every use.

**Infrastructure costs stay small; X and LLM usage are the variable costs to watch.** The figures below are the researchers' estimates built on Hetzner list prices (CPX32, 4 vCPU/8 GB, at €30.49/month; [Hetzner](https://www.hetzner.com/cloud/regular-performance/)) and R2 pricing. Managed-platform prices (Vercel, Railway, Neon, Temporal Cloud) were not verified.

| Scale | Assumed load | Setup | Est. monthly infra |
|---|---|---|---|
| 100 users | ~500 accounts, ~5k posts, ~50 GB media | 1× CPX32 app/workers/Redis + small Postgres + R2 | ~€50–80 (+€10–20 backups) |
| 1k users | ~5k accounts, ~50k posts, ~500 GB | 2× app, 1–2 worker VMs with ffmpeg, managed Postgres, Redis, LB | ~$250–400 |
| 10k users | ~50k accounts, ~500k posts, ~5 TB | 3–4 app, 3–6 autoscaled workers, HA Postgres, Redis HA, paid observability, possibly Temporal | ~$1.5k–3k |

Managed platforms such as Vercel, Railway and Fly cost roughly two to four times more for always-on workers but save operations time. A common hybrid puts the dashboard on Vercel and the API and workers on Hetzner. By comparison, a few thousand X posts with links, or one heavy AI user, can cost more than the entire 100-user cluster. That is why both are metered.

## Fork TryPost vs clean build

**TryPost** is the most realistic fork candidate. It describes itself as an open-source scheduler "for humans and AI agents," and its self-hosted edition has every Cloud feature ([GitHub](https://github.com/trypostit/trypost)). The repository was created on 2026-01-17 and has 1,662 stars, 363 forks, 24 contributors and about 1,312 commits. It is maintained mainly by one developer (paulocastellano, 312 contributions). Releases ran from v1.0.9 in September 2026 to v2.1.0 on 2026-11-19, and the site claims "2,149+ users" ([trypost.it](https://trypost.it)).

TryPost already covers much of this plan's MVP and later phases:
- **13 networks:** Instagram, TikTok, LinkedIn, X, YouTube, Facebook, Threads, Bluesky, Pinterest, Mastodon, Google Business, Telegram and Discord.
- **REST API:** batch posts, media, queues, analytics and webhooks, at 60 requests/minute per workspace with 429 and Retry-After.
- **MCP server:** OAuth 2.1 with dynamic client registration and PKCE, **86 tools**, 240 requests/minute.
- **Webhooks:** events for post created, scheduled, published, failed and deleted.
- Sources: [TryPost docs](https://docs.trypost.it), [trypost.it](https://trypost.it).

The stack is modern Laravel: Laravel 13 and PHP 8.4, Inertia 3 with Vue 3.5, Tailwind 4, a TipTap composer, Horizon queues, Reverb websockets, laravel/mcp, Passport, laravel/ai, Cashier for Stripe, Flysystem for S3/R2, and Pest and Playwright tests, on Postgres 16 or MySQL with Redis 7. It self-hosts with a four-container docker compose (app, Postgres, Redis, Caddy) on as little as a Hetzner CX22. The known gotchas: Passport keys must be pinned in the environment, the Reverb host is baked into the image (a custom domain needs a rebuild), and SMTP is required ([TryPost docs](https://docs.trypost.it)). TryPost Cloud costs **$19/month for unlimited accounts in one workspace** and $99/month for unlimited workspaces, with no free plan ([trypost.it](https://trypost.it)).

**The license decides the question more than the code does.** TryPost is AGPL-3.0-only. Anyone who runs a modified fork as a network service must publish the modified source to its users. With 24 outside contributors and no contributor license agreement mentioned, the fork can never realistically be relicensed as closed source. Forking therefore isn't a shortcut to the clean-build product. It's a different business: an open-source, Postiz-style company, on PHP rather than TypeScript, competing with an upstream project that sells unlimited accounts for $19.

| Factor | Fork TryPost (open source, AGPL) | Clean build (closed source, TypeScript) |
|---|---|---|
| Time to code parity with the MVP | ~3–4 weeks (rebrand, audit, deploy, harden) | ~8 weeks |
| Time to public launch on Meta/TikTok/YouTube | Still gated by approvals; ~8–12 weeks | ~14 weeks |
| Platform approvals | **Unchanged**: your own entity, apps and reviews either way | Same |
| License obligations | Must publish all modifications; no closed-source white-label or embedding | Free to embed, white-label and license commercially |
| Distribution | Open-source funnel (stars, self-host, one-click installs), as with Postiz | Must earn distribution through SDKs, directories and SEO; open-source only the MCP/CLI/SDKs |
| Differentiation | Hard; upstream sells the same code at $19/month unlimited; you compete on reliability, support and hosted approvals | Wedge features designed in from the start (delivery state machine, `post_targets`, retried webhooks) |
| Stack fit | Laravel/PHP; inherits upstream architecture and its gaps (60 req/min API, unknown retry semantics) | Stack chosen for the API-first wedge |
| Upstream dependency | Merge burden, or a hard fork that diverges and loses community fixes | None |
| Brand and trademark | Must fully rebrand; can't use the TryPost name | Original from day one |
| Main risk | A commodity offering with no moat beyond hosting | Slower start; more code to own |

### Recommendation for each path

**Default to the clean build** if the business is the plan's primary wedge. That wedge is a closed-source delivery-guarantee API for agents plus a white-label "connect your socials" flow for SaaS builders, and the white-label half only works if customers can embed it without AGPL obligations. In this path, read TryPost and Postiz as design references, not code sources. Then open-source the MCP server, CLI, SDKs and Skills under MIT to recover some of the open-source distribution effect. The timeline stays as laid out in the next section.

**Choose the fork** only if you deliberately want to be an open-source company in the Postiz mold, with stars and self-hosters as the funnel and hosted app approvals plus reliability as the paid product, and you are comfortable on Laravel. To make it work:
- treat the AGPL as a feature and publish everything;
- rebrand completely;
- decide on day one whether you will contribute upstream or hard-fork;
- put the first engineering month into the reliability gaps (retried and replayable webhooks, token-expiry alerts, dry-run validation, idempotency, higher API limits) instead of new features;
- price above upstream's $19 on the strength of hosted approvals, SLAs and support, not features.

The fork saves code months, not calendar months. Meta Business Verification (10–22+ business days reported), the LinkedIn CMA tiers and the TikTok and YouTube audits take as long as they take ([Meta forum](https://communityforums.atmeta.com/questions-and-discussions-26/business-verification-in-review-since-oct-1-2026-22-business-days-blocking-advanced-access-for-an-instagram-publishing-app-181550), [LinkedIn CMA review](https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review)). The real gain is that a working, compliant product exists by week 3–4. Review screencasts can be recorded and submitted sooner, which pulls the public launch forward by roughly a month rather than a quarter.

Self-hosting a fork is cheap. Estimates are about $25–50/month at 100 users on one 4 vCPU/8 GB VPS plus R2, $150–350 at 1k, and $700–1,500 at 10k, excluding X fees and staff time. These are rough estimates, not quotes.

## Ship open networks in eight weeks while approvals run in parallel

The plan below assumes **two or three full-stack engineers plus a founder** who handles compliance, docs and go-to-market. Phases overlap on purpose, because the platform reviews run on calendar time rather than engineering effort.

### Day one: start every calendar-bound application

| Application | Prerequisites | Why now |
|---|---|---|
| Legal entity, business domain email, privacy policy, terms, data-deletion page | None | Required by LinkedIn, Meta, Google and TikTok |
| Meta Business Verification + developer app (FB Pages, Instagram, Threads) | Entity, website, policies | Blocks App Review; 10–22+ business days reported |
| LinkedIn: separate "Share on LinkedIn" app + **new** CMA Development-tier app | Verified business email, company Page super-admin | Two-tier vetting; a rejection forces a fresh app |
| Google Cloud project: OAuth consent verification (YouTube upload scope), YouTube audit form, GBP access form | Homepage, privacy policy, demo video later | GBP review takes ~14 days; YouTube is private-only until audited |
| TikTok developer app (Content Posting API) | Website, verified media domain | Audit requires the full compliant post screen |
| Pinterest developer app (Trial) | Policies | Standard upgrade takes weeks and needs a working demo |
| X developer account, card, spend cap | Card | Instant; set a max spend per billing cycle |

### Milestones

| Phase | Weeks | Scope | Exit criterion |
|---|---|---|---|
| 0. Foundations | 0–2 | Entity, policies, all applications above; monorepo, CI, Postgres schema, auth, R2 uploads, provider-adapter interface | Applications submitted; a hello-world post reaches Bluesky |
| 1. Core engine + MVP | 1–8 | Delivery state machine, sweeper, retries, token-refresh worker; adapters for X, Bluesky, Mastodon, Telegram, LinkedIn personal; `POST /v1/posts` with idempotency, `/validate` dry-run, media endpoints, hosted connect links; signed and retried webhooks; remote MCP server (API key); minimal calendar dashboard; Stripe per-account billing | 10–20 design partners posting daily; ≥99% publish success on open networks |
| 2. Gated networks | 6–14 | Meta (FB Pages, IG feed/reels/stories/carousels, Threads) built on app-role test accounts; TikTok compliant post screen; YouTube resumable upload; record review screencasts as each is ready; ffmpeg renditions and per-platform validation tables | Meta approved; TikTok and YouTube submitted or approved; **public launch** |
| 3. Distribution | 10–18 | OpenAPI→TypeScript/Python SDKs, llms.txt and raw-markdown docs, OAuth MCP connector and directory/registry submissions, n8n node, Make and Zapier apps, Skills repo, GitHub Action, status page | Listed in at least one major MCP directory; first 100 paying accounts |
| 4. Agency + SaaS tier | 16–26 | Workspaces, roles, approval links, audit log, white-label connect flow, LinkedIn CMA company pages, analytics, AI caption rewrite, GBP and Pinterest as they clear | First agency and first embedded-SaaS customers |

**Fork-path timeline.** If you fork TryPost instead, the day-one applications are identical. Only the code phases compress:

| Phase (fork path) | Weeks | Scope | Exit criterion |
|---|---|---|---|
| 0. Foundations | 0–2 | Entity, policies, all applications; fork, full rebrand, security and licence audit, deploy on Hetzner + R2 | Rebranded instance live; applications submitted |
| 1. Harden for the wedge | 2–6 | Retried and replayable webhooks, token-expiry and `needs_reauth` alerts, dry-run validation, idempotency keys, higher API limits, canary posts, status page; open networks live for design partners | ≥99% publish success on open networks |
| 2. Gated networks | 4–12 | Configure your own Meta, TikTok, YouTube and LinkedIn apps against the existing adapters; verify TikTok audit UX; record screencasts early | Meta approved; **public launch ~week 8–12** |
| 3. Distribution + open-source funnel | 8–16 | Public repo launch week, one-click installs, PH launch, SDKs, MCP directory listings, agent-by-platform pages | First 100 paying cloud accounts |
| 4. Differentiate | 12–20 | Features upstream lacks; agency approvals and analytics already exist upstream, so focus on reliability SLAs and support | Clear reason to pay you over upstream |

**MVP definition.** The MVP is a hosted API, MCP server and minimal dashboard that publishes reliably to five review-free networks. It includes idempotent create, dry-run validation, scheduled and immediate publishing, threads on X and Bluesky, media up to the platforms' limits, per-target status, signed webhooks with retries, reconnect alerts by email and webhook, and per-account Stripe billing. It deliberately excludes analytics, AI writing, team roles, approvals and any network still under review. If a design partner absolutely needs Instagram before Meta approves, the aggregator stop-gap is the escape hatch.

### Launch and go-to-market

Copy what worked for Publora and Postiz: be discoverable by the coding agents that will call you. Publish llms.txt and raw-markdown docs from the first day. Mirror the docs for Context7-style indexes. Ship a Skills repo and an n8n node early, since Publora's Skills repo is its most-starred ([GitHub org](https://api.github.com/orgs/publora/repos)). Submit the OAuth MCP connector to the Claude and ChatGPT directories and the MCP registry.

Recruit design partners from automation builders (n8n, Make and OpenClaw users) and small agencies during Phase 1. Launch on Product Hunt only once Meta is live; Publora's second launch, with an agent-first message, reached #1 of the day ([Product Hunt](https://www.producthunt.com/products/publora)). After that, build SEO with comparison pages and free tools, as Publora does with its Buffer, Hootsuite and Later alternative pages ([Publora](https://publora.com/)).

Borrow Postiz's playbook outright ([Superframeworks](https://superframeworks.com/case-study/postiz)):
- **Agent-by-platform pages.** Generate programmatic landing pages for every pairing of agent or tool (Claude, Cursor, Codex, OpenClaw, n8n, Make) with every network, such as "post to LinkedIn from Cursor."
- **Agent registries.** Publish a skill to ClawHub and the other skill registries.
- **Repeated Product Hunt launches.** Relaunch on Product Hunt at every major release, not once.
- **Verified revenue in public.** Post revenue milestones publicly with TrustMRR verification.
- **A coordinated open-source launch week** across Hacker News, Reddit, Dev.to and Medium for whatever you open-source: the whole product on the fork path, or the MCP server, CLI and SDKs on the clean-build path. Publish a monthly public reliability report with per-platform success rates and median schedule lag. That makes the wedge checkable, which no competitor in the notes does.

### Pricing recommendation

Match the market on price and win on guarantees. Mirror the graduated ladder that buyers already understand (Publora, Zernio), undercut Publora's $29.95 entry slightly, and make reliability features available on every paid plan rather than gating webhooks.

| Plan | Price | Includes |
|---|---|---|
| Free | $0 | 3 accounts, 30 posts/month, API + MCP, all networks except X (or X with your own X API key), webhooks with retries |
| Builder | $19/month incl. 5 accounts; $3/account for 6–20; $1/account for 21+ | Unlimited posts (fair use), all reliability features, SDKs, X at cost +10% from prepaid credit |
| Agency / Platform | From $79/month incl. 15 accounts | Workspaces, approvals, white-label connect links, audit log, priority support, 14-day trial |

Billing X at cost-plus avoids the $0.20 link surcharge wiping out the margin, following bundle.social's prepaid-credit approach ([bundle.social](https://bundle.social/pricing.md)). Offer yearly billing at about 25–33% off to match Publora. TryPost Cloud's $19 for unlimited accounts in one workspace and Postiz's $29 entry are the anchors buyers will compare against ([trypost.it](https://trypost.it), [Postiz pricing](https://postiz.com/pricing)). The free tier and the reliability guarantees, not raw account counts, have to justify the per-account ladder. If design partners balk, test a flat $29 plan with unlimited accounts in one workspace. Treat these numbers as a starting hypothesis to test with design partners. No demand-side data was gathered to validate them.

### Key risks and mitigations

| Risk | Likelihood / impact | Mitigation |
|---|---|---|
| Platform review delays or rejection (Meta, TikTok, LinkedIn CMA) | High / high | File on day one; build against tester-role and private modes; record polished screencasts; aggregator stop-gap; never reuse a rejected LinkedIn app |
| Platform pricing or policy shocks (X pay-per-use, Reddit closure, LinkedIn monthly versions) | High / medium | Pass X costs through; provider adapter isolation; version-pinning tests; synthetic canary posts per network every few hours |
| Token disconnects causing silent failures | High / high (it is the wedge) | Proactive refresh with locks, `token.expiring` and `needs_reauth` events, hosted re-auth links, email fallback |
| Agent-driven spam getting the app banned by a platform | Medium / severe | Per-account and per-workspace rate budgets, content and duplicate checks, abuse review, terms making users responsible for agent actions (as Publora's terms do; [Publora terms](https://publora.com/terms)), AI-content disclosure flag |
| Shared platform caps (TikTok ~15/day across apps, IG 50–100/24h) | High / low–medium | Read live limit endpoints; reject at validation time with clear codes |
| AGPL contamination from Postiz or TryPost (clean-build path) | Low if disciplined / severe | Clean-room build; reference only public architecture and schema ideas; prefer MIT Mixpost for any code reading |
| Commodity fork (fork path) | High / high | Upstream TryPost sells the same code at $19 unlimited; differentiate on hosted approvals, reliability SLAs and support, and publish all modifications as AGPL requires |
| Brand confusion or trademark claims | Low / medium | Original name, visual identity and copy; no imitation of Publora's branding, domains or taglines; no platform marks in app names (LinkedIn forbids them) |
| Commoditization (Postiz, Zernio, Postproxy cut prices or copy features) | High / medium | Compete on measurable reliability and agent experience; build distribution moats (directories, SDKs, n8n); expand into the white-label SaaS segment |
| LLM or X costs outrunning revenue | Medium / medium | Stripe Meters, credits per tier, spend caps on the X account |

## Conclusion

Building a Publora-like product is less a software problem than a credentials-and-trust problem. Anyone can call Bluesky in an afternoon, but the moat around Publora, Postiz Cloud and Ayrshare is a stack of approved Meta, TikTok, YouTube and LinkedIn apps, plus the operational discipline to keep tokens alive and posts flowing. That changes the order of work. The company's first deliverable is a legal entity and a set of filed applications, and the first eight weeks of engineering should go into the delivery state machine, not the calendar UI.

The strategic implication is that the next entrant should not try to out-feature Publora's 72 MCP tools or undercut its $0.99 tier. It should be the provider whose failure modes are the most visible and recoverable, because agents cannot read a dashboard and humans churn after one silent failure. The weak points in the competitors' docs and issue trackers show that reliability is still underbuilt across the category: Publora's single-attempt webhooks and a token-expiry event that never fires, and Postiz's most-commented issues, nearly all of which are connection failures. Postiz's $541K MRR shows the agent channel pays even with those weaknesses. Open-source projects like TryPost show that the code itself is quickly becoming a commodity. A team that publishes its delivery metrics and puts a well-built OAuth connector in the agent directories can take a defensible position in a market that otherwise competes on price.
