# SignalDesk
Private lead discovery for one founder. Reference https://threadsignal.tech/index.md

## 1. Validate the inbox locally
Describe an offer and enter up to three keywords. Fetch recent Hacker News stories and comments through Algolia. Deduplicate, surface explicit requests or switching pain, show evidence, keep or dismiss and draft an editable response. A person sends every reply. Test ten results per topic and record how many deserve a response.

## 2. Improve relevance
Suggest searches from a product website with user confirmation. Evaluate contextual scoring and grounded drafts against the saved and dismissed examples. Group recurring pain points into a seven-day report with links to independent conversations.

## 3. Extend coverage and delivery
Add authorized Reddit and X API access with per-source budgets, retention controls and visible failures. Store secrets server-side. Add private authentication and persistent storage before cloud deployment. Schedule scans with deduplication and Telegram delivery. Verify a daily digest on a phone with the desktop powered down.

## Run locally
The app is the Next.js project in next-app. The scan engine lives in next-app/lib/engine and runs inside Next; there is no separate worker.

1. Copy .env.example to next-app/.env.local and fill in the optional keys.
2. From next-app: npm install, then npm run dev, and open http://127.0.0.1:3000/app.
3. Without DATABASE_URL the workspace uses browser storage and only accepts loopback requests. For sign-in, cloud workspace, monitoring, alerts and the MCP API, start local-db (see next-app/local-db/README.md).
4. npm test runs the lead-quality fixtures.
