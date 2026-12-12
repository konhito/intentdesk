# TryPost: product UX, features, AI, analytics, billing (clean-room idea notes)

Researched 2026-12-12. Sources: GitHub repo trypostit/trypost (HEAD, read via GitHub API and raw URLs, nothing cloned), trypost.it, docs.trypost.it, and the GitHub releases API. TryPost is AGPL-3.0. These notes describe behaviour and product ideas only. Do not copy code, prompts or copy text.

Main URLs:
- Repo: https://github.com/trypostit/trypost
- Releases: https://api.github.com/repos/trypostit/trypost/releases?per_page=30
- Site: https://trypost.it, https://trypost.it/pricing, https://trypost.it/en/tools, https://trypost.it/en/compare
- Docs: https://docs.trypost.it (Quickstart, Publish overview, Insights overview, Ideas, Members and permissions)

Stack: Laravel 13, Inertia v3 and Vue, `laravel/ai` SDK, Cashier (Stripe), Horizon, Reverb (websockets), PostHog, Nightwatch, and a Passport-based MCP OAuth server. One codebase serves cloud and self-hosted. The `SELF_HOSTED` flag (default true) turns all billing off.

---

## 1. Page and screen inventory (`resources/js/pages/app/*`)

| Area | Page(s) | What it does |
|---|---|---|
| Auth | auth/Login, Register, ForgotPassword, ResetPassword, VerifyEmail, AcceptInvite, Blocked | Email, Google or GitHub sign-in. Invite acceptance. A screen for blocked users. The auth page shows a carousel of G2 reviews. |
| Welcome (onboarding) | welcome/Persona, Goals, Software, Plan, SubscriptionRequired | Three survey steps (persona, goal, previous tool), then a hard paywall at Plan (Stripe Checkout). Members of an unpaid account see a "Waiting for the account owner" hold screen that updates live. |
| Publish (dashboard) | publish/Index | The main home after login. List view has Queue, Approvals, Drafts and Sent tabs. Calendar view offers 3-day, week and month, plus an "undated drafts" panel. Board view groups by status, label or channel. Filters for labels and channels, plus a display time zone. |
| Calendar / Board | posts/Calendar, posts/Board | Drag to reschedule. Dropping a post on a free queue slot adds it to the queue. Moving a recurring post moves the whole series. Moving an approved post re-requests approval. |
| Create hub | create/Ideas, create/Templates, create/Feeds | Ideas: kanban stages plus a gallery, with an AI idea generator. Templates: a library with Goal and Format filters, both workspace and global templates. Feeds: RSS/Atom/JSON feed reader with "Explore feeds" and "Save as idea". |
| Channels | channels/Grid, channels/Insights, channels/Settings | Grid is an Instagram profile-grid preview. Channel Insights shows per-channel analytics. Settings covers posting schedule (slots), weekly posting goal, channel time zone, and permission notices. |
| Insights | insights/Index | Workspace analytics with Summary, Followers, Posts, Performance and Top 5 sections, a posting-activity heatmap, CSV/Markdown export and "share chart as image". |
| Repurpose | repurposes/Index, Show | Watches Instagram or Facebook reels, videos and stories, then auto-reposts them to other channels, either as drafts or published directly. Has a health banner. |
| Labels, Signatures | labels/Index, signatures/Index | Coloured labels. Reusable text snippets (signatures) inserted from the composer. |
| Webhooks | webhooks/Index, Show | Per-workspace webhooks with event picker, signing secret rotation, delivery logs, replay and test. |
| Settings, profile | Profile, Preferences (theme, time format, week start, locale, default post action), Notifications, plus connected logins and sessions | |
| Settings, workspace | Workspace (name, logo, brand, content language), Channels, Members, ApiKeys, Mcp | The MCP page shows connect instructions for Claude and ChatGPT, plus an in-app prompt tour. |
| Settings, account | Billing | Plan picker (monthly or yearly), trial state, invoices list, cards, discount, Stripe portal. Owner only. |
| Workspaces | workspaces/Index, Create | Workspace switcher. Creation is gated by the plan's workspace limit (WorkspaceUpgradeDialog). |
| Connect flows | accounts/BlueskyConnect, MastodonConnect, ConnectFinish | Bluesky (app password) and Mastodon (instance URL) have their own screens. ConnectFinish lets the user pick which pages or accounts to connect, then asks for a posting goal. |
| MCP OAuth | mcp/Authorize, AuthorizeError | OAuth consent screen for AI clients. |
| Admin (internal) | admin/* | Users and insights, posts with retry, network health, API quotas (X and YouTube), billing revenue, subscriptions and churn, offers (promo or trial links), impersonation. |
| Global UX | CommandPalette, What's New changelog dialog, first-visit tours, posting-streak badge, floating Discord widget, referral-source survey, "resume unfinished post" dialog | |

Supported networks (Platform enum): LinkedIn (personal and Page), X, TikTok, YouTube (Shorts), Facebook, Instagram (direct or via Facebook login), Threads, Pinterest, Bluesky, Mastodon, Telegram, Discord and Google Business Profile, 13 in all.

## 2. Composer details

- **Write once, customize per network.** You select channels and write one body, then use "Customize for each network" for per-network text and settings. Since v2.0.0, saving creates one independent post per channel, which can be edited, moved or deleted separately.
- **Content types per network** (ContentType enum): IG feed, reel, story and comment. LinkedIn post, page post and comment. FB post, reel and story. TikTok video and photo. YouTube Short. X post and X poll. Threads post, ghost post (expires in 24h) and poll. Pinterest pin, video pin and carousel. Bluesky post. Mastodon post and poll. Telegram post. Discord message. Google Business post (topic types and CTA buttons).
- **Per-network settings panels** exist for Instagram (music/audio search, collaborators, trial reels), TikTok (privacy level, creator info), YouTube (title, category, license, privacy, separate Shorts description, custom thumbnail), Pinterest (board picker, create board), LinkedIn (PDF document carousels, link preview card), Mastodon, Threads, Discord (channel picker) and Google Business (topic type, CTA).
- **Live previews** come from dedicated preview components per network: X, Threads and Mastodon (including polls), IG and LinkedIn (including comment preview), FB, TikTok, YouTube, Pinterest, Bluesky, Telegram, Discord and GBP, plus link cards and vertical video canvases.
- **Hard character limits** (maxContentLength): X 280, Bluesky 300, Threads 500, Mastodon 500, Pinterest 800, GBP 1500, Discord 2000, IG 2200, TikTok 2200, LinkedIn 3000, Telegram 4096, YouTube 5000, FB 10000. There is a separate "recommended AI length" per network (for example X and Bluesky 220, LinkedIn 1200, IG 600). There are also per-network media count limits: LinkedIn, FB, IG, Threads, Telegram and Discord allow 10; Pinterest 5; X and Bluesky 4; GBP 1. An over-length post fails with a character-count message, and the CharacterCounter component shows the limit while you write.
- **Threads and first comment.** The composer offers "Start thread", "Add to thread" and "Add first comment" (stored as thread replies). Thread replies are gated per channel by OAuth scope, and stories and ghost posts block replies. LinkedIn gained a single first comment in v2.1.0.
- **Media sources** (Media/Source enum plus MediaSourceMenu): upload (chunked, HEIC conversion; caps of 10MB per image, 1GB per video, 100MB per PDF), Unsplash, GIPHY (rated G, 30 requests per user per minute), Google Drive, Google Photos (Picker API), Canva (export presets: square, 4:5, 3:4, landscape, story) and an "ai" source tag. Each source appears only if its keys are configured.
- **Media editor** has crop presets (freeform, original, 9:16, 2:3, 3:4, 4:5, 1:1, 4:3, 1.91:1, 16:9, 2:1), alt text (with an AI generator), appearance, tags, video thumbnail or cover, and a video timeline for picking the cover frame.
- **Templates panel** inside the composer, a signature picker, an emoji picker, and link-card fetching (OpenGraph).
- **Scheduling options** (ScheduleAction and DefaultPostAction): Draft, Publish now, Queue next, Queue top, or a custom date and time. Recurrence can repeat daily, weekly, monthly or yearly. Users choose their default action in Preferences.
- **Queue and posting slots.** Each channel has a weekly posting schedule grid. "Generate" fills it from a posts-per-week goal, starting from recommended windows per network and adding nearby hours for higher goals. You can also copy another channel's schedule. Queued posts whose slot is removed get re-placed. Nothing learns best times from the account's own analytics: the "recommended" times are static per network. The free "best time to post" tool is separate marketing content.
- **Approval-aware.** Members who need approval see "Save and request approval".
- **Channel permission warnings** appear when a channel lacks a scope (GatedFeature: publish, thread replies, insights and others).
- **Resume unfinished post.** Drafts are persisted in browser storage.

## 3. Collaboration

- **Model.** An Account (billing owner) has many Workspaces (one per brand or client). Each workspace has its own channels, members, labels, signatures, webhooks, API keys and MCP tokens. (Docs: https://docs.trypost.it/knowledge-base/settings/members-and-permissions.md)
- **Roles** are two toggles per member rather than named roles: an Admin flag, and a Publishing setting (publish directly or needs approval). In the members list these show as Owner, Admin, Member or "Needs approval".
  - Needs approval: write posts, ideas and templates, add notes, use labels and signatures, connect their own MCP client.
  - Publishes directly: everything above, plus schedule, queue, publish, approve or reject others' posts, delete others' posts, recurrence, and Repurpose.
  - Admin: everything above, plus channels, members, webhooks, API keys and workspace branding.
  - Owner: everything above, plus creating and deleting workspaces, and billing.
- **Approvals.** A post requested for approval shows as Pending until an approver approves or rejects it, from the card, the board, the API or MCP. MCP-created posts follow the same rule.
- **Notes** are a comment thread per post, with @mentions (including @all) that show the mentioned person's local time on hover, emoji reactions, and edit/delete with an "edited" marker. Notes trigger email notifications, which users can opt out of. On pending posts, only approvers and the requester can see notes.
- **Labels** can be used as board columns and as filters in analytics and the calendar.
- **Signatures** are reusable sign-off snippets.
- **Client sharing:** none found. There is no client portal, public preview link or guest approval link. This is a gap.
- **Invites.** The same email cannot belong to two TryPost accounts, so people need a separate work email per account. Invitation emails use the inviter's locale.

## 4. AI features

Agents in `app/Ai/Agents` use the `laravel/ai` SDK, with prompts in `resources/views/prompts/*` as Blade templates:

| Agent | Temperature | Purpose |
|---|---|---|
| PostWritingAssistant | 0.7 | Composer writing panel with modes generate, regenerate (must differ from the previous suggestion), rephrase, shorten, expand, more casual and more formal. Prompt inputs: network, hard character limit, target length, a per-network style include, and the UI or content language. Rules: keep the original language when rewriting, never invent facts, prices or dates, keep URLs, plain text only, no em or en dashes. |
| PostContentShortener | 0.2 | Shortens content to about 95% of a network's limit. Used when one body overflows a smaller network. |
| IdeaGenerator | 0.8 | Structured output (title and body). Inputs: business, audience, optional notes, locale. |
| MediaAltTextGenerator | 0.2 | Vision alt text of at most 250 characters, in the user's locale. |

- **Providers** (config/ai.php): the default is OpenAI (`AI_TEXT_PROVIDER`). Anthropic, Azure, Bedrock, Gemini, Groq, DeepSeek, Mistral, Ollama, OpenRouter, Cohere and Jina are configurable. No specific model is pinned; it comes from an env var.
- **Gating.** Every AI endpoint checks `Gate::inspect('useAi', account)` and returns **HTTP 402** with a "subscription required" message if denied. Usage is tracked as PostHog AiEvent. No per-plan AI quota or credits were found.
- **The bigger AI bet is MCP, not built-in AI.** There are about 90 MCP tools covering posts, notes, approvals, ideas, labels, signatures, posting schedules and free slots, queue reorder, analytics reports, webhooks, repurpose, API keys, Pinterest boards, Instagram audio and TikTok creator info. The MCP server has an OAuth server with ChatGPT and Claude IP-range handling and ChatGPT in-chat sign-in, with a rate limit of 240 requests per minute and 2400 per hour per token. Marketing ("Manage social media on autopilot with AI agents") leans on bring-your-own-agent: Claude, ChatGPT, OpenClaw, Hermes and others, plus "post ideas from client meetings" via agents.
- **Claims that don't match the code.** The pricing page lists "image generation" and "carousels" as AI features, but no image-generation agent exists in the repo. These are probably delivered through the user's own agent over MCP, or are aspirational.

## 5. Analytics

- **Networks with analytics:** X, TikTok, YouTube, Facebook, Instagram, Threads, Pinterest, Bluesky and Mastodon. **None** for LinkedIn, Telegram, Discord or GBP. That is a notable gap: LinkedIn is a top B2B network, and it is excluded because of API access.
- **Collectors** per network for followers, publication discovery (including posts made natively, outside the app) and publication metrics.
- **Metric keys** (MetricKey enum): reactions, comments, replies, shares, reposts, quotes, saves, bookmarks, views, video views, impressions, reach, engagements, total interactions, engagement rate, clicks, link clicks, pin clicks and pin click rate, outbound clicks and rate, save rate, follows, profile visits and activity, watch time, average watch time, average % viewed, skip rate, engaged views, 10-second and 95% views, video quartiles, play time, total and engaged audience, subscribers gained and lost, story navigation, taps forward and back, exits, swipes, and unique viewers. Each metric declares its availability, precision, unit and time basis per network.
- **Fetch cadence** (routes/console.php, config/trypost.php):
  - Discovery of new posts runs every 3h per channel. X runs every 24h, because X bills reads, and its backfill is capped at 50 posts.
  - Post metrics are first read about 1h after publishing, then daily (at 03:00 UTC) for 30 days, or 31 on Mastodon. X is read only at days 2, 3, 7, 14 and 28.
  - Account follower snapshots are collected daily at 02:00 UTC and finalized at 23:30, with a recovery run at 00:30. Follower history starts at connect time.
  - Deleted-on-network detection runs during these metric checks.
- **UI.** Summary (posts, followers, reactions, comments, engagement rate, each compared with the previous period), followers gained and lost, a posts-over-time stacked bar, a performance table with selectable columns, Top 5 posts, a posting-activity heatmap, and a sync-status and import-coverage indicator. Filters by channel and label. Date ranges are 7 days, 30 days, month to date or custom. Exports to CSV or Markdown. Charts can be shared as images, or turned into a post.
- **AI reports** exist only via the MCP tool `GetAnalyticsReport`, with the user's own agent writing the report. There is no in-app AI report.

## 6. Billing

- **Plans** (PlanSeeder plus pricing page):
  - **Socials:** $19/month, or $15.83/month billed yearly ($190). Workspace limit 1.
  - **Workspaces:** $99/month, or $82.50/month billed yearly ($990). Unlimited workspaces.
  - Both include unlimited channels, members and posts, and all features. The legacy "Workspace" plan is archived; the starter, plus, pro and max tiers were removed in v1.0.4. Per-workspace pricing was replaced in v1.1.0.
- **The only gated dimension is the workspace count.** `Account::workspaceLimit()` and `canCreateWorkspace()` enforce it, along with `WorkspaceCreationCheckController`, which logs a PostHog "workspace limit hit" event, and a `swapPlan` policy that refuses a downgrade while the workspace count exceeds the target plan's limit.
- **App access is a hard paywall.** The `EnsureAccountReady` middleware redirects any account without an active subscription or generic trial to `welcome.plan` (owners) or `subscription-required` (members). There is no free tier on cloud.
- **402 responses** come from the AI endpoints (IdeaGenerate, MediaAltText, PostAiAssistant) and from the API/MCP token middleware (`LoadWorkspaceFromToken`, "Active subscription required.").
- **Trials** are offer-based only, with no default trial. Admin-created Offers carry `trial_days`, a Stripe coupon and an `allow_promotion_codes` flag.
  - A no-card trial uses Cashier's generic trial (`accounts.trial_ends_at`) and creates nothing in Stripe.
  - A card trial uses a Checkout subscription with trialDays, at least 2 because Stripe requires 48h.
  - Without an offer, Checkout allows promotion codes.
- **Stripe usage.**
  - Payments go through Checkout, and the customer portal is used for cards and cancellation.
  - Checkout metadata records plan slug, interval, offer and affiliate referral (Affonso).
  - Invoices are synced locally and converted to USD for reporting. Refunds are synced.
  - Webhook listener: StripeBillingSignalListener.
  - The admin area has revenue, net MRR, churn and subscription dashboards.
  - Signup UTMs and ad click IDs are passed into Stripe metadata for attribution.
- **Self-hosted:** everything is free and billing routes redirect to the calendar.

## 7. Onboarding and growth hooks

- **Signup:** email, Google or GitHub. The first workspace is auto-created.
- **Welcome steps:** Persona (creator, freelancer, developer, startup, agency, small business, marketer, online store, other), then Goals (save time, use MCP, plan calendar, stay on brand, grow audience, drive sales, manage clients), then previous Software (Buffer, Hootsuite, Later, Metricool, Typefully, Hypefury, Publer, Postiz, Sprout, SocialBee, none), then Plan. Plan is a Stripe Checkout for Socials at $19, with "Start free trial" or "No credit card required" copy only when an offer link was used. The MCP step was moved out of the welcome flow into an in-app card in v2.1.0.
- **After checkout:** Publish page, then connect a channel, choose accounts, then set a weekly posting goal, which auto-generates queue slots. This is a good activation move.
- **In-app:** first-visit tours (publish views, insights filters, MCP prompt), a What's New changelog with reactions, posting streaks (ranked daily), a weekly goal progress bar ("2/5 posts sent this week") and a Discord community widget.
- **Lifecycle analytics:** PostHog events for activation, trial, checkout, lifecycle stages and churn signals. The admin area has risk levels and churn signals.
- **Free tools** (no signup; https://trypost.it/en/tools), 18 in all: caption counter, hashtag generator, image size cheatsheet, engagement-rate calculator, best-time-to-post finder, UTM builder, bold text, font generator, line-break generator, image resizer, YouTube citation generator, YouTube RSS finder, username generator, bio generator, post generator, video hook generator, YouTube title generator and YouTube script generator.
- **SEO pages:** 25 "X vs Y" pages between third-party competitors (https://trypost.it/en/compare), per-network channel pages, AI-agent integration pages (OpenClaw, Hermes, Grok Bot and others), use-case pages (agencies, freelancers, creators, founders), a glossary, a blog and an FAQ. The marketing site is in en, pt-BR and es only.
- **i18n:** the app ships **17 locales** (en plus 16: ar, de, el, es, fr, id, it, ja, ko, nl, pl, pt-BR, ru, tr, uk, zh), translated per module in `lang/*`. AI prompts take the user's or workspace content language. Emails are localized.
- **Other growth levers:** open source, a GitHub star history, a Docker image on GHCR, an affiliate program (Affonso), G2 reviews on the auth screen, and "unlimited accounts and members" as the headline price argument against per-seat competitors.

## 8. Release history highlights (2026)

| Version | Date | Highlights |
|---|---|---|
| v1.0.0 | May 22 | Laravel 13 and Inertia 3 rewrite, MCP and REST create/publish flow, YouTube Analytics, Google and GitHub login, UTM capture |
| v1.0.1 | May 27 | Docker image and self-host compose |
| v1.0.2 | Jun 15 | "Automations" (later removed), aspect ratios |
| v1.0.3 | Jun 17 | Discord channel, RSS/Atom feeds with variables, full per-platform meta parity in the API and MCP |
| v1.0.4 | Jun 22 | AI template gallery, per-workspace pricing and onboarding overhaul, role enforcement, removal of legacy tiers |
| v1.0.5 | Jun 26 | Bluesky video, LinkedIn PDF documents, persona and goal onboarding steps |
| v1.0.6 | Jul 18 | Token-refresh fixes (disconnect pain), more content languages, "no em dashes" prompt rule, brand logo autofill |
| v1.0.7 | Aug 9 | created_via origin tracking, owners can delete workspaces, drafts unscheduled by default |
| v1.0.8 | Aug 27 | Asset Library via API and MCP, ad-click attribution, idempotent IG and TikTok publish resume |
| v1.0.9 | Sep 4 | Workspace webhooks, defusing links in X posts to avoid X's link-post fee, attribution passed to Stripe |
| v1.1.0 | Sep 21 | Automations module removed, Repurpose added, per-workspace billing replaced by Socials and Workspaces plans, localized emails |
| v2.0.0 | Oct 10 | Independent per-channel posts, workspace analytics, media editing, link previews on LinkedIn and FB, separate YouTube Shorts descriptions |
| v2.0.1 | Nov 1 | IG music, collaborators and trial reels, in-app What's New, ChatGPT in-chat sign-in, "previous tool" onboarding step, README rewritten around agents and teams |
| v2.1.0 | Nov 19 | X polls, LinkedIn first comment, deleted-on-network detection and webhooks, note @mentions and reactions |

Priority signals over the year:
1. Agent and MCP-first positioning, with API and MCP parity for every feature.
2. Reliability of publishing and token refresh.
3. Deep per-network features (IG trial reels, polls, PDFs).
4. Pricing simplified twice in 3 months.
5. Attribution and funnel instrumentation.
6. Analytics added late (v2.0).

A built "automations" module was cut, which suggests a lesson: rule builders did not pay off.

---

## 9. What TryPost does well and badly

**Does well**
- One simple, generous pricing axis (workspaces), with everything else unlimited. Easy to explain and hard for per-seat incumbents to match.
- Approval model with two toggles (admin, and direct versus needs-approval) instead of a role matrix.
- The weekly posting goal auto-generates queue slots, so a new channel has a queue at once and activation is fast.
- Strong per-network fidelity: content types, previews, hard limits and an AI target length per network.
- Treating MCP and the API as first-class, with parity tests, OAuth for Claude and ChatGPT, and approval rules applied to agents.
- Analytics that cost little to run: tapered fetch schedules, X-specific sparse reads because of per-read billing, and native posts discovered too.
- Large free-tools and SEO surface, plus 17 app locales.
- Operational polish: deleted-on-network detection, retry status, "post at risk" notifications, and checks on connections before upcoming posts.

**Weak or missing**
- Hard paywall with no free tier and no default trial (trials only via offer links). A card is required at signup.
- No client-facing sharing or approval portal for agencies, even though agencies are the $99 target.
- No analytics for LinkedIn, Telegram, Discord or GBP. No in-app AI reporting (only via your own agent).
- Built-in AI is thin: 4 small agents, no brand voice or memory, no image generation in-app despite the marketing claim, and no per-plan AI quotas, so cost risk is unbounded.
- Best times are static recommended windows, not learned from the account's own engagement data.
- One email per account blocks freelancers who work across several client accounts.
- Pricing churned twice in 2026, and a feature module (automations) was built and then removed.
- Agent-first messaging may confuse non-technical small business users.

## 10. Prioritized feature list for our product (own words)

**MVP**
1. Connect the core networks with robust token refresh and pre-publish connection checks. Start with IG, FB, LinkedIn, X, TikTok, YouTube Shorts, Threads and Bluesky.
2. Composer: write once, override per network, show live previews, enforce hard character and media limits, and support first comment and threads where the network allows.
3. Scheduling: publish now, custom time, and a per-channel queue with weekly slots seeded from a posts-per-week goal asked for at connect time. Drag-and-drop calendar (week and month) plus a list view.
4. Media: upload with chunking and HEIC conversion, crop presets, alt text, video cover, and Unsplash. Add Canva and Drive later.
5. Basic AI: rewrite modes aware of each network's limits, fit-to-limit shortening, and alt text. Meter usage from day one with per-plan credits.
6. Workspaces plus a simple permission model (admin flag, and direct versus needs-approval), with approvals and notes with @mentions.
7. Billing: Stripe Checkout and portal, one clear pricing axis, a **free tier or default trial**, and 402-style gates centralized in one policy.
8. Failure handling: retrying status, readable failure reasons, email notifications.

**Next**
- Analytics with tapered fetching, own-post discovery, period comparison, top posts and CSV export.
- **Learned best times** from the account's own engagement, which TryPost lacks.
- **Client share links and guest approval**, which TryPost lacks.
- Ideas board, RSS-to-idea, template library, labels and signatures.
- Public API, webhooks and an MCP server with OAuth, enforcing the same approval rules.
- Free SEO tools such as caption counter, UTM builder and bio generator, plus comparison pages and i18n.

**Later**
- Repurpose (auto cross-post reels), recurring posts, per-network extras such as polls, trial reels, collaborators and PDF carousels, Google Business and the fediverse networks, an in-app AI analytics report, brand voice memory, AI image generation, and an affiliate program.
- Avoid a generic "automations" rule builder unless users demand it. TryPost built one and removed it.
