# Competitive Landscape: Social Media Scheduling / Multi-Platform Posting Tools and APIs (as comparable to Publora)

Research date: 2026-12-12. Unless noted, pricing was read from the cited page on this date or comes from the dated third-party check noted inline. Many comparison pages are written by competing vendors, so treat their claims about rivals as marketing until checked on the rival's own page.

## Baseline: Publora itself (the product being cloned)

### Takeaway
Publora is a low-cost, per-account-priced scheduler plus REST API plus hosted MCP server, positioned as "the social media scheduler built for AI agents," covering 10 platforms, with a free tier and graduated per-account pricing down to $0.99/account.

### Cited Findings
- Tagline: "The Social Media Scheduler Built for AI Agents"; 10 platforms: Instagram, TikTok, YouTube, Facebook, Threads, Bluesky, X, Mastodon, LinkedIn, Telegram — [Publora](https://publora.com/)
- Starter (free): 3 accounts, 15 posts/month, 3 scheduled posts at a time, 7-day scheduling horizon, all platforms except X, 50MB video, API and MCP included — [Publora](https://publora.com/)
- Pro: $29.95/mo for 5 accounts; graduated per-account: accounts 1-5 $5.99, 6-20 $2.99, 21+ $0.99 (20 accounts = $74.80/mo; 100 accounts = $154/mo); unlimited posts, X included, webhooks, AI Editor — [Publora](https://publora.com/)
- Agency: from $59/mo with 10 accounts, isolated client workspaces, unlimited team members, one-link client approvals, 14-day trial; yearly billing saves up to 33% (from $3.99/account/mo yearly) — [Publora](https://publora.com/)
- Hosted MCP at mcp.publora.com: 20 personal tools + 52 agency tools (72 total); listed integrations n8n, Make, Zapier, plus agent platforms (Devin, Cline, Goose) — [Publora](https://publora.com/)
- Traction claims: "2,200+ people actively using Publora," G2 4.8 from 14 reviews — [Publora](https://publora.com/)

### Inferences
- Publora's pricing shape (graduated per-account, first accounts expensive, volume cheap) is nearly identical to Zernio (Late)'s ladder; the two are direct competitors for the same agent/dev + small-agency buyer.

### Gaps
- Publora's revenue and founding date not researched.

## Consumer/SMB schedulers: Buffer, Hootsuite, Later, Typefully, Hypefury, Publer, Metricool, SocialBee, Vista Social — pricing and key features

### Takeaway
Incumbent SMB tools price per channel (~$5-6/channel), per flat bundle (~$25-30 for ~5 profiles), or per seat (Hootsuite ~$99/user). They bundle analytics, inbox, AI writing and collaboration; none is API-first, though Buffer now ships an MCP server. X-only/X-first tools (Typefully, Hypefury) are diverging after X API cost changes.

### Cited Findings
- Buffer: free tier 3 channels (10 scheduled posts per channel); paid ~$5-6/channel/mo (sources disagree on $5 vs $6) — [Stork.ai roundup](https://www.stork.ai/blog/hootsuite-buffer-alternatives-2026); [Upload-Post comparison, read 2026-11-29](https://www.upload-post.com/pricing-comparison) lists $6/channel ($5 yearly), free API up to 3,000 requests per 30 days
- Buffer has a first-party MCP server, reported to have entered public beta March 2026, built on its GraphQL API (create/edit/delete scheduled posts and drafts, pull metrics) — [SocialPilot MCP roundup](https://www.socialpilot.co/insights/best-social-media-mcp-servers) (competitor-authored)
- Buffer scale: FY2025 revenue $22.462M (+31% YoY) — [Buffer Dec 2025 shareholder update](https://buffer.com/shareholders/december-2025); ARR reported ~$29M Nov 2026 with ~85,000 paying customers — [ARR.club](https://www.arr.club/buffer/buffer-arr-hit-29m-with-85000-paying-customers); Sacra estimate $26.3M ARR, 80,548 paying customers, $27.22 ARPU (Aug 2026) — [Sacra](https://sacra.com/research/buffer). Official live figure: [buffer.com/open](https://buffer.com/open)
- Hootsuite: entry ~$99/user/mo for 10 social accounts; no free plan — [Stork.ai](https://www.stork.ai/blog/hootsuite-buffer-alternatives-2026); [Superframeworks](https://superframeworks.com/articles/best-social-media-scheduling-tools)
- Later: Starter $25/mo ($18.75/mo annual), no free plan, 14-day trial — [Stork.ai](https://www.stork.ai/blog/best-social-media-schedulers-2026)
- Publer: free tier 3 accounts; Professional ~$5/mo + ~$4/additional account — [DMIQ cheapest scheduler](https://www.dmiq.site/cheapest-social-media-scheduler)
- Metricool: free tier (excludes LinkedIn and X), Starter ~$25/mo — [Upload-Post best schedulers](https://www.upload-post.com/best-social-media-schedulers/)
- SocialBee: Bootstrap $29/mo monthly ($24 annual), 5 profiles, no free plan — [Superframeworks](https://superframeworks.com/articles/best-social-media-scheduling-tools)
- Vista Social: agency-focused; Professional ~$79/mo annual ($99 monthly), 15 profiles, 13 networks — [Stork.ai](https://www.stork.ai/blog/best-social-media-schedulers-2026) (sources inconsistent on entry price)
- Typefully: free plan, Creator ~$19/mo, Team ~$39/mo; Starter price disputed ($8 vs $12.50); keeps X support — [SocialRails Typefully pricing](https://socialrails.com/blog/typefully-pricing); [Quasa](https://quasa.io/stories/typefully-keeps-x-support-while-hypefury-pivots-to-visual-networks)
- Hypefury: entry $19-29/mo (sources conflict); Hypefury's FAQ reportedly says "Hypefury no longer supports X"; now Bluesky, Threads, LinkedIn, Instagram, TikTok, Mastodon — [WeAreFounders](https://www.wearefounders.uk/hypefury-vs-typefully-2026-which-x-tool-is-worth-paying-for/); [Quasa](https://quasa.io/stories/typefully-keeps-x-support-while-hypefury-pivots-to-visual-networks)
- Other cheap SMB tools reviewers switch to: Social Champ (~$26/mo annual, 2 users, 12 channels), SocialBu — [G2/Capterra review aggregation via search](https://www.capterra.com/p/168903/SocialChamp/reviews/?page=3)
- Post Bridge: $39/mo for 15 accounts, Operator $99/mo up to 99 accounts, 7-day trial; Blotato: $29/mo for 5 accounts, Team $97/mo up to 50 accounts, extra accounts $2-5 — [Upload-Post comparison, read 2026-11-29](https://www.upload-post.com/pricing-comparison)

### Inferences
- Per-channel pricing ($5-6/channel) is the dominant SMB anchor; Publora's $5.99 for accounts 1-5 matches it, then undercuts at volume ($2.99 / $0.99).
- X API costs are reshaping the creator niche: X-centric tools either pass through costs or drop X; gating X to paid plans (as Publora does) is a common response.

### Gaps
- Most SMB prices above come from 2026 third-party roundups, not direct vendor-page fetches (tool budget). Hootsuite, Later, Metricool, SocialBee, Vista Social, Publer should be verified directly.
- Hootsuite/Later/Sprout revenue figures not collected.

## Posting APIs for developers: Ayrshare, upload-post.com, Late/Zernio, Outstand, Bundle.social, Postproxy, etc.

### Takeaway
The developer API segment has split into three pricing models: (1) per-profile premium (Ayrshare, $149+/mo), (2) graduated per-account ladders (Zernio/Late, Publora, Postproxy) at $1-6/account, and (3) per-post usage with unlimited accounts (bundle.social, Outstand). Prices have collapsed from Ayrshare's level to ~$17-24 entry, and all challengers market to AI agents (MCP, n8n).

### Cited Findings
- **Ayrshare**: priced per active social profile (one customer's bundle of networks = one profile); Premium $149/mo (1 profile), Launch $299/mo (up to 10 profiles), Business $599/mo (30 profiles), Enterprise volume from ~300 profiles; per-profile rate falls from $7.99 to $1.99 (annual, >500 profiles); unlimited API calls/posts; 28-day Launch trial — [Ayrshare pricing](https://www.ayrshare.com/pricing); [Ayrshare pricing.md](https://www.ayrshare.com/pricing.md); [Upload-Post Ayrshare pricing check, 2026-09-29](https://www.upload-post.com/ayrshare-pricing/)
- Ayrshare offers a hosted MCP server (Streamable HTTP, stateless, 27 social tools) usable from n8n's built-in MCP Client Tool node, plus an n8n guide — [Ayrshare MCP n8n docs](https://www.ayrshare.com/docs/additional/mcp-n8n); [Ayrshare n8n docs](https://www.ayrshare.com/docs/packages-guides/n8n)
- **Upload-Post**: Free $0 (2 profiles, 10 uploads/mo, no TikTok); Basic $24 ($16 annual) 5 profiles unlimited uploads; Professional $50 ($33) 25 profiles; Advanced $147 ($118) 75 profiles; Business $438 ($350) 225 profiles; "profile" = a set of up to 22 networks; white-label connect flow from Professional; AI Shorts video analyses included; 22 networks — [Upload-Post pricing comparison, page updated Dec 2026](https://www.upload-post.com/pricing-comparison)
- Upload-Post includes REST API (`Authorization: Apikey`), Python and JS SDKs, n8n and Make integrations, open-source MCP server on every plan — [Upload-Post pricing.md](https://www.upload-post.com/pricing.md)
- Upload-Post's agency cost example (40 accounts = 10 clients x 4 networks): Upload-Post $50, Post Bridge $99, Blotato $97, Zernio $138, Buffer $165, Ayrshare $299 — [Upload-Post pricing comparison](https://www.upload-post.com/pricing-comparison) (vendor-authored; favors its "profile = bundle" definition)
- **Late, now Zernio**: getlate.dev/pricing 301-redirects to zernio.com/pricing (observed 2026-12-12). Usage-based, all features on all accounts: accounts 1-2 free, 3-10 $6/account, 11-100 $3, 101+ $1, no cap (10 = $48, 20 = $78, 100 = $318, 1,000 = $1,218/mo); unlimited posts; analytics included; inbox (comments free, first 10,000 DMs free then $1/10k); metered extras (ads, website events, automation runs, phone/SMS/WhatsApp); n8n/Make/Zapier; enterprise from 2,000 accounts — [Zernio pricing](https://zernio.com/pricing)
- Earlier Late plan structure (Free 2 profiles/20 posts, Build ~$13-19/mo, Accelerate $33-41 for 50 profiles, 13 platforms) is now superseded — [Late changelog](https://getlate.dev/changelog/simplified-pricing-plans-for-late-api-users); [Late social media API page](https://getlate.dev/social-media-api)
- **bundle.social** (page updated 2026-07-30): Free 20 posts/mo, 3 teams; Pro $100/mo ($90 annual) 10,000 posts; Business $400/mo ($360) 100,000 posts; Enterprise custom; unlimited connected accounts on paid plans; 15 networks (TikTok, YouTube, IG, FB, X, Threads, LinkedIn, Pinterest, Reddit, Mastodon, Discord, Slack, Bluesky, Google Business Profile, Snapchat); X passed through at cost from prepaid credit ($0.015/post, $0.20 with link) from Aug 16, 2026 — [bundle.social pricing.md](https://bundle.social/pricing.md)
- **Outstand**: usage-based, no free tier, $19/mo for 3,000 posts then $0.007/post to 10k and $0.005 beyond; 12 platforms incl. Vimeo and Reddit; MCP server with 28 tools — [Postproxy vs Outstand (competitor-authored)](https://postproxy.dev/compare/outstand/); [bundle.social vs Outstand](https://bundle.social/outstand-alternative)
- **Postproxy**: Free 10 posts/mo; Agentic $17/mo unlimited posts across 5 profiles, priced per profile; platforms IG, TikTok, LinkedIn, X, YouTube, FB, Threads, Bluesky, Pinterest, Telegram, Google Business; DMs incl. WhatsApp; one-click Claude/ChatGPT MCP connectors via sign-in (not API key), listed in Claude directory and MCP registry; 7 typed SDKs; native n8n node; queue with timeslots, jitter, priority; per-platform failure state machine — [Postproxy vs Outstand](https://postproxy.dev/compare/outstand/); bundle.social cites 100 profiles at $207/mo on Postproxy — [bundle.social vs Postproxy](https://bundle.social/postproxy-alternative)
- Blotato: $29/mo for 5 accounts; positioned as AI-content + publishing for creators/automators — [Upload-Post comparison](https://www.upload-post.com/pricing-comparison)

### Inferences
- Price floor for API posting is now ~$1/account/mo at scale (Zernio, Publora $0.99, Upload-Post Business $1 add-on) or ~$0.005-0.01/post (Outstand, bundle.social). Competing on price alone is a race to the bottom; Ayrshare's premium survives on trust/longevity and enterprise.
- Common API design patterns: single POST with platform array, bearer/API-key auth, webhooks for status, hosted OAuth "connect" links (often white-labelable) so a SaaS's end users connect their own accounts, X costs passed through.
- Differentiators being sold now: number of networks (Upload-Post 22, bundle.social 15, Zernio many incl. WordPress/Shopify), inbox/DMs, analytics, reliability features (queues, retries, failure states), SDK breadth, and agent connectivity.

### Gaps
- Did not fetch Ayrshare, Outstand, or Postproxy pricing pages directly; figures for Outstand/Postproxy come from competitor comparison pages.
- No independent data on API vendor revenue (except Postiz below) or uptime/reliability.

## Open-source: Postiz (gitroomhq/postiz-app), Mixpost

### Takeaway
Postiz is the breakout: AGPL-3.0, ~43.6k GitHub stars, Next.js/NestJS/Prisma/Temporal stack, MCP + n8n node + public API, and reportedly grew from ~$14K to ~$447K MRR in a year by repositioning for AI agents. Mixpost (Laravel ecosystem, inovector) offers a free Lite, a one-time $299 self-hosted Pro license, and $29-149/mo cloud plans.

### Cited Findings
- Postiz repo: 43.6k stars, 8.4k forks, AGPL-3.0, ~3,922 commits; stack pnpm monorepo, Next.js, NestJS, Prisma (Postgres), Temporal, Redis, Resend; 14 platforms shown (Instagram, YouTube, Dribbble, LinkedIn, Reddit, TikTok, Facebook, Pinterest, Threads, X, Slack, Discord, Mastodon, Bluesky); MCP server, n8n custom node, public API + webhooks, NodeJS SDK, CLI, Make.com, AI copilot/agent, analytics — [GitHub postiz-app, read 2026-12-12](https://github.com/gitroomhq/postiz-app)
- Self-hosted Postiz requires your own infra, your own platform developer apps, and your own AI keys; Cloud comes with pre-approved platform apps — [GitHub postiz-app](https://github.com/gitroomhq/postiz-app)
- Postiz Cloud: Standard $29 (5 channels), Team $39 (10), Pro $49 (30), Ultimate $99 (100); annual $23/$31/$39/$79; 7-day trial, no free hosted plan (verified by Toolradar Nov 2026) — [Postiz pricing](https://postiz.com/pricing); [Toolradar](https://toolradar.com/tools/postiz/pricing); [Blotato on Postiz pricing](https://www.blotato.com/blog/postiz-pricing)
- Postiz revenue: ~$446,739 MRR as of 2026-11-20 via TrustMRR-verified Stripe, from ~$14K MRR Nov 2025 — [Superframeworks case study](https://superframeworks.com/case-study/postiz); $145K MRR in mid-2026 after "repositioning for AI agents" — [Superframeworks newsletter](https://superframeworks.beehiiv.com/p/21k-145k-mrr-in-4-months-solo-no-ads); founder reportedly announced crossing $5M ARR on Nov 24, >13,000 paying customers (unverified Chinese-language source) — [Woshipm](https://www.woshipm.com/?p=6501651); growth attributed to AI agent usage and a viral OpenClaw-related mention — [Mixergy interview](https://mixergy.com/interviews/revenue-jumped-when-he-sold-to-ai-agents/amp/)
- Mixpost: Lite free/open source; Pro one-time $299 self-hosted ("Free or $299 one-time"); Enterprise unspecified; self-hosted = unlimited users and accounts — [Mixpost pricing](https://mixpost.app/pricing)
- Mixpost Cloud: Spark $29/mo (11 channels, 100 queued posts), Momentum $49 (24 channels), Business $79 (5 users, 48 channels), Agency $149 (unlimited users, 180 channels); yearly $249/$419/$679/$1,299; MCP, API, webhooks from Momentum up; 7-day trial with card; 12 platforms incl. Pixelfed and Google Business — [Mixpost pricing](https://mixpost.app/pricing)

### Inferences
- Postiz demonstrates the AI-agent positioning works commercially: a free self-host option drives distribution (stars, SEO, agent tutorials) while Cloud monetizes users who do not want to register their own Meta/TikTok/LinkedIn developer apps. The hardest part of self-hosting (platform app review) is the real moat of hosted offerings.
- Publora's prices undercut Postiz Cloud on small counts only modestly; Postiz's 100 channels for $99 ($0.99/channel) matches Publora's 21+ rate.

### Gaps
- Mixpost GitHub stars, license (believed MIT for Lite, unverified) and stack (believed Laravel/Vue, unverified) not confirmed in this session.
- Postiz revenue figures are self-reported/third-party; treat as approximate.

## AI-agent angle: who offers MCP servers or n8n nodes for social posting?

### Takeaway
MCP support is now table stakes among API-first posting tools; the differentiators are hosted vs local, OAuth one-click connectors vs API keys, tool count, and directory listings (Claude directory, MCP registry).

### Cited Findings
- Publora: hosted MCP (mcp.publora.com), 72 tools, bearer key; n8n/Make/Zapier — [Publora](https://publora.com/)
- Postproxy: one-click Claude and ChatGPT connectors via sign-in, Claude directory + MCP registry listing, native n8n node — [Postproxy](https://postproxy.dev/compare/outstand/)
- Ayrshare: hosted MCP (27 tools) for n8n AI Agent via MCP Client Tool node — [Ayrshare docs](https://www.ayrshare.com/docs/additional/mcp-n8n)
- Upload-Post: open-source MCP server, n8n and Make integrations — [Upload-Post pricing.md](https://www.upload-post.com/pricing.md)
- Outstand: MCP server with 28 tools — [Postproxy compare](https://postproxy.dev/compare/outstand/)
- Postiz: MCP server + n8n custom node + CLI — [GitHub postiz-app](https://github.com/gitroomhq/postiz-app)
- Mixpost Cloud: MCP from Momentum ($49) up — [Mixpost pricing](https://mixpost.app/pricing)
- Buffer: first-party MCP server (public beta March 2026) — [SocialPilot roundup](https://www.socialpilot.co/insights/best-social-media-mcp-servers)
- Zernio: n8n/Make/Zapier listed; MCP not mentioned on pricing page — [Zernio pricing](https://zernio.com/pricing)
- Roundups of social MCP servers exist from SocialPilot and Blotato (both vendors) — [SocialPilot](https://www.socialpilot.co/best-social-media-mcp-tools); [Blotato](https://www.blotato.com/blog/best-social-media-mcp-servers)

### Inferences
- "Built for AI agents" is no longer a unique wedge on its own; wedge must be quality of the agent experience (OAuth connectors not keys, directory placement, agent-friendly errors, dry-run/preview, media handling by URL, idempotency, per-platform validation).

### Gaps
- No usage data on how much posting volume flows via MCP vs dashboard. No r/n8n thread data gathered.

## Market size, growth, churn reasons, top complaints

### Takeaway
Analyst estimates for "social media management" are wide ($6.5B-$37B, 14-26% CAGR) because definitions vary. Concrete bottom-up signals: Buffer ~$29M ARR with ~80-85k paying customers (~$27 ARPU), Postiz ~$5M ARR run-rate. Top complaints: price escalation with account count, posts silently failing, and account/token disconnects.

### Cited Findings
- Mordor: $19.84B in 2025, 14.2% CAGR 2026-2031 — [Mordor Intelligence](https://www.mordorintelligence.com/industry-reports/social-media-management-software-market)
- Grand View: $29.9B in 2025 base, 24.8% CAGR 2026-2033 — [Grand View Research](https://grandviewresearch.com/industry-analysis/social-media-management-market-report)
- Technavio: +$73.79B growth, 26.2% CAGR 2025-2030 — [Technavio](https://www.technavio.com/report/social-media-management-software-market-industry-analysis)
- Global Industry Analysts: $37.0B (2024) to $97.8B (2030), 17.6% CAGR — [MarketResearch.com](https://marketresearch.com/Global-Industry-Analysts-v1039/Social-Media-Management-39665861)
- DIResearch: $6.5B in 2025, 16.6% CAGR — [MarketResearch.com](https://www.marketresearch.com/Deep-Insights-Research-Co-DIR-v4285/Global-Social-Media-Management-Software-41707569)
- Buffer: FY25 revenue $22.46M (+31%) — [Buffer shareholder update](https://buffer.com/shareholders/december-2025); ~$27 ARPU — [Sacra](https://sacra.com/research/buffer)
- Price complaints: Hootsuite "has become very expensive and we are looking for cheaper alternatives"; Buffer costs "rise quickly with many accounts" (G2/Capterra/AWS reviews) — [G2 Buffer pricing](https://www.g2.com/products/buffer/pricing); [Capterra Later reviews](https://capterra.com/p/152254/Later/reviews/?page=2)
- Reliability complaints: posts failing without clear reason, LinkedIn "token fatigue" disconnects (Postly G2); Buffer disconnects/logouts (G2); Hootsuite accounts disconnecting — [G2 Postly](https://www.g2.com/products/postly/reviews); [G2 Buffer review](https://www.g2.com/products/buffer/reviews/buffer-review-1448247); [G2 Hootsuite discussion](https://www.g2.com/discussions/how-do-hootsuite-teams-keep-scheduled-posts-on-track-if-a-social-account-needs-reconnecting)
- Disconnects are driven by token expiry/revocation after password changes, permission updates, platform API changes, inactivity — [Cloud Campaign](https://www.cloudcampaign.com/answers/why-social-accounts-disconnect)
- Users want failure alerts: "Facebook posts failed that were time sensitive and they didn't know; an email notification is a must" — [HubSpot community](https://community.hubspot.com/t5/HubSpot-Ideas/Social-Publishing-Failure-Notices/idc-p/310766)

### Inferences
- Likely churn drivers: price jumps when adding accounts/seats, unreliable publishing (silent failures), forced re-auth, and feature gating (X or API locked to higher tiers).
- Bottom-up, the indie/SMB scheduler market supports many $1-30M ARR businesses; the agent-driven segment is growing fastest (Postiz ~32x YoY).

### Gaps
- No Reddit threads were retrieved directly (search returned review sites instead); r/SaaS, r/socialmedia, r/n8n sentiment is unverified.
- No published churn rates for any scheduler.

## Which wedges seem underserved?

### Takeaway
Pure "cheap" and pure "has MCP" are crowded. Remaining openings: reliability-as-a-feature for agents, true unlimited flat pricing for agencies, white-label embedded posting for SaaS builders, region-specific networks, and agent-native UX (OAuth connectors, directory listings).

### Cited Findings
- Per-account ladders already reach $0.99-$1/account (Publora, Zernio) and per-post at $0.005 (Outstand) — [Publora](https://publora.com/); [Zernio](https://zernio.com/pricing); [Postproxy compare](https://postproxy.dev/compare/outstand/)
- Unlimited-accounts models exist only at $100+/mo (bundle.social) or self-host (Mixpost Pro $299 one-time, Postiz OSS) — [bundle.social](https://bundle.social/pricing.md); [Mixpost](https://mixpost.app/pricing)
- Reliability features (queue with jitter, failure state machine) are being marketed by Postproxy as differentiators — [Postproxy](https://postproxy.dev/compare/outstand/)
- Regional networks are thin: only Publora/Postproxy list Telegram; Postproxy lists WhatsApp DMs; Zernio adds SMS/WhatsApp/iMessage — [Publora](https://publora.com/); [Postproxy](https://postproxy.dev/compare/outstand/); [Zernio](https://zernio.com/pricing)
- X API costs force pass-through or exclusion (bundle.social prepaid credits; Publora excludes X on free tier; Hypefury dropped X) — [bundle.social](https://bundle.social/pricing.md); [Quasa](https://quasa.io/stories/typefully-keeps-x-support-while-hypefury-pivots-to-visual-networks)
- Postiz's growth came from AI-agent positioning plus open source distribution — [Superframeworks](https://superframeworks.com/case-study/postiz)

### Inferences
- Candidate wedges for a new entrant:
  1. Reliability-first API for agents: guaranteed delivery semantics, proactive token-expiry alerts and re-auth links, agent-readable error codes, preview/validation per platform. Directly addresses the top complaint category.
  2. Agency flat pricing: genuinely unlimited accounts at a flat ~$49-99 hosted (between bundle.social's $100 per-post-capped model and per-account ladders) with client approval portals.
  3. Embedded/white-label "connect your socials" for SaaS builders (Ayrshare's core market at $149-599) at a fraction of the price; Upload-Post gates white-label at $50.
  4. Regional: networks underserved by US tools (Telegram, VK, LINE, Xiaohongshu, Kakao, WhatsApp Channels) for EU/CIS/Asia creators; local currency/VAT billing.
  5. Agent distribution: one-click OAuth MCP connector in Claude/ChatGPT directories (only Postproxy claims this), ready n8n templates, Skills.
  6. Indie hackers: free tier including X with BYO X API key to avoid pass-through cost.
- Wedges NOT worth leading with: "cheapest per account" (floor already ~$1) or "we have MCP" (everyone does).

### Gaps
- No demand-side validation (search volume, Reddit asks) gathered for regional networks or white-label.
- Feasibility of each regional platform's API (VK, LINE, Xiaohongshu) not researched.
