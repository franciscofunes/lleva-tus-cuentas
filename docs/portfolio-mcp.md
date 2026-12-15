# LTC Portfolio MCP — local preview (phase 6.1)

This is a **local, read-only snapshot bridge**, not a remote MCP endpoint and not live Firebase access. It implements the MCP initialize-handshake family through protocol revision 2025-11-25, JSON-RPC over standard input/output. Clients that require only the newer stateless protocol or a remote OAuth URL are not supported by this release. No SDK or runtime dependencies are installed by this server; Node.js 22 is the tested CI target.

## Prepare the data

1. In LTC, open Portfolio → Métricas y exportaciones → Exportar para otras IA.
2. Review the privacy controls. Select balances, names or history only if needed. Confirm the selected data and click Descargar JSON. Requires AI Context schema 2.2.0.
3. Keep the file outside the Git repository, in a private local directory. Do not commit a financial export or add it to a public cloud folder. On macOS/Linux, restrict directory and file access (e.g. chmod 700 on the private directory and chmod 600 on the file).
4. Clone or update the trusted LTC repository. Use Node.js 22 or newer. No npm install is needed for this bridge.

## Start in a compatible local MCP client

Example configuration for clients that accept the common mcpServers JSON format (substitute absolute paths):

```json
{
  "mcpServers": {
    "ltc-portfolio": {
      "command": "node",
      "args": [
        "/absolute/path/lleva-tus-cuentas/scripts/mcp/portfolio-server.cjs",
        "--context",
        "/absolute/private/path/ltc-portfolio-ai-v2-2026-12-12.json"
      ]
    }
  }
}
```

Consult your client's MCP configuration instructions; not every client supports local stdio or the legacy handshake. If necessary, use the absolute path to the Node executable. The server reads a single selected JSON file at startup and only responds via stdout; it does not listen on a network port. Re-export and restart the server to refresh data. Closing the connection prevents future tool calls, not deletion of information the receiving AI already stored.

Default grants are **none** for monetary amounts, institution/product names and detailed observations. To permit a specific scope add the relevant literal CLI argument to the args list:

- `--allow-amounts`: reveal amounts and derived portfolio exposure/return percentages only if the export also opted in.
- `--allow-names`: reveal recorded names and tickers only if the export also opted in.
- `--allow-history`: enable detailed observation tool only if history was selected in the export; monetary fields still require the amounts grant.

The two gates are independent. Recorded rates, currency, dates, NAV and selected public fund metrics may remain visible and could identify a product even without names/amounts. This is not anonymization. Sources/URLs, account numbers, bank instructions, notes, internal Firestore IDs and arbitrary extra fields are never included in this bridge's fixed output allowlist. Names are free-text when enabled; inspect them before sharing. The export file itself can contain sensitive data, even when the MCP process masks it. A client running locally can have its own file/system permissions; this bridge does not sandbox other software. A model provider may receive and retain tool responses; check its settings. No network, external AI calls, credentials or Firebase Admin SDK are used by the bridge.

## Tools

| Tool | Arguments | Output |
| --- | --- | --- |
| portfolio_summary | none | Export date, scope, counts, totals by native currency |
| portfolio_positions | optional currency, offset, limit | Paginated position details (no detailed observations) |
| portfolio_position | assetId | Single export-local position, reconciliation and XIRR/TWR if included |
| portfolio_analytics | currency, optional offset, limit | Currency indicators, paginated concentration and per-position analytics |
| portfolio_history | assetId, optional offset, limit | Paginated observations when granted |

Use asset IDs returned by list tools; they are not stable across exports. Page size is at most 20. Limits: 5 MiB JSON, 1,000 positions and 20,000 historical rows when enabled. Invalid schema versions, duplicate asset IDs, arbitrary paths, UIDs, unknown arguments and mutation tools are rejected. This server does not calculate fresh returns or rerun portfolio analytics; it returns the recorded, sanitized export results. A benchmark or current market quote is not available. No tool can trigger a transfer, change a position, upload a file or retrieve a different file.

## Test locally

```sh
node --test scripts/mcp/portfolio-mcp.test.cjs
```

The tests use invented data and a temporary file, including a real stdio subprocess handshake. Do not use actual exports as test fixtures.

## Phase 6.2 — remote connection, implemented but disabled in production

For future live access, the existing Lita server implements a separately deployed backend with MCP Streamable HTTP, OAuth resource metadata and authorization server, PKCE, resource/audience-bound short-lived access tokens, explicit consent for narrow portfolio scopes, revocation, per-user read paths, response limits, security logging without financial payloads and negative multi-user tests. Derive user identity exclusively from verified token claims; never accept UID from a tool argument. Do not forward Firebase ID tokens to arbitrary MCP clients, expose broad service account credentials, or add public endpoints before authorization is complete. Keep remote integration disabled until tested end-to-end with supported clients. The local bridge does not implement OAuth or authenticate the identity of the file owner.

Protocol references: [TypeScript SDK protocol versions](https://ts.sdk.modelcontextprotocol.io/v2/protocol-versions), [MCP transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), [MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization).

## Phase 6.3a — guided local client setup

The local bridge works independently of hosted staging, OAuth, and a paid database. Use an updated local checkout and Node 22 or newer. Export JSON from Portfolio, store it outside the repository and review its data. Run the setup helper locally (replace the file path with yours):

```sh
node scripts/mcp/portfolio-connect.cjs --client codex --context "/absolute/private/export.json"
```

It checks the file, effective double consent, actual stdio initialization, tool listing and a summary request. It prints only a TOML configuration block, never the balances or response bodies. Copy the section into your private Codex config.toml (replace the existing ltc-portfolio section if present, do not append a duplicate). Restart your client and verify with codex mcp list or the MCP panel. For Claude Code or a compatible local stdio client, use --client claude to generate an mcpServers JSON block; import the entry into your private local configuration or use Claude Code's local-scope MCP setup. Do not commit or paste this config into a public chat: it includes local file paths. The helper does not change client settings or execute the client, and actual client handshake compatibility still needs a manual check. The server is a snapshot, not live: regenerate JSON and restart when refreshing. Optional flags --allow-amounts, --allow-names, --allow-history remain default-off, and the helper refuses a flag the export did not permit. No new subscription or infrastructure for the bridge itself; client access and model usage depend on the client/account. A local MCP server is not directly accessible from ChatGPT mobile/web or Claude cloud chat. Current supported account/client options: [OpenAI MCP connections](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt), [Codex MCP](https://developers.openai.com/codex/mcp/), [Claude Code MCP](https://code.claude.com/docs/en/mcp). A client may transmit tool outputs to its model service; local execution is not a guarantee of local-only model processing. Hosted live access remains gated pending isolated Firebase/Ory infrastructure and real-client OAuth tests. No secrets or cloud changes are necessary for the local setup.

## Phase 6.3b — official client SDK interoperability

The separate Portfolio MCP SDK interoperability workflow installs the official v1 TypeScript SDK (pinned to 1.29.0) in a temporary test-only directory and starts the actual local server through its StdioClientTransport. The Node 22 and 24 matrix verifies initialization, read-only discovery, default-denied optional scopes, explicit amount/history scope, pagination, rejection of unknown tools and arbitrary owner/path arguments, and unchanged fixture file. Only synthetic data is used; no model API requests or credentials. Runtime remains dependency-free. The test-only SDK version is pinned; npm resolves transitive dependencies during CI. This exercises the legacy initialize-handshake family, not the 2026-07-28 stateless protocol or the actual Codex/Claude application binaries. For final client acceptance, use the setup helper in section 6.3a with a synthetic export first, confirm the client lists the tools, ask it to report portfolio_summary and privacy, and verify an ungranted amount/history is unavailable. Remove the configuration afterward if not needed. Hosted OAuth testing and production activation remain separate.
