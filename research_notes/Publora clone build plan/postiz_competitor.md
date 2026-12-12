# Postiz Competitor Teardown (checked 2026-12-12)

Scope: Postiz (postiz.com, GitHub gitroomhq/postiz-app) as a competitor to a planned Publora-like social scheduling + posting API/MCP product. All pages fetched on 2026-12-12 unless noted. Items marked [UNVERIFIED] come from a single secondary source or conflict with other sources.

## What exactly do Postiz Cloud plans include and cost?

### Takeaway
Four cloud tiers, $29 / $39 / $49 / $99 per month (about 20% off annually: $23 / $31 / $39 / $79), each with a 7-day free trial. Every tier has unlimited posts plus the API, webhooks, MCP and CLI. Tiers differ by channel count (5 / 10 / 30 / 100), team seats (Standard has none) and AI generation quotas. There is no free cloud tier. Self-hosting is free under AGPL-3.0, and Postiz sells paid help getting your own social-app approvals.

### Cited Findings
- Plan table, from postiz.com/pricing on 2026-12-12 — [Postiz pricing](https://postiz.com/pricing):

| Plan | Monthly | Annual (per mo) | Channels | Team members | AI images/mo | AI videos/mo | AI clipping min/mo |
|---|---|---|---|---|---|---|---|
| Standard | $29 | $23 | 5 | none | none | 3 | 60 |
| Team | $39 | $31 | 10 | unlimited | 100 | 10 | 120 |
| Pro | $49 | $39 | 30 | unlimited | 300 | 30 | 300 |
| Ultimate | $99 | $79 | 100 | unlimited | 500 | 60 | 600 |

- Included on every plan: unlimited posts; picture editor; AI copilot; REST API; webhooks; hosted MCP server and CLI; "Smart Agent"; custom integrations; every supported channel; post comments, repeated posts, post delays, cross-posting; internal and global "plugs"; analytics; customer groups; calendar views; RSS auto-posting; posting "sets"; signatures — [Postiz pricing](https://postiz.com/pricing)
- Refunds: up to one month of fees if the last charge was within 120 days. Annual plans are not refundable — [Postiz pricing](https://postiz.com/pricing)
- The pricing FAQ calls self-hosting a "secondary option" and says agent features ship to the hosted platform first. Self-hosted deploy targets listed: AWS, Azure, GCP, Railway, Hetzner, Coolify — [Postiz pricing](https://postiz.com/pricing)
- Paid "app approval" service for self-hosters: Postiz will get your own Facebook, Instagram, Threads and YouTube developer apps approved. The FAQ says these take more than a month and several review rounds, so they cost more. No prices are published — [Postiz pricing](https://postiz.com/pricing)
- Public API rate limit on create-post: 100 requests/hour on cloud, 90/hour self-hosted (changeable with the `API_LIMIT` env var). The limit is per instance and the same on every plan. Several posts can be batched in one request — [Postiz public API docs](https://docs.postiz.com/public-api)
- An AppSumo lifetime deal existed and is now "Sold out." A reviewer mentions a "T3" tier capped at 30 socials. Deal prices are not shown — [AppSumo reviews](https://appsumo.com/products/postiz/reviews/)

### Inferences
- The entry price is $29 with no free tier, so Postiz leaves the "free / developer" low end to the self-hosted repo. A new entrant could take that cloud low end with a free or usage-based API tier.
- Because the API and MCP are on every tier, Postiz charges for channels and AI credits, not for API access. Its 100 req/hour post-creation limit is low for developers building on top of it, which is an opening for an API-first product with higher limits.
- The "app approval" service shows Postiz makes money from the hardest part of self-hosting: getting your own Meta, Google and TikTok apps approved.

### Gaps
- Earlier pricing (2024–2025, e.g. any free tier or lower prices) was not checked. The cited case studies do not describe pricing changes.
- App-approval service prices are not published.
- Whether the AI quotas are hard caps or allow overage purchases was not confirmed.

## Product, platforms, AI features, and how the API/MCP compare to Publora's

### Takeaway
Postiz is an AGPL-3.0 Next.js/NestJS/Prisma/Postgres/Redis/Temporal monorepo. Its docs list about 31–32 providers, and the platform list is wide, including niche channels such as Lemmy, Nostr, Skool, Whop, Kick, Twitch and Listmonk. Its hosted MCP has 22 tools at mcp.postiz.com. They cover integrations, scheduling, analytics, media and AI image/video/clip generation, with OAuth 2.1 dynamic client registration. Publora's 72-tool MCP is about three times larger. Postiz's API surface is shallow: a handful of REST endpoints and a low rate limit. It is built as a scheduler that also has an API, not as API infrastructure.

### Cited Findings
**Repo and stack**
- GitHub on 2026-12-12: 43.6k stars, 8.4k forks, AGPL-3.0, 153 open issues, 71 open PRs — [GitHub repo](https://github.com/gitroomhq/postiz-app)
- Stack: pnpm monorepo; Next.js and NestJS; Prisma/PostgreSQL; Temporal for workflow orchestration (it replaced the older queue); Redis; Resend for email — [GitHub repo](https://github.com/gitroomhq/postiz-app)
- Sponsors in the README: Hostinger (VPS/Docker), Virlo, ChatbotX, RapidProxy. There is also an OpenCollective — [GitHub repo](https://github.com/gitroomhq/postiz-app)
- One case study calls the license "Apache 2.0." That is wrong: the repo shows AGPL-3.0 — [Superframeworks](https://superframeworks.com/case-study/postiz) contradicted by [GitHub repo](https://github.com/gitroomhq/postiz-app)

**Platforms**
- The public API docs say 32 providers but list 31 — [Postiz public API docs](https://docs.postiz.com/public-api):
  - Social: X, LinkedIn, LinkedIn Page, Facebook, Instagram, Instagram Standalone, Warpcast (Farcaster)
  - Video: YouTube, TikTok
  - Community: Reddit, Lemmy, Discord, Slack, Skool, Whop
  - Design: Pinterest, Dribbble
  - Blogging: Medium, Dev.to, Hashnode, WordPress
  - Business: Google My Business, Listmonk (newsletter)
  - Streaming: Twitch
  - No custom settings: Threads, Mastodon, Bluesky, Telegram, Nostr, VK, Kick
- Third-party case study: "30+ supported channels" — [Solo Business Hub](https://www.solobusinesshub.com/success-stories/postiz/)
- Platform requests still open: Pixelfed (#510), Snapchat (#657), webhook-as-provider (#321). Closed requests include PeerTube, YouTube Community posts, Instagram Story with link, LinkedIn mentions, X threads — [GitHub issues by reactions](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+sort%3Areactions-%2B1-desc)

**Post types and features**
- Cross-posting, post comments (first comment), repeated posts, post delays, sets (templates), signatures, RSS auto-posting, "plugs" (auto-actions such as auto-repost or auto-plug at engagement thresholds), customer groups (agency-style client separation), analytics, team collaboration — [Postiz pricing](https://postiz.com/pricing); [GitHub repo](https://github.com/gitroomhq/postiz-app)
- The posts API supports `type` = `now` or `schedule`; the MCP scheduling tool also supports drafts. Each provider takes platform-specific settings through `settings.__type` — [Public API docs](https://docs.postiz.com/public-api); [MCP docs](https://docs.postiz.com/mcp/introduction.md)
- Uploads go through `POST /upload` (multipart). Request bodies are capped at 50 MB (413 above that). Uploads over 1 GB are blocked (open request #1431) — [Public API docs](https://docs.postiz.com/public-api); [GitHub open issues](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+is%3Aopen+sort%3Acomments-desc)

**AI features**
- "Smart Agent" (conversational agent that writes and schedules), AI Copilot, AI image generation, AI video generation, AI video clipping (long YouTube video into captioned vertical clips) — [GitHub repo](https://github.com/gitroomhq/postiz-app); [Postiz pricing](https://postiz.com/pricing)
- MCP tools expose the AI features: `generateImageTool`, `generateVideoOptions`, `videoFunctionTool` (e.g. voices), `generateVideoTool`, `videoStatusTool`, `clippingTool`, `clippingStatusTool` — [MCP docs](https://docs.postiz.com/mcp/introduction.md)
- An AppSumo reviewer disliked in-app promotion of the founder's other product, "Agent Media" — [AppSumo reviews](https://appsumo.com/products/postiz/reviews/)
- Self-hosters' top AI request: env vars for a custom OpenAI base URL and model (#1074, open, 23 comments) — [GitHub issues](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+is%3Aopen+sort%3Acomments-desc)

**Public API**
- Base URL `https://api.postiz.com/public/v1`. Auth: API key, or an OAuth2 token prefixed `pos_`, sent in the `Authorization` header with no `Bearer` prefix. Endpoints named in the docs: `GET /integrations`, `POST /upload`, `POST /posts`, plus DELETE endpoints. Errors: 400/401/403/404/413/429/5xx. Rate limit: 100/hour (cloud) — [Public API docs](https://docs.postiz.com/public-api)
- Also offered: a Node.js SDK, an n8n custom node, a Make.com integration, Zapier compatibility, webhooks — [GitHub repo](https://github.com/gitroomhq/postiz-app)
- Open request for webhooks on post lifecycle events (#1191), which suggests outbound event webhooks are limited — [GitHub open issues](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+is%3Aopen+sort%3Acomments-desc)

**MCP server (official)**
- 22 tools — [MCP docs](https://docs.postiz.com/mcp/introduction.md):
  - Integrations: `integrationList`, `groupList`, `integrationConnectTool`, `integrationSchema`, `triggerTool`
  - Posts: `integrationSchedulePostTool`, `postsListTool`, `postSettingsTool`, `postAttachmentsTool`, `deletePostTool`
  - Analytics: `integrationAnalyticsTool`, `postAnalyticsTool`
  - Media: `mediaListTool`, `uploadFromUrlTool`, `mediaStatusTool`
  - AI generation: `generateImageTool`, `generateVideoOptions`, `videoFunctionTool`, `generateVideoTool`, `videoStatusTool`, `clippingTool`, `clippingStatusTool`
- Endpoints — [MCP docs](https://docs.postiz.com/mcp/introduction.md):
  - `https://mcp.postiz.com/mcp` (Bearer token)
  - `https://mcp.postiz.com/mcp/{apiKey}` (key in the URL)
  - `https://mcp.postiz.com/mcp-oauth-dynamic` ("Sign in with Postiz" OAuth: authorization_code with PKCE S256, scopes `mcp:read` / `mcp:write`, tokens that don't expire, discovery under `/.well-known/`)
  - Transport is streamable HTTP. The OAuth endpoint lacks the `ask_postiz` agent tool. Self-hosted instances expose the same paths.
- Third-party listings give conflicting tool counts (8, 11, 14), probably from older versions. Treat the official 22 as current — [mcpservers.org](https://mcpservers.org/servers/postiz-mcp); [Composio](https://composio.dev/toolkits/postiz_mcp)
- There is also a CLI ("postiz-agent") and a Postiz skill on ClawHub (OpenClaw's skill registry). Connectors are listed for Claude, ChatGPT, Codex, Cursor and OpenClaw — [Superframeworks](https://superframeworks.com/case-study/postiz); [GitHub repo](https://github.com/gitroomhq/postiz-app)

### Inferences
- Compared with Publora (api.publora.com, 72-tool MCP), Postiz's MCP is smaller (22 tools) and grouped by coarse function. It has no comment/inbox tools, no account- or workspace-management tools beyond listing groups, and no webhook management. Its edge is AI content generation inside the MCP (image, video, clipping) and wide platform coverage. A Publora-like entrant should match the zero-setup hosted MCP with OAuth dynamic registration as a baseline (Postiz has it) and compete on depth (comments/replies, inbox, per-platform validation, bulk operations, status webhooks) and API limits.
- "API key in the URL" is convenient but weak on security. A competitor can market a stricter auth model.
- A 50 MB body cap and a 1 GB upload limit make heavy video workflows a weak spot.

### Gaps
- Full endpoint list and pagination of the REST API were not retrieved (only the endpoints named above). Analytics endpoints in the REST API were not confirmed.
- I did not verify Publora's actual tool list. The comparison relies on the brief's "72-tool" figure.
- Details of the n8n node and Make app (which operations they support) were not fetched.
- Which models power Postiz's image and video generation was not found.

## What are the most common GitHub issue complaints?

### Takeaway
Repeated themes:
1. Channel connection and OAuth failures, especially Meta/Instagram, LinkedIn, YouTube token refresh and Mastodon instances.
2. Self-hosting friction: 502s on fresh Docker installs, cookie/domain/HTTPS URL configuration, a 5 GB image, and the Temporal dependency.
3. Platform-compliance problems, such as TikTok's audit rejection.
4. Thin support for self-hosters and, per AppSumo reviewers, for paying users.

Post-failure complaints show up more in reviews than in top-voted issues.

### Cited Findings
- 932 issues match the reactions-sorted search; 153 are open — [Issues by reactions](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+sort%3Areactions-%2B1-desc); [GitHub repo](https://github.com/gitroomhq/postiz-app)
- **Connection and token problems:** #918 "Could not add provider" for Instagram and others (open, 56 comments, the most-commented open issue); #1595 YouTube unable to refresh tokens; #623 Instagram accounts keep getting disconnected; #2350 Instagram can't connect with newly created Meta apps because of Meta's forced "Unified login" (open); #1582 personal LinkedIn OAuth fails on self-hosted (open, 16 comments); #2400 LinkedIn Pages can't connect via the Community Management API (open, Nov 2026); #1054 / #345 Mastodon assumes mastodon.social — [Open issues by comments](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+is%3Aopen+sort%3Acomments-desc); [Issues by reactions](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+sort%3Areactions-%2B1-desc)
- **Login and sessions:** #1053 sign-in problems (20 comments); #1143 domain-based cookies rejected by browsers; #1212 cookies not saved over Tailscale — [Open issues](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+is%3Aopen+sort%3Acomments-desc)
- **Self-hosting and Docker:**
  - #1174 502 Bad Gateway HTML in the signup field on a fresh docker-compose install (37, the top self-host issue)
  - #1222 502 returning HTML
  - #650 Coolify blank page
  - #950 Docker image is 5.24 GB
  - #392 / #1071 can't disable or restrict signups
  - #1124 / #322 S3 and MinIO storage
  - #2035 Temporal worker never retries a failed initial connection and silently stops polling (Sep 2026)
  - Sources: [Issues by reactions](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+sort%3Areactions-%2B1-desc); [Open issues](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+is%3Aopen+sort%3Acomments-desc)
- **Compliance and security:** #1563 TikTok Direct Post audit rejected because the UI doesn't follow TikTok's UX guidelines; #866 a non-admin user can invite an admin (privilege bug, open since Jul 2025); #2036 asks whether Meta can ban accounts used with self-hosted Postiz — [Open issues](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+is%3Aopen+sort%3Acomments-desc)
- **Official troubleshooting docs** acknowledge OAuth "Invalid state" errors on split domains, "Failed to fetch" when the backend can't reach a self-hosted Mastodon or WordPress, and Node heap overflow during `pnpm install` on small VMs. They also say self-host support "is not guaranteed" — [Self-host troubleshooting](https://docs.postiz.com/self-host/troubleshooting.md)
- **Cloudron dropped its Postiz package (Feb–Mar 2026)** because newer versions require temporal-server, which needs its own backup/restore. The maintainer: "pretty clear that upstream is not really intending this to be a production ready selfhosted app" — [Cloudron forum](https://forum.cloudron.io/post/119958)
- **Community write-ups on setup friction:** undocumented env vars; redirect to localhost until MAIN_URL is HTTPS; Temporal and Redis make manual setup "a headache" — [dev.to Tailscale guide](https://dev.to/aryaniyaps/how-i-self-hosted-postiz-with-tailscale-and-the-env-vars-the-docs-dont-tell-you-about-4i8g); [nzian blog](https://www.nzian.xyz/blog/self-hosting-postiz-a-complete-guide-to-running-an-open-source-social-scheduling-platform); [Temporal runbook, dev.to](https://dev.to/klytron/debugging-postiz-temporal-a-production-runbook-for-self-hosted-social-media-orchestration-560f)
- **AppSumo:** 2.2–2.3/5 from 4 reviews.
  - "The founder has disappeared, and support is nonexistent" (Jul 2026, 1 star)
  - Posts intermittently fail with vague errors and tickets go unanswered (Apr 2026, 3 stars)
  - Couldn't get the AI agent to create or schedule posts (May 2026, 1 star)
  - Missing queue, social inbox and per-brand workspaces (Apr 2026, 4 stars; the founder replied that queue exists via time slots and inbox is "coming soon")
  - Source: [AppSumo reviews](https://appsumo.com/products/postiz/reviews/)
- **Trustpilot** is small and mixed: 3.7 from 1 review on the English page, 2.9 from 4 reviews on the German page, including a 1-star review about a LinkedIn connection — [Trustpilot](https://www.trustpilot.com/review/postiz.com) (figures from search snippet) [UNVERIFIED in detail]
- **Early r/selfhosted reception (Aug–Sep 2024)** was positive; Docker Compose "worked out of the box" for one user — [r/selfhosted mirror](https://redlib.ssps.io/r/selfhosted/comments/1f4x806/postiz_opensource_social_media_scheduling_tool)

### Inferences
- The highest-value fix for a competitor is reliable OAuth connection and token refresh for Meta (Instagram/Threads/Facebook), LinkedIn, YouTube and TikTok. That means owning approved apps and having audit-compliant UX, which Postiz's TikTok audit failure shows is not trivial. Add clear error messages for failed posts.
- Support quality on the cloud plan is a visible weakness as volume grows (about 15.9k subscriptions with what appears to be a very small team).

### Gaps
- No direct, recent (late-2026) Reddit threads with first-hand cloud complaints were retrieved. Reddit sentiment comes mostly from 2024 mirrors.
- G2 rating and count were not fetched.
- I could not measure what share of issues are post-failures versus connection failures.

## Team, growth story and revenue (including the ~$447K MRR claim)

### Takeaway
Nevo David (Israeli, ex-Novu growth lead, X handle @wickedguro) started Postiz in early 2024 and open-sourced it in Sept 2024. It is bootstrapped and largely solo.

The ~$447K MRR claim is confirmed and already out of date. Solo Business Hub cites $446,739 MRR on Nov 20, 2026, from TrustMRR. TrustMRR's live page on 2026-12-12 shows $541,822 MRR, 15,859 active subscriptions, $594,681 revenue in the last 30 days and $2.45M all-time revenue (Stripe-verified). The explosive growth (~$17–21K MRR in Jan–Mar 2026 to $500K+ by Dec 2026) coincides with repositioning as the "agentic" social scheduler around OpenClaw, MCP and CLI.

### Cited Findings
- **TrustMRR live page (checked 2026-12-12 08:23):** MRR $541,822; 30-day revenue $594,681; 15,859 active subscriptions; all-time revenue $2,450,230; rank #56; not for sale — [TrustMRR Postiz](https://trustmrr.com/startup/postiz)
- **Solo Business Hub MRR timeline**, early figures from founder disclosures, later ones "Stripe-verified" — [Solo Business Hub](https://www.solobusinesshub.com/success-stories/postiz/):
  - Dec 2024: ~$1.5K
  - Nov 2025: ~$13.5–14K
  - Jan 2026: $17K
  - Mar 2026: $43K
  - Apr 2026: $76.5K
  - Jun 2026: $114K
  - Aug 2026: $170.5K
  - Oct 2026: $324K+
  - Nov 20, 2026: $446,739 (TrustMRR)
- **Superframeworks timeline:** $700 to $14.2K MRR within about a year; $17K from 472 paying subscribers; $21K (Mar 2026), $80K (Apr), $118K (Jun), $145K on Jul 2, 2026 "growing $1K/day" — [Superframeworks](https://superframeworks.com/case-study/postiz); [Superframeworks newsletter](https://superframeworks.beehiiv.com/p/21k-145k-mrr-in-4-months-solo-no-ads)
- **Conflict:** Superframeworks gives $21K for March 2026 and Solo Business Hub gives $43K. The March figure is unresolved [UNVERIFIED].
- **Older TrustMRR snapshot (Jun 6, 2026, via search snippet):** $133K MRR but only 60 active subscriptions [UNVERIFIED; likely a partial Stripe connection or a parsing issue] — [TrustMRR search result](https://trustmrr.com/startup/private-api-saas?metric=mrr)
- **Other claims:** IndieHackers headline "Growing an open-source product to $1.3M ARR in two years," citing ~$113K MRR — [IndieHackers](https://www.indiehackers.com/post/hbMiXIoZsueV9D3L58DP). Stork.ai: "$17K to $143K MRR, the agentic pivot" — [Stork.ai](https://www.stork.ai/blog/17k-to-143k-mrr-the-agentic-pivot). Mixergy interview "Revenue jumped when he sold to AI agents" — [Mixergy](https://mixergy.com/interviews/revenue-jumped-when-he-sold-to-ai-agents/amp/). Nevo's own posts on $700/mo and $14.2K/mo — [dev.to $14.2K](https://dev.to/nevodavid/i-did-it-my-open-source-company-now-makes-142k-monthly-as-a-single-developer-1179); [dev.to $700](https://dev.to/nevodavid/i-am-making-700-monthly-with-my-open-source-scheduling-tool-you-can-do-it-too-33o7)
- **Founder background:** about 7 years as a full-stack engineer at Israeli startups. Joined Novu in 2022 as growth marketer and drove its repo to about 30K stars (Solo Business Hub says "past 20,000"). His prior product, Gitroom (an open-source launch tool plus consulting), had too small a market. He started a scheduler in Jan 2024 and spent $12K on an SEO channel with little traffic before cutting it — [Superframeworks](https://superframeworks.com/case-study/postiz); [Solo Business Hub](https://www.solobusinesshub.com/success-stories/postiz/)
- **Company:** associated with a Hong Kong SAR business registration; bootstrapped, no disclosed funding. Solo Business Hub cautions that "solo" should not be read as a verified zero-employee structure — [Solo Business Hub](https://www.solobusinesshub.com/success-stories/postiz/)

### Inferences
- MRR ($541.8K) / subscriptions (15,859) ≈ $34 per subscription, which fits a mix weighted toward the $29–39 tiers.
- 30-day revenue above MRR suggests annual prepayments are arriving.
- Growth of roughly 25–30x in 2026 points to the agent channel (OpenClaw/MCP users who need "post to social") as the main driver, not classic SMM buyers. That is the same audience a Publora-like API/MCP product targets.

### Gaps
- Profitability, churn, team headcount and infrastructure/AI costs are undisclosed.
- I did not fetch Nevo's X posts directly. The $145K announcement is cited through Superframeworks.

## What GTM worked for Postiz and is replicable?

### Takeaway
Four things worked:
1. Open source used for distribution, with stars as the top of funnel: launch weeks timed for GitHub Trending across HN, Reddit, Dev.to, Medium and Product Hunt.
2. Four Product Hunt #1 launches.
3. Building in public, with revenue posts on dev.to, X and IndieHackers.
4. Above all, in 2026, being the default "post to social" tool for AI agents: an OpenClaw skill on ClawHub, a CLI, a hosted MCP, n8n/Make/Zapier, programmatic agent-by-platform landing pages, and a viral OpenClaw article naming Postiz.

Paid ads and SEO were reportedly cut.

### Cited Findings
- Open-sourced Sept 2024; stars went from 3K to 14K in three months. 32K+ stars and about 6M downloads with a reported $0 ad budget (mid-2026). Launch weeks across HN, Reddit, Dev.to, Medium and Product Hunt were timed to hit GitHub Trending — [Superframeworks](https://superframeworks.com/case-study/postiz)
- 43.6k stars by 2026-12-12 — [GitHub repo](https://github.com/gitroomhq/postiz-app)
- **Agent pivot:** OpenClaw passed 100K stars in early 2026. Postiz rebranded as "the ultimate agentic social media scheduling tool," shipped the postiz-agent CLI and MCP, published a ClawHub skill, and built programmatic landing pages per agent and platform combination. A viral OpenClaw article named Postiz, which drove a signup spike — [Superframeworks](https://superframeworks.com/case-study/postiz)
- **Product Hunt:** #1 Launch of the Day/Week/Month on Nov 20, 2024; Launch of the Day for "Postiz v2" on May 1, 2025; Oct 31, 2025 (666 upvotes, #1 of the day); a May 1, 2026 relaunch (436 upvotes, #1, the 4th launch; per hunted.space, not confirmed on the PH awards page) — [PH awards](https://www.producthunt.com/products/postiz/awards); [hunted.space](https://hunted.space/dashboard/postiz/launches/postiz-2)
- **Content and building in public:** revenue-milestone posts on dev.to; "open source marketing hack" post on HackerNoon; "Nevo's Brain," a free MCP-based marketing knowledge resource (nevo.md) — [dev.to](https://dev.to/nevodavid/you-can-get-your-financial-freedom-with-open-source-in-2025-41i8); [HackerNoon](https://hackernoon.com/this-open-source-marketing-hack-could-set-you-up-for-financial-freedom-in-2025); [Solo Business Hub](https://www.solobusinesshub.com/success-stories/postiz/)
- **Partner distribution:** Hostinger sponsors the repo and offers one-click Postiz VPS installs, as do Railway and ZAP-Hosting — [GitHub repo](https://github.com/gitroomhq/postiz-app); [Hostinger](https://www.hostinger.com/vps/docker/postiz); [Railway](https://railway.com/deploy/postiz-social-scheduler?referralCode=20H68q)
- **Funnel logic:** self-hosters who don't want to run servers or get app approvals convert to cloud — [Superframeworks](https://superframeworks.com/case-study/postiz); [Postiz pricing](https://postiz.com/pricing)

### Inferences
- Replicable for a Publora-like entrant:
  - Be listed everywhere agents look for skills/tools: the MCP registries, ClawHub/OpenClaw skills, Claude/ChatGPT connector directories, n8n community nodes, Zapier/Make apps.
  - Build programmatic SEO pages per agent and platform ("post to LinkedIn from Claude/Cursor/n8n").
  - Do repeated Product Hunt launches on each major release.
  - Post revenue and growth updates publicly; TrustMRR verification is itself a marketing channel.
- Hard to replicate: Nevo's prior open-source star-growth expertise and the 43k-star repo moat. An open-core SDK or an open-source MCP/CLI might get part of the effect without open-sourcing the whole product.

### Gaps
- No data on conversion rates from self-host to cloud, or on the share of signups from agent channels.
- The X/LinkedIn content cadence was not analyzed directly.

## Where is Postiz weak?

### Takeaway
Weak spots a new entrant can target:
- Connection and token reliability for Meta, LinkedIn, YouTube and TikTok, and opaque posting errors
- Support responsiveness
- Low API rate limits (100 posts/hour) and a shallow REST surface
- A small 22-tool MCP with no inbox/comments
- No free cloud tier
- Self-hosting that is difficult and de-prioritized (Temporal, 5 GB images, "secondary option")
- AGPL-3.0, which blocks closed-source embedding
- Missing social inbox and per-brand workspaces
- Large-media limits

### Cited Findings
- Reliability and connection issues are the most-commented open issues (#918, 56 comments; Meta "Unified login" #2350; LinkedIn #1582, #2400; TikTok audit #1563) — [Open issues](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+is%3Aopen+sort%3Acomments-desc)
- Support complaints and intermittent post failures with vague errors — [AppSumo reviews](https://appsumo.com/products/postiz/reviews/)
- The API limit of 100 create-post requests/hour on cloud is the same on every plan — [Public API docs](https://docs.postiz.com/public-api)
- The MCP has 22 tools with no comment/inbox/reply tools — [MCP docs](https://docs.postiz.com/mcp/introduction.md)
- The pricing page calls self-hosting "secondary," and Cloudron dropped the package over Temporal — [Postiz pricing](https://postiz.com/pricing); [Cloudron forum](https://forum.cloudron.io/post/119958)
- Missing social inbox and workspaces; inbox "coming soon" as of Apr 2026 — [AppSumo reviews](https://appsumo.com/products/postiz/reviews/)
- Request bodies capped at 50 MB; uploads over 1 GB blocked — [Public API docs](https://docs.postiz.com/public-api); [Open issues #1431](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+is%3Aopen+sort%3Acomments-desc)
- Privilege bug #866 (a user role can invite an admin) has been open since Jul 2025 — [Open issues](https://github.com/gitroomhq/postiz-app/issues?q=is%3Aissue+is%3Aopen+sort%3Acomments-desc)

### Inferences
- **AGPL-3.0 implications:** anyone who modifies Postiz and offers it over a network must publish the modified source. That deters SaaS builders and agencies from white-labeling or embedding it, so a proprietary or permissively licensed API that developers can embed in their products is differentiated. Conversely, AGPL lets Postiz absorb community contributions while competitors can't easily fork it into closed SaaS.
- **Positioning for a Publora-like entrant:** "the reliable posting API for agents and developers." That means:
  - A free or usage-based developer tier
  - High rate limits and bulk endpoints
  - Per-post status webhooks
  - Detailed error codes
  - Pre-approved platform apps with token-refresh monitoring and alerts
  - A deeper MCP (inbox, comments, analytics, validation)
  - SLAs and responsive support
- Postiz's own momentum in the agent channel ($541K MRR) validates demand while showing that Postiz is the incumbent there. Differentiation has to be concrete (reliability, depth, price per post or channel), not just "has MCP."

### Gaps
- No independent uptime or post-success-rate data for Postiz Cloud exists publicly.
- Feature-level comparisons with Buffer, Hootsuite, Ayrshare and Late/Zernio were not covered here (out of scope).
