# TryPost (open-source scheduler) — fork candidate notes

Read 2026-12-12. Sources: [GitHub trypostit/trypost](https://github.com/trypostit/trypost), [TryPost docs](https://docs.trypost.it), [trypost.it](https://trypost.it). Facts supplied by the coordinator from those sources; not independently re-fetched by the report writer.

## What it is

### Takeaway
TryPost is an open-source social media scheduler "for humans and AI agents". The self-hosted edition has every Cloud feature. It is licensed AGPL-3.0; composer.json says AGPL-3.0-only.

### Cited Findings
- **Repo:** created 2026-01-17. 1,662 stars, 363 forks, 24 contributors. The main maintainer is paulocastellano, with 312 contributions. About 1,312 commits. Releases run from v1.0.9 (Sep 2026) to v2.1.0 (2026-11-19). — [GitHub](https://github.com/trypostit/trypost)
- **Usage claim:** "Used by 2,149+ users". — [trypost.it](https://trypost.it)
- **License:** AGPL-3.0 (composer: AGPL-3.0-only). — [GitHub](https://github.com/trypostit/trypost)

## Stack

### Cited Findings
- **Framework:** Laravel 13 on PHP 8.4+.
- **Frontend:** Inertia 3, Vue 3.5, Vite 8, Tailwind 4 and reka-ui (shadcn-vue). The post composer uses TipTap.
- **Queues:** Laravel Horizon, with the queues default, analytics, rss-feeds and media-imports.
- **Laravel packages:**
  - Reverb for websockets
  - laravel/mcp for the MCP server
  - Passport for OAuth and API tokens
  - laravel/ai
  - Cashier (Stripe)
  - Socialite providers
- **Other libraries:** Flysystem S3/R2 and intervention/image.
- **Tests:** Pest and Playwright.
- **Data and scheduling:** Postgres 16 or MySQL, Redis 7, and a scheduler that runs every minute.
- Source: [GitHub](https://github.com/trypostit/trypost)

## Self-hosting

### Cited Findings
- **Deployment:** docker compose with four services: the app image ghcr.io/trypostit/trypost, pgsql, redis and caddy.
- **Hardware:** minimum 1 CPU and 1 GB RAM; recommended 2+ CPU and 2 GB+. The reference machine is a Hetzner CX22.
- **Gotchas:**
  - Passport keys must be pinned in env.
  - The Reverb host is baked into the image, so a custom domain needs a rebuild.
  - SMTP is required.
  - You need your own developer app on each network.
- Source: [TryPost docs](https://docs.trypost.it)

## Networks
13 networks: Instagram, TikTok, LinkedIn, X, YouTube, Facebook, Threads, Bluesky, Pinterest, Mastodon, Google Business, Telegram and Discord. — [trypost.it](https://trypost.it)

## API, MCP, webhooks

### Cited Findings
- **REST API:**
  - Base URL app.trypost.it/api.
  - Auth: a Bearer workspace key, which only admins can create.
  - Limit: 60 req/min per workspace. Over the limit it returns 429 with Retry-After.
  - Endpoints: posts (including batch), media, queues, ideas, labels, signatures, webhooks, repurposes and analytics.
- **MCP:**
  - Endpoint /mcp/trypost.
  - Auth: OAuth 2.1 with dynamic client registration (DCR) and PKCE.
  - 86 tools, 240 req/min.
- **Webhooks:** events for post created, scheduled, published, failed and deleted.
- Source: [TryPost docs](https://docs.trypost.it)

## Cloud pricing
- **Socials:** $19/mo, or $15.83/mo billed annually. 1 workspace, with unlimited accounts, members and posts.
- **Workspaces:** $99/mo, or $82.50/mo billed annually. Unlimited workspaces.
- There is no free plan.
- Source: [trypost.it](https://trypost.it)

## Self-host cost (estimate, not sourced quote)
| Users | Monthly cost | Setup |
|---|---|---|
| ~100 | $25–50 | Single 4 vCPU / 8 GB VPS plus R2 |
| ~1k | $150–350 | — |
| ~10k | $700–1,500 | — |

These figures exclude X API fees and staff time.

## Inferences
- **Licensing:** AGPL-3.0-only means that a modified fork offered as a network service must publish its source. With 24 contributors and no CLA mentioned, a fork cannot realistically be relicensed to closed source.
- **Stack mismatch:** the Laravel/PHP stack differs from the TypeScript stack recommended in architecture_stack.md. Forking means adopting PHP.
- **Pricing pressure:** upstream's $19 unlimited-accounts Cloud plan sets a very low price anchor for any fork competing on the same features.
