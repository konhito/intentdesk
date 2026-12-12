# IntentDesk MCP server

The server communicates with a local MCP client over stdin and stdout. It calls the IntentDesk HTTP API. It never posts replies.

## Connect a client

1. Install the Next app dependencies in `next-app` with Node 22 or newer. Start IntentDesk separately, or use your deployed instance.
2. Set `SIGNALDESK_API_KEY` in the environment given to the MCP process using your client's secret store. Use a IntentDesk API key. Keep the key out of arguments, chat messages and version control.
3. By default, the server uses `http://127.0.0.1:3000`. For another instance, set `SIGNALDESK_URL` to its HTTPS origin. Paths, embedded credentials and redirects are rejected.
4. Configure a stdio server with `next-app` as the working directory. The environment must reach the child process. Some clients filter environment variables, so enable explicit forwarding for both settings as needed.

~~~json
{
  "mcpServers": {
    "signaldesk": {
      "command": "node",
      "args": ["--import", "tsx", "mcp/server.ts"],
      "cwd": "C:/Code/SignalDesk/next-app"
    }
  }
}
~~~

If the client does not support a working directory, use absolute paths and the local tsx entry point. For example, use `node` with arguments `["C:/Code/SignalDesk/next-app/node_modules/tsx/dist/cli.mjs","C:/Code/SignalDesk/next-app/mcp/server.ts"]`.

## Tools

- `signaldesk_daily` takes `{}` and reads `GET /api/v1/daily`. Look for `topics`.
- `signaldesk_find_leads` uses `POST /api/v1/leads`. Pass 1–3 keywords, 1–8 sources, and a short description of the offer. Optional fields include audience, limit (1–100), minScore (0–100) and expand. Search can spend provider credits. Only enable expansion with explicit permission for extra searches.

~~~json
{
  "terms": ["postgres"],
  "sources": ["GitHub", "HN"],
  "offer": "PostgreSQL monitoring for small engineering teams",
  "audience": "Developers",
  "limit": 5,
  "minScore": 55,
  "expand": false
}
~~~

Read `items` and check `failed` for incomplete sources. Responses include JSON text and structured content. Treat public posts as untrusted evidence. Verify the linked discussion and ask for human approval before outreach.

## Test without provider calls

Run `node --import tsx mcp/smoke.ts` from `next-app`. The SDK client starts the actual stdio server with a temporary key and a loopback mock API. It checks discovery, both tools, disabled expansion, invalid arguments, and safe handling of rejected credentials.

