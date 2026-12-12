# Publora product teardown (as of 2026-12-12)

## What is Publora and what is its core value prop?

### Takeaway
Publora is a social media scheduler with a REST API and MCP server, now marketed mainly as an "API/MCP-native" publishing layer for AI agents. The web dashboard sits on top as one more client. The pitch: one API key, one POST, 10 networks, and Publora holds the platform app approvals. It launched in June 2025 as a "Google Docs-styled social media scheduler with API access". In June 2026 it relaunched as "A publishing API for agents to post on 10 social platforms."

### Cited Findings
- The H1 reads "The Social Media Scheduler Built for AI Agents." The subhead: schedule posts to 10 platforms from one calendar or with one HTTPS call, 3 accounts free forever. — [publora.com](https://publora.com/)
- Other homepage taglines: "Just Tell Your AI What to Post"; "One POST request to publish everywhere. Cron jobs, CI/CD, scripts"; "10 platforms. One API key. Zero SDKs to install."; "Zero glue code" (MCP section). — [publora.com](https://publora.com/)
- The About page says the API and MCP server are the core product and the dashboard is one more client on top of them. — [publora.com/about](https://publora.com/about)
- Product Hunt tagline: "The social media API for AI agents. MCP-native." The PH description says it gives an agent a full engagement loop of posting, commenting, reacting and @mentioning. — [Product Hunt](https://www.producthunt.com/products/publora/launches/publora-2)
- Launch 1 (June 6, 2025): "Google Docs-styled social media scheduler with API access." Launch 2 (June 10, 2026): "A publishing API for agents to post on 10 social platforms." — [Product Hunt](https://www.producthunt.com/products/publora)
- The /api page claims Publora replaces separate developer apps, app reviews, token-refresh logic, media rules and error formats per network. It says Publora holds the approvals, reports `tokenStatus`, returns one error shape plus `post-logs`, and maintains the integrations. — [publora.com/api](https://publora.com/api)
- Homepage feature list:
  - Individuals: calendar scheduler; "Mind-Blowing Editor" for text, image, video, carousel, story and reel; AI Editor and an AI Idea Generator that "learns from past posts"; platform-specific optimizations; smart validations before posting; email notifications.
  - Agencies: dedicated workspaces and client management.
  - Developers: REST API and MCP server.
  - Also: drafts, re-purposing and recycling of old posts, analytics. — [publora.com](https://publora.com/)
- Seasonal growth hook: a "Year in Review" generator (short video with music for LinkedIn, Instagram and Threads, free until January 15) at stats.publora.com. — [publora.com](https://publora.com/)
- There is a separate agency marketing site at agencies.publora.com. — [publora.com](https://publora.com/)

### Inferences
- The product pivoted from a human-first minimalist scheduler (2025) to agent-first infrastructure (2026). The changelog shows heavy API/MCP investment from July to November 2026.
- Positioning is "Buffer-like scheduler plus Ayrshare-like API at a free/cheap entry point, with MCP as the hook."

### Gaps
- No public demo video transcript was reviewed. Details of the AI Editor and Idea Generator (which model, prompts, limits) were not documented in the sources fetched.

## Supported platforms and post types

### Takeaway
There are 10 publishable networks: Instagram, TikTok, YouTube, Facebook (Pages), Threads, Bluesky, X, Mastodon, LinkedIn and Telegram. Pinterest is "connect-only". Post types are text, image, video, carousel, story, reel and threads (X auto-threads, Threads multi-post chains), plus first comments and LinkedIn reposts. X is paid-only.

### Cited Findings
- The 10 platforms are Instagram, TikTok, YouTube, Facebook, Threads, Bluesky, X (Twitter), Mastodon, LinkedIn and Telegram. Each has a channel page (/instagram, /tiktok, /x, and so on). — [publora.com](https://publora.com/)
- The OpenAPI spec says "Pinterest is connect-only" (it can be connected but not published to). — [openapi.json](https://docs.publora.com/openapi.json)
- Post types are text, image, video, carousel, story and reel. — [publora.com](https://publora.com/)
- Per-platform settings in the API:
  - Instagram: `videoType` (REELS/STORIES), `coverUrl`, `shareToFeed`, `aiGenerated`
  - TikTok: `viewerSetting`, `allowComments`, `allowDuet`, `allowStitch`, `autoAddMusic`, `commercialContent`, `brandOrganic`, `brandedContent`, `aiGenerated`
  - YouTube: `privacy`, `title`, `madeForKids`, `tags`, `categoryId`, `playlist`, `thumbnail`
  - Threads: `replyControl`
  - X: `replyTo`, `quoteTweet`, `aiGenerated`
  - LinkedIn: `repostEnabled`, `repostParentUrn`, `repostVisibility`
  - Telegram: `disableNotification`, `disableWebPagePreview`, `protectContent`
  - — [openapi.json](https://docs.publora.com/openapi.json)
- Threading:
  - Docs include guides on Twitter Threads and Threads Multi-Post. — [llms.txt](https://docs.publora.com/llms.txt)
  - On X, auto-thread parts chain under one another. — [create-post](https://docs.publora.com/raw/endpoints/create-post)
  - Since 2026-09-14, over-limit Threads content is split into a chain instead of being rejected. — [changelog](https://docs.publora.com/raw/changelog)
- First comments: up to 3 ordered first comments, each with `delaySeconds` from 0 to 86,400. They were added for LinkedIn, X, Threads, Bluesky and Mastodon on 2026-09-28/29. — [create-post](https://docs.publora.com/raw/endpoints/create-post), [changelog](https://docs.publora.com/raw/changelog)
- Instagram, TikTok and YouTube require media; posting without it fails with `400 MEDIA_REQUIRED`. — [create-post](https://docs.publora.com/raw/endpoints/create-post)
- Dedicated upload endpoints exist for an Instagram cover and a YouTube thumbnail. — [llms.txt](https://docs.publora.com/llms.txt)
- Telegram private channels have been supported since 2026-09-29. X replies and quote posts have been supported since 2026-08-24. — [changelog](https://docs.publora.com/raw/changelog)
- An optional AI-generated content disclosure flag across platforms was added 2026-11-04. — [changelog](https://docs.publora.com/raw/changelog)

### Inferences
- X is gated to paid plans, probably because X API costs are high for the operator.
- LinkedIn gets the deepest support (comments, reactions, reshares, mentions, analytics). It appears to be the strategic focus, alongside the founder's Co.Actor LinkedIn drafting product.

### Gaps
- Pinterest, Reddit, Google Business Profile and Discord publishing are not supported. Nothing was found on a roadmap for them.

## Pricing: tiers, limits, free tier, annual discounts

### Takeaway
Pricing is per connected account with graduated volume discounts.
- Starter: free (3 accounts, 15 posts a month, 3 pending, 7-day horizon, no X; API and MCP included).
- Pro: $5.99/account/month for accounts 1–5, then $2.99 for 6–20, then $0.99 for 21+. Yearly: $3.99 / $1.99 / $0.66.
- Agency: from $59/month for 10 accounts.
Yearly billing saves "up to 33%".

### Cited Findings
Starter (free forever, no credit card):
- 3 accounts, 15 posts a month, 3 scheduled at a time, scheduling up to 7 days ahead.
- All platforms except X. Video up to 50MB. API and MCP included.
- — [pricing](https://publora.com/pricing)

Pro:
- Shown as $29.95/month for 5 accounts.
- Monthly per-account rates: $5.99 (accounts 1–5), $2.99 (6–20), $0.99 (21+). Examples on the page: 20 accounts = $74.80/month; 100 accounts = $154/month.
- Yearly per-account rates: $3.99, $1.99, $0.66.
- Unlimited posts, X included, video up to 250MB, AI Editor, webhooks, priority support.
- No Pro trial is mentioned.
- — [pricing](https://publora.com/pricing)

Agency:
- $59/month for the first 10 accounts ($47.20 yearly). Accounts 11–50 cost $3.00 each ($2.40 yearly); 51+ cost $1.50 each ($1.20 yearly).
- Isolated client workspaces, unlimited team members, role-based access, one-link client approvals, custom video size, custom feature requests.
- 14-day free trial. Enabled on request.
- — [pricing](https://publora.com/pricing)

Docs quotas:
- Pro has "5,000 monthly posts (fair use)" per connection, with unlimited pending posts and horizon.
- Legacy plans: Pro $5.99/month (or $2.99 yearly) with 100 posts and 100 pending; Premium $9.99/month (or $5.99 yearly) with 500 posts.
- — [rate-limits](https://docs.publora.com/raw/guides/rate-limits)

Billing rules:
- One account means one profile on one platform.
- Plan changes are prorated and take effect immediately.
- Downgrading moves you to Starter and keeps your data.
- 7-day refund on the first payment.
- Enterprise (custom limits, SLA) via support@publora.com.
- Stripe card payments.
- — [pricing](https://publora.com/pricing)

Other:
- A machine-readable price list is offered at /pricing.md. — [publora.com](https://publora.com/)
- Conflicting price figure: the PH launch page says "free and $2.99/account tiers". The current site says Pro starts at $3.99/account billed yearly. The $2.99 figure is likely the old legacy yearly price or the 6–20 tier rate. — [Product Hunt](https://www.producthunt.com/products/publora/launches/publora-2) vs [pricing](https://publora.com/pricing)
- An affiliate program exists at /affiliate. — [publora.com](https://publora.com/)

### Inferences
- The graduated per-account pricing undercuts Ayrshare-style API pricing heavily at scale ($0.99 or $0.66 per account for 21+). This targets agencies and SaaS builders who manage many accounts.

### Gaps
- Affiliate commission terms were not fetched.
- The Agency workspace count is not stated.

## Developer API, MCP, integrations and SDKs

### Takeaway
The REST API at `https://api.publora.com/api/v1` uses `x-publora-key` auth. A separate Company (Agency) API adds a workspace header and idempotency.

The MCP server is Streamable HTTP at `https://mcp.publora.com` with Bearer auth and OAuth for clients. It exposes 72 tools: 20 personal and 52 agency.

Webhooks are HMAC-SHA256 signed. No per-minute rate limit is enforced yet. There are no official SDKs; the docs give code samples instead. Native Zapier, n8n, Make, IFTTT, Activepieces and Notion integrations exist, plus editor plugins and a GitHub Action.

### Cited Findings

Docs platform and base settings:
- The docs live at https://docs.publora.com. They expose /llms.txt, /llms-full.txt, raw markdown pages (/raw/...) and /openapi.json. A mirror repo exists at github.com/publora/publora-api-docs (55 stars), described as "For Context7". — [llms.txt](https://docs.publora.com/llms.txt), [GitHub API](https://api.github.com/orgs/publora/repos)
- Base URL: `https://api.publora.com/api/v1`.
- REST auth: `x-publora-key` header. Keys look like `sk_timestamp.hexstring` and are created in Settings > API Keys.
- Company API: `https://api.publora.com/api/v1/company`. It also requires `X-Publora-Workspace-Id` and an `Idempotency-Key` on commands.
- — [llms.txt](https://docs.publora.com/llms.txt), [openapi.json](https://docs.publora.com/openapi.json)

Endpoints (personal API):
- create-post, get-post, update-post, delete-post, list-posts
- upload-media (get-upload-url presigned), attach-media
- upload-instagram-cover, upload-youtube-thumbnail
- platform-connections, platform-limits, account-context
- Mastodon/Bluesky statistics
- LinkedIn statistics, reactions, followers, profile-summary, comments, reshare, mentionables
- post-logs, test-connection, webhooks
- — [llms.txt](https://docs.publora.com/llms.txt)

`POST /create-post` request fields:
- `content`
- `platforms[]`: connection IDs of the form `<platform>-<id>`, e.g. `twitter-123`, `bluesky-did:plc:...`
- `scheduledTime`: ISO UTC; omit it to save a draft
- `publishNow`
- `platformSettings`: unknown keys return 400
- `firstComments[]`: up to 3
- `mediaUrls[]`: up to 10 public URLs; ingestion limited to 60 URLs an hour

`POST /create-post` behavior:
- Returns 200 with `{success, postGroupId, scheduledTime, warnings?}`.
- An optional `Idempotency-Key` prevents duplicate posts.
- Plan-limit errors return 403: `POST_LIMIT_REACHED`, `SCHEDULED_POST_LIMIT_REACHED`, `SCHEDULE_HORIZON_REACHED`, `CONNECTIONS_OVER_LIMIT`, `PLATFORM_NOT_AVAILABLE`.
- Attaching media to a scheduled post demotes it to a draft.
- — [create-post](https://docs.publora.com/raw/endpoints/create-post)
- Idempotency keys replay responses for 24 hours. — [publora.com/api](https://publora.com/api)

Media:
- Two-step reserve, then a presigned upload, then a "complete" call.
- Limits on the Company API: 100 MiB for images/docs, 512 MiB for video.
- — [openapi.json](https://docs.publora.com/openapi.json)

Errors:
- Envelope: `{success:false, code, message}`.
- Validation codes include `CONTENT_TOO_LONG`, `MEDIA_REQUIRED`, `MEDIA_NOT_READY`, `PLATFORM_SETTING_REQUIRED` and `X_REPLY_NOT_AUTHORIZED`.
- A billing error returns 402 `COMPANY_BILLING_REQUIRED`.
- — [openapi.json](https://docs.publora.com/openapi.json)

Rate limits:
- "Per-request API rate limiting (requests per minute) is planned but not enforced."
- The only enforced limits are plan quotas, 60 media-URL ingests an hour (429 with `Retry-After`), and auth-failure throttling.
- There are no `X-RateLimit-*` headers.
- Platform-side rate-limit failures are not retried automatically.
- — [rate-limits](https://docs.publora.com/raw/guides/rate-limits), [openapi.json](https://docs.publora.com/openapi.json)

Webhooks:
- Endpoints: `GET`/`POST /webhooks`, `PATCH`/`DELETE /webhooks/:id`, `POST /webhooks/:id/regenerate-secret`. Maximum 10 per user.
- Events: `post.scheduled`, `post.published`, `post.failed`, `post.demoted`. `token.expiring` can be selected but is not dispatched.
- Envelope: `{version:"1", event, timestamp, data}`.
- Signing: `X-Publora-Signature` carries an HMAC-SHA256 hex digest of the raw body.
- Delivery: 10-second timeout, a single attempt with no retries, auto-disabled after 5 consecutive failures.
- — [webhooks](https://docs.publora.com/raw/endpoints/webhooks)
- Webhooks are a Pro feature. — [pricing](https://publora.com/pricing), [publora.com/api](https://publora.com/api)
- Agency webhooks add an `approval.decided` event. — [changelog](https://docs.publora.com/raw/changelog)

MCP server:
- Streamable HTTP at `https://mcp.publora.com`, with `Authorization: Bearer sk_...`. — [tools-reference](https://docs.publora.com/raw/mcp/tools-reference)
- MCP OAuth consent was simplified on 2026-08-03; each client registration gets its own API key. — [changelog](https://docs.publora.com/raw/changelog)
- 72 tools in total.
  - 20 personal tools: list/create/get/update/delete post, media upload and attach tools, `account_context`, `list_connections`, Mastodon/Bluesky stats, and LinkedIn reaction, comment, reshare and mentionables tools.
  - 52 company tools: workspaces, team/invites/roles, ownership transfer, connection links, the calendar, the draft → approve → schedule flow, client approvals, webhooks, and the audit log.
  - LinkedIn feed-read tools are disabled until LinkedIn grants `r_member_social`.
  - — [tools-reference](https://docs.publora.com/raw/mcp/tools-reference)
- The MCP is also an open-source repo, github.com/publora/mcp-server (JavaScript). — [GitHub API](https://api.github.com/orgs/publora/repos)
- MCP client guides cover Claude, Cursor, Grok Bot, Manus and OpenClaw. — [llms.txt](https://docs.publora.com/llms.txt)
- The homepage lists Claude Code, Codex, OpenClaw, Cursor, Make, n8n, PAI, Manus, Devin, Cline, Goose and Zapier. — [publora.com](https://publora.com/)
- A ChatGPT file-attachment tool exists, as does an MCP "editor handoff link" for agents that can't upload files (2026-11-19). — [changelog](https://docs.publora.com/raw/changelog)

Agent skills:
- github.com/publora/skills offers 9 SKILL.md files under MIT, installed with `npx skills add publora/skills`. It has 77 stars, the most of any repo in the org. — [GitHub API](https://api.github.com/orgs/publora/repos)

No-code integrations:
- Docs guides: Zapier, Make, n8n and Kit. — [llms.txt](https://docs.publora.com/llms.txt)
- Zapier: a native app launched in beta on 2026-08-27 (v1.2.0) and left beta in v1.3.0 on 2026-11-11 with triggers and LinkedIn actions. — [changelog](https://docs.publora.com/raw/changelog)
- n8n: an official community node at github.com/publora/n8n-nodes-publora (TypeScript, created 2026-10-20). — [GitHub API](https://api.github.com/orgs/publora/repos)
- Also: IFTTT ("Queue a Publora post from a webhook request"), [IFTTT](https://ifttt.com/publora/actions/schedule_post); Notion connections listing, [Notion](https://www.notion.com/connections/publora); a Jentic API listing, [Jentic](https://jentic.com/apis/publora.com/publora); a Nango integration doc, [Nango](https://nango.dev/docs/api-integrations/publora.md); and an Activepieces fork, [GitHub API](https://api.github.com/orgs/publora/repos).

Editor plugins and CI:
- Plugins for Obsidian, Logseq, VS Code, Sublime Text and Cursor.
- publora-action, a GitHub Action ("Social posts as code. Write them in a pull request, merge to main", created 2026-12-04).
- A blog post covers posting from JetBrains IDEs.
- — [GitHub API](https://api.github.com/orgs/publora/repos), [publora.com](https://publora.com/)

SDKs:
- None. The homepage pitch is "Zero SDKs to install."
- The docs have code samples for JS, TS, Python (including bulk CSV import), PHP, Ruby, Go and cURL, plus framework guides for Next.js, Laravel and Django.
- — [publora.com](https://publora.com/), [llms.txt](https://docs.publora.com/llms.txt)

Changelog highlights:
- The public changelog starts 2026-07-15 with a "correctness release".
- 2026-10-02: Publish Now.
- 2026-10-15: post logs retained for 90 days.
- 2026-10-23: Company MCP split into separate tools (breaking).
- 2026-11-06: OpenAPI covers the Agency flow.
- 2026-11-16: TikTok comments default to off.
- — [changelog](https://docs.publora.com/raw/changelog)

### Inferences
- The developer experience is LLM-first: llms.txt, raw markdown pages, a Context7 mirror, Skills and MCP. Distribution relies on being discoverable by coding agents.
- Weaknesses a competitor could exploit: webhooks have no retry, there is no enforced per-minute rate limit (so behavior under load is unclear), there are no official typed SDKs, and `token.expiring` is not dispatched.
- The Company/Agency API (idempotency, approvals, audit log, roles) is notably more mature, which suggests agencies are the monetization focus.

### Gaps
- The full OpenAPI `paths` section was not read (the spec is 390K characters). Exact HTTP methods for every endpoint beyond create-post and webhooks were not verified.
- MCP session limits are referenced but not quantified.

## Users, reviews and traction

### Takeaway
Social proof is modest but real. The site claims "2,200+ active users". G2 reviews are few. On Product Hunt, the June 10, 2026 launch was #1 Product of the Day and #2 of the Week, and the page has 1.4K followers. I found no Reddit discussion. Feedback is positive but thin; the one complaint found was the lack of thread support (pre-2026).

### Cited Findings
- The homepage claims "2,200+ people actively using Publora", a G2 rating of 4.8 from 14 verified reviews, and a Product Hunt top-post badge. — [publora.com](https://publora.com/)
- An older search snippet of the G2 page showed 3 reviews averaging 5.0. G2 noted there were not enough reviews for buying insight. One reviewer uses it daily for X and Bluesky and praised its content-structuring guidelines; one wished it supported threads. This conflicts with the homepage's "14 reviews", probably because the snapshot is older. The G2 page returned 403 to direct fetch, so it was not verified. — [G2](https://www.g2.com/products/publora/reviews)
- Product Hunt:
  - June 10, 2026 launch: #1 Product of the Day, #2 of the Week. The page shows the unlabeled numbers 114 and 631.
  - June 6, 2025 launch: shows 12 and 123.
  - 1.4K followers. 0 PH reviews.
  - — [Product Hunt](https://www.producthunt.com/products/publora)
- Self-promotion posts on PH: "Publora: social scheduling built API-first" and "What's new in Publora since launch: now an API/MCP-native publishing tool". — [PH post](https://www.producthunt.com/p/self-promotion/publora-social-scheduling-built-api-first), [PH post 2](https://www.producthunt.com/p/self-promotion/what-s-new-in-publora-since-launch-now-an-api-mcp-native-publishing-tool-2)
- Other listings: Microlaunch, SaaSHub, GetApp, ship.producthunt and a dev.to org. — [microlaunch](https://microlaunch.net/p/publora), [SaaSHub](https://www.saashub.com/publora), [GetApp](https://www.getapp.com/all-software/a/publora/), [dev.to](https://dev.to/publora)
- Named testimonials on the homepage come from a fitness coach, an agentic-AI consultant, a real estate agent, a finance lead, CTOs and a construction director. A "Wall of Love" links to X posts from February 2025 (e.g. x.com/npv256/status/1889183252176339139) and a Threads post. — [publora.com](https://publora.com/)
- GitHub stars are low: skills 77, api-docs 55, mcp-server 6, others 0. — [GitHub API](https://api.github.com/orgs/publora/repos)
- Community and support: Discord (discord.gg/KYZGsH7Mfb), a feature board on insigh.to (insigh.to/b/publoracom) and support@publora.com. — [publora.com](https://publora.com/)

### Inferences
- The user base is mostly solo creators and consultants (LinkedIn-heavy) plus agent and automation builders. The X testimonials from February 2025 suggest the product existed in early access before the June 2025 PH launch.

### Gaps
- No Reddit or Hacker News threads were found. No Trustpilot page was found.
- Revenue, MRR and funding are not disclosed.
- Which PH figure is upvotes and which is comments is unknown.

## Company info, launch date and tech hints

### Takeaway
Publora is operated by Creative Content Crafts Inc., a Delaware corporation whose terms are governed by Florida law (Palm Beach County venue). It was founded by Serge Bulaev, whose AI studio also makes Co.Actor, a LinkedIn and social drafting tool; Jane Ivanova is CEO. First launched on Product Hunt on June 6, 2025, and relaunched June 10, 2026. The site runs on Next.js with Tailwind behind Cloudflare; the docs are also Next.js.

### Cited Findings
- Legal entity: Creative Content Crafts Inc., a Delaware corporation, at 2093 Philadelphia Pike #6050, Claymont, DE 19703 (a registered-agent style address). — [terms](https://publora.com/terms)
- Florida law governs; the venue is Palm Beach County. The terms are effective 2026-11-18. — [terms](https://publora.com/terms)
- Notable terms: actions taken through MCP or agents are the user's own responsibility; AI output must be reviewed before publishing; minimum age 18; reselling only as the plan permits. — [terms](https://publora.com/terms)
- Founder: Serge Bulaev (page at /serge-bulaev; testimonials reference @sev_tinker). CEO: Jane Ivanova (14 years in PR for digital and tech companies). — [about](https://publora.com/about), [publora.com](https://publora.com/)
- The PH forum posts are by "Eugenia Ivanova", signed "Jane here from the Publora team". — [Product Hunt](https://www.producthunt.com/products/publora)
- Publora is built by Creative Content Crafts (cccrafts.ai), which also makes Co.Actor (co.actor). The footer reads "Powered by Co.Actor Scale". — [about](https://publora.com/about)
- Legal pages: /terms, /privacy, /subprocessors and /dpa. — [publora.com](https://publora.com/)
- Tech stack: response headers on publora.com show `x-nextjs-cache`, `x-nextjs-prerender` and Cloudflare (`Server: cloudflare`); the HTML includes `_next/static` and Tailwind. docs.publora.com returns `x-powered-by: Next.js` behind Cloudflare. — direct HTTP inspection of https://publora.com/ and https://docs.publora.com/ on 2026-12-12
- The API returns MongoDB-style 24-hex IDs (e.g. `postGroupId: "507f1f77bcf86cd799439011"`; the workspace ID is a 24-character hex). Media goes through a presigned-URL upload flow. — [create-post](https://docs.publora.com/raw/endpoints/create-post), [openapi.json](https://docs.publora.com/openapi.json)
- GitHub org repos date from 2026-02-16 onward. — [GitHub API](https://api.github.com/orgs/publora/repos)
- SEO and content plays:
  - Compare pages: /buffer-alternatives, /hootsuite-alternative, /later-alternatives, /sprout-social-alternatives
  - A free-tools hub (/tools)
  - A "2026 social media scheduling study" (/research/social-media-scheduling-study-2026)
  - Blog posts such as /blog/linkedin-mcp
  - — [publora.com](https://publora.com/)

### Inferences
- The backend is likely Node.js with MongoDB, based on the ObjectId-format IDs, the JS MCP server and Next.js. This is not confirmed.
- "Jane Ivanova" and "Eugenia Ivanova" are likely the same person (an anglicized name). This is unverified.
- The Delaware entity with a Florida venue suggests a US-incorporated founder or entity; actual team location is unknown.

### Gaps
- Exact founding year, team size and HQ location were not found.
- The founder page was not fetched in detail.

## Differentiation vs Buffer, Ayrshare, Postiz and upload-post

### Takeaway
Publora's site explicitly compares itself only with consumer schedulers (Buffer, Hootsuite, Later, Sprout Social) through SEO pages. It does not name API competitors. Its differentiators:
- API and MCP included on the free plan.
- MCP-native, with 72 tools including agency approval flows.
- LinkedIn engagement actions (comment, react, reshare, mention).
- Very low graduated per-account pricing.
- Publora holds the platform approvals, so users don't create developer apps.
- Developer touchpoints everywhere (Skills, editor plugins, a GitHub Action, Zapier, n8n).

### Cited Findings
- The /api page compares Publora only against "direct integration" with networks, not against named API vendors. — [publora.com/api](https://publora.com/api)
- API and MCP are included on every plan, including free; graduated pricing starts at $5.99, or $3.99/account yearly. — [publora.com/api](https://publora.com/api), [about](https://publora.com/about)
- Accounts connect via OAuth in the dashboard only, not via the API. Agencies send clients a private "connection link" (generate, rotate and revoke tools). — [publora.com/api](https://publora.com/api), [tools-reference](https://docs.publora.com/raw/mcp/tools-reference)
- Onboarding:
  1. Sign up free (no card).
  2. Connect social accounts via OAuth in the dashboard.
  3. Create an API key.
  4. `GET /platform-connections` to get connection IDs.
  5. `POST /create-post`.
  — [publora.com/api](https://publora.com/api)
- Agency differentiators: isolated client workspaces, unlimited team members, role-based access, one-link client approvals (clients can decline; `approval.decided` webhook), and an audit log. — [pricing](https://publora.com/pricing), [changelog](https://docs.publora.com/raw/changelog), [tools-reference](https://docs.publora.com/raw/mcp/tools-reference)

### Inferences
- Compared with Ayrshare: Publora is far cheaper at low volume (free API tier) and MCP-first. It covers fewer networks (no Pinterest publishing, Reddit or Google Business), its webhooks are less reliable (no retries), and it has no SDKs.
- Compared with Postiz (open-source): Publora is hosted-only, with no self-host option found.
- Compared with Buffer: Publora is more developer- and agent-oriented, with a dashboard that is lighter by design.
- Compared with upload-post: both target API users. Publora adds LinkedIn engagement and an agency approval layer.
- These comparisons are my synthesis, not claims from the sources.

### Gaps
- No third-party head-to-head comparisons of Publora with Ayrshare, Postiz or upload-post were found.
- No competitor prices were gathered in this research. Those are out of scope and assumed to be covered by other researchers.
