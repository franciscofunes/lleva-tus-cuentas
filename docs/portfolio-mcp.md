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

## Phase 6.2 — remote connection, not implemented

For live access, use a separately deployed backend (evaluate the existing Lita server) with MCP Streamable HTTP, OAuth resource metadata and authorization server, PKCE, resource/audience-bound short-lived access tokens, explicit consent for narrow portfolio scopes, revocation, per-user read paths, response limits, security logging without financial payloads and negative multi-user tests. Derive user identity exclusively from verified token claims; never accept UID from a tool argument. Do not forward Firebase ID tokens to arbitrary MCP clients, expose broad service account credentials, or add public endpoints before authorization is complete. Keep remote integration disabled until tested end-to-end with supported clients. The local bridge does not implement OAuth or authenticate the identity of the file owner.

Protocol references: [TypeScript SDK protocol versions](https://ts.sdk.modelcontextprotocol.io/v2/protocol-versions), [MCP transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), [MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization).
