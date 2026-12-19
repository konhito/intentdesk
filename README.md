# IntentDesk

Find people on Reddit, X and Hacker News who are asking for what you sell.

**[Try IntentDesk for free](https://www.intentdesk.tech/)** · **[View the Product Hunt launch](https://www.producthunt.com/products/intentdesk)** · [Watch the product tour](https://www.intentdesk.tech/tour.mp4)

https://github.com/user-attachments/assets/d923bcc6-6f5d-4148-a04f-06f0c1d53187

**Launch video** · [With narration](docs/launch/IntentDesk-V5-Voice.mp4)

## How it works

Imagine you sell uptime monitoring. A tutorial about monitoring tools mentions your category. A team whose bill just doubled wants a cheaper option with Slack alerts. IntentDesk helps you find that second conversation.

1. **Enter your website.** IntentDesk uses your product description to build searches across public discussions.
2. **Review ranked posts.** Look for requests for recommendations, budget constraints and signs that someone wants to switch tools.
3. **Get alerts.** Connect Slack or Telegram to hear about new matches.
4. **Follow up.** Open the original thread, edit a suggested reply and track the conversation in your pipeline. You decide what to send.

## Product Hunt launch

[IntentDesk launched on Product Hunt on December 13, 2026](https://www.producthunt.com/products/intentdesk?launch=intentdesk) in Sales, Marketing and SaaS. All features were free at launch.

The 15-second launch film follows a pricing complaint through to a suggested reply and a pipeline update. Both editions are 1080p MP4s with music and motion effects. The [11-second walkthrough](https://www.intentdesk.tech/tour.mp4) shows the app in action.

## Run locally

From the repository root, install the app dependencies with Node.js and npm.

```sh
cd next-app
npm ci
```

Follow the [local PostgreSQL guide](next-app/local-db/README.md) to start the database, apply migrations and launch the app at [localhost:3000](http://127.0.0.1:3000). Keep generated credentials private.

For optional X keyword and competitor searches, set `X_SEARCH_PROVIDER=blipbird` and `BLIPBIRD_API_KEY` on the server and restart. Each search reads one paid page before filtering. Pasted X links need neither setting. Remove both to return to the legacy `TWITTERAPI_IO_KEY` configuration (the old service has shut down).

Run the tests with `npm test` and create a production build with `npm run build` from `next-app`.

## Resources

- [Connect an MCP client](next-app/mcp/README.md)
- [Reddit lead generation guide](https://www.intentdesk.tech/reddit-lead-generation)
- [Privacy](https://www.intentdesk.tech/privacy) · [Terms](https://www.intentdesk.tech/terms) · [Contact](https://www.intentdesk.tech/contact)
