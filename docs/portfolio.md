# Portfolio / Inversiones

Tracks bank accounts and investments separately from day-to-day transactions.

## Firestore structure

```text
users/{uid}/portfolioPositions/{positionId}
users/{uid}/portfolioSnapshots/{snapshotId}
```

A position stores institution, display name, category, currency, current balance,
annual rate when applicable, accumulated/realized return, fees, start/end dates
and notes.

In **Distribución por posición**, the recorded institution/platform is the primary label and the product/account is the secondary label. The asset-return selector and analysis links use the same institution-first identity; missing or repeated labels fall back to a single meaningful name. Positions are keyed by their own IDs, not product names, so two accounts with the same product remain separate. This is display-only: existing balances, sorting, currency filters and privacy masking are unchanged.

For **Plazo fijo** records, optional `depositAccruedInterest` (interest accrued
but not credited), `depositTotalInterest` (bank-reported total expected at
maturity), `depositContractNumber` (string, retaining leading zeroes) and
`depositAutoRenewal` (`SI`, `NO`, or unset) can be reviewed and imported from
bank screenshots. Neither interest amount changes `balance`, `principal`,
`lastEarning` or `realizedEarnings`; the user must explicitly classify any
actual future credit as earned via the existing reconciliation flow. These
extra fields are permitted by the owner-scoped portfolio rule template but
the user's deployed Firestore rules must be reviewed if they restrict keys.

A snapshot stores a point-in-time valuation. Snapshots are the source for
historical performance charts; projected interest must not be presented as
realized profit.

## Currency rule

Never sum ARS and USD directly. Portfolio totals are grouped by currency until
an explicit FX quote and quote timestamp exist.

## Security

The repository does not currently contain the deployed Firestore rules.
`firestore.rules.portfolio` is therefore a merge template, not a deployable
replacement. Before enabling portfolio writes:

1. Locate/export the Firebase project's current Firestore rules.
2. Merge the two portfolio matches into those rules.
3. Test authenticated owner access and cross-user denial with the Emulator or
   Rules Playground.
4. Deploy the merged rules.
5. Commit the canonical merged `firestore.rules` to this repository.

Do not store bank credentials, account passwords, API secrets, full card
numbers or other authentication secrets in portfolio documents.

## HeroUI

The current app is React 18 + Create React App + Tailwind 3. HeroUI v3 requires
React 19+ and Tailwind 4, so Portfolio should not couple its data work to a
full UI migration. Migrate the application foundation first, then introduce
HeroUI components incrementally.

## Cierre mensual masivo
From Posiciones, open Cierre mensual masivo. Filter by month and/or investment, select individual pending rows or all matching rows, review amounts grouped by native currency and confirm. Uses only completed months with snapshots explicitly classified as earnings, the same sum as individual closing. FCI/NAV, capital movements, current month, and previously saved closes are excluded; nonpositive saved closes cannot be registered as income. The separate Registrar cierres action uses existing individual transaction registration, one income per closure, never a combined multi-currency transaction. Existing closures are not overwritten; use the existing individual reopen/update flow for corrections. Data is fetched from Firebase server on open and rechecked before submitting. Each row is processed independently; errors remain selected for retry, successful rows are removed, and the modal cannot be closed during a write. Existing Firestore paths/rules apply; no new schema or Lita change. Privacy-hidden mode blocks opening the amounts review. A snapshot added during the batch may require reopening/correcting the individual close (not a global atomic snapshot of all investments).

## Reconciliation & analytics roadmap (#338)

Phase 0 first slice: the read-only period reconciliation begins at the first available snapshot and ends at the last. The first snapshot's movement is excluded; there is no assumption that history covers the lifetime. Deposits and withdrawals are positive display amounts; they never count as gain. Only explicitly confirmed, consistent interest and fixed-unit NAV valuation are recognized. Invalid dates, currencies, ordering, signs, missing classification, changed units, unexplained changes, adjustments, or stale current balances block the period gain. Classified subtotals may be partial. No writes, no automatic repair, no audited claim or return percentage. The position details and expanded cards (respecting hide-values mode) expose the result, and Excel includes a reconciliation sheet. Historical corrections and closed-month consistency remain a later Phase 0 step. See #338 for the full roadmap.

### Phase 0 — reviewed historical corrections

New verifications use a Firestore transaction: the reviewed position is compared with the current server document, and the snapshot and position update commit together. Invalid capital-flow signs and negative credited interest are rejected. The historical edit reads the stored snapshot and position; note-only edits preserve financial fields. Reclassification uses the stored observed delta, not client-supplied values. Financial corrections and deletion require reopening a saved monthly close first. The user can explicitly replace the lifetime reported total for non-NAV positions, with old and new values and a reason recorded in the snapshot note. No automatic reconstruction of lifetime returns or change of principal, balance, lastEarning or transactions. The current UI uses the existing local calendar month convention; complete concurrency protection against stale monthly-close creation, mixed-flow support, and structured immutable audit history remain follow-up work. No new Firestore fields or collections are required.

### Phase 0.3 — mixed capital and interest

A non-NAV verification may be classified as `mixed`, using existing `cashFlow` (signed net capital) and `confirmedEarning` (positive interest). Both are explicitly entered and must reconcile to the observed balance change within half a cent. New verifications update accumulated interest by the credited amount only; historical edits retain the lifetime total unless explicitly corrected. Monthly closure, activity, audit, period reconciliation, PDF and XLSX recognize mixed records without treating the net delta as interest. Invalid mixed records are excluded from interest and flagged for reconciliation. No automatic pairing of transfers across positions, fee splitting, NAV subscriptions or FX matching; those need additional evidence and are separate work. No new Firestore fields, although deployed rules may restrict accepted changeType values.

### Phase 1 — AI Context Export v2 (#338)

From Portfolio → Métricas y exportaciones → Exportar para otras IA, choose ChatGPT, Claude, Gemini, Perplexity or another assistant and an analysis purpose. Export the same versioned schema as JSON or Markdown (instructions plus fenced JSON), copy Markdown or use native file sharing. No upload or external API is performed by LTC. Default: aliases, no amounts, no sources, no individual history; fund data and reconciliation are included. Names and real amounts are separate opt-ins; global hide-values mode prevents enabling real amounts. Sources require names and strip URL user-info, queries and fragments; paths still require manual review. Export never includes raw document IDs, account fields, notes or arbitrary nested data; aliases are scoped to the export. Dates, rates and public NAV can still identify investments. Preview and explicit consent are available; consent is tied to the serialized data and invalidates when it changes. Dates normalize to ISO, missing numeric values are null, zero already stored by older imports cannot be distinguished from a real zero. Native-currency totals report coverage, with no FX conversion. Reconciliation uses all available observations, even with a limited history export; only current positions are included, orphan observation count is disclosed. No Lita changes; existing copy-to-Lita behavior remains intact. ZIP context pack, user goals, closed monthly income records and further analytics are follow-up work.

### Phase 2 — Portfolio Analytics Engine (#338)

Pure read-only `buildPortfolioAnalytics` and `projectPortfolioPosition`: TNA uses simple interest (no reinvestment), explicit 360/365 basis where unambiguous or an assumed 365-day basis; TEA/APY use the effective annual equivalent. Non-comparable rates (TIR, historic, variable) and FCI/NAV do not produce contractual projections. Fixed terms use recorded principal and stop at maturity without assuming renewal; remuneration caps apply to initial eligible notional. Effective-rate cap cases remain illustrative. Fees have no known frequency/basis; do not fabricate net returns. Scenarios are gross, with no FX, fees, taxes, future cash flows or rate changes. The monthly horizon is 365/12 days. Currency totals are separated, missing values excluded and coverage disclosed. Institution concentration uses normalized recorded names (not proof of common legal counterparty); HHI unavailable when known balances/institutions are incomplete. Liquidity uses explicitly recognized labels; fixed deposits override generic immediate defaults. Freshness defaults to 30 days, based on stored verification dates and UTC calendar days, not external checks. Reconciliation results remain per-position, not summed across dissimilar periods. Summary and charts use the same engine; charts are hidden in privacy mode. AI Context v2.1 includes optional allowlisted analytics with all derived amounts and exposure ratios hidden unless opted in. No new dependencies or storage schema; full analytics dashboard and fee timing inputs remain follow-up work.

### Phase 3 — Analytics Dashboard (#338)

Portfolio → Análisis financiero uses the existing shared collapsible section, initially collapsed and persisted with other per-user preferences. Currency selection is independent and never aggregates currencies. Shows known balance, monthly gross interest, coverage, immediate liquidity, concentration by institution and HHI, liquidity breakdown, recorded maturities (including overdue dates) and data-quality filters with links to existing asset detail pages. Partial balances, invalid currencies and unknown liquidity are explicit. Methodology notes (e.g. a cap limiting interest, no maturity renewal, unsupported fund projection) are separated from actionable missing/stale or inconsistent data. The dashboard is read-only and consumes the existing Analytics Engine output; it does not query Firestore, fetch rates, recalculate returns or alter user data. In privacy mode the entire financial content is unmounted rather than only masking values; no exposure bars, names, counts or percentages are rendered in this dashboard. Existing summary, positions, charts, exports and Lita remain separate. Scenario Lab, fees and taxes, verified legal-counterparty grouping and XIRR/TWR remain follow-up work.

### Phase 4 — Scenario Lab (#338)

Portfolio → Scenario Lab: read-only, in-memory hypothetical comparison by native currency over 30/90/180/365 days. One operation per scenario: transfer between existing cash/remunerated accounts, move funds to a hypothetical remunerated account or fixed deposit, or change a remunerated account rate. Source transfers require recorded immediate liquidity; no FX, fund/NAV redemptions or early withdrawal of fixed deposits. New products use explicit rate type, TNA day basis, cap or maturity and recorded liquidity. One-time fee is deducted from the amount transferred (or source account for a rate change); additional monthly fee is prorated over the horizon and subtracted at the end. No fee compounding or financing model; existing fee schedules, taxes and future flows are not inferred. Compare starting allocation, gross interest and coverage, final balance net of entered additional costs only when both projections are complete, immediate liquidity and largest institution concentration. Unprojectable holdings remain in allocation and invalidate total future value comparisons. Uses the existing Analytics Engine, never writes to Firestore or creates transactions, resets on collapse, logout or privacy mode. No saving scenarios or scenario export in this first version. Existing portfolio values and history remain unchanged.

### Phase 5 — Historical returns and reference comparison (#338)

Read-only per-position XIRR (ACT/365, UTC date buckets, investor signs: opening/deposits negative, withdrawals/terminal value positive). Aggregate same-date flows before testing sign changes; only solve schedules with one sign change, otherwise report ambiguity. The first snapshot is the opening valuation, not a cash flow in addition to opening; the last is terminal value. Use recorded verification dates as flow-date proxies, not confirmed bank execution dates. TWR links subperiod ratios using flow-only observations; refuse mixed capital/interest without intervening valuation, zero-opening subperiods and inconsistent reconciliation. Annualized figures require a positive date span and carry a short-period warning below 90 days. Period gain is distinct from reported lifetime gains. Reference comparison uses a user-entered effective annual rate in the same currency, converted to the observed duration and compared to cumulative TWR; no external benchmark series or automatic market quote. No consolidated return until synchronized valuations and internal transfers can be established. Portfolio and position detail add collapsible sections; portfolio privacy hides all metrics. AI Context v2.2 exports allowlisted historical returns only when reconciliation is included, hiding all derived return percentages/amounts under the amounts privacy setting. No storage, no financial writes, no dependency changes.

### Phase 6.1 — Local MCP snapshot bridge (#338)

Use the [local MCP guide](portfolio-mcp.md) to connect an explicitly selected AI Context v2.2 JSON to a compatible local stdio client. Five read-only tools, strict output allowlist, separate opt-in flags for amounts, names and history. No network or Firebase credentials. Snapshot only; remote OAuth, live data and revocation remain phase 6.2. No deployment required for the local script.

### Phase 6.2b.1 — AI integrations consent management

Portfolio → Integraciones IA is an initially collapsed section for registered client permissions and revocation. Uses Lita's Firebase-authenticated mcp-consent endpoint, never sends a caller UID, stores no OAuth tokens and does not grant anything without explicit confirmation. Amounts/names start unchecked, even when editing; privacy mode blocks authorization but allows revocation. Authorizations expire after 30 days and require a fresh upstream token. An unavailable/disabled backend is displayed as such; the local MCP and manual exports remain available. The provider's OAuth account linking/consent and token issuance are not implemented by this screen. Before enabling, deploy Lita's matching backend, merge and audit the deny-only firestore.rules.mcpConsent fragment, isolate IAM and verify with two test accounts. No rules or production flags are changed by this PR.

### Phase 6.2b.2 — OAuth challenge review

Protected first-party /integraciones/autorizar receives Ory login/consent challenges. It moves a valid initial challenge query into a fragment before app assets load, sets a route-specific no-referrer policy, never stores the challenge in app localStorage, and uses the existing Firebase session to inspect trusted provider data through Lita. Explicit confirmation is required for both login and consent; no automatic redirect approval. Users must first grant client scopes in Integraciones IA and have a recent Firebase login. The provider issues the OAuth code/token, not the frontend. The browser only follows the validated issuer authorization continuation returned by Lita. The initial URL still reaches the hosting provider; review access logging and browser history in staging. Real Ory configuration, provider account, registration and end-to-end verification remain prerequisites. No production access enabled.

### MCP staging routing (6.2b.4)

Production Firebase builds always use the fixed production Lita origin and reject staging overrides. A staging build needs a separate Firebase project ID containing staging, plus REACT_APP_MCP_STAGING_FIREBASE_PROJECT, REACT_APP_MCP_STAGING_LTC_ORIGIN and REACT_APP_MCP_STAGING_LITA_ORIGIN. The project must match REACT_APP_PROJECT_ID, both origins must be distinct HTTPS origins and the browser must be at the configured LTC origin. Missing or mismatched staging config fails before fetching a Firebase ID token. These settings apply only to the two MCP services, not other Lita features; use synthetic data and do not use the unrelated Lita features in this preview. See the Lita staging runbook before deploying; configure all Firebase client variables for the separate project, never copy production Firebase settings into staging. Local MCP remains unchanged.

### Remote historical data permission (6.2c.2)

Integraciones IA now offers an independent, default-off `portfolio:history` permission. It requires `portfolio:amounts` and is cleared when amounts are deselected. Existing grants do not gain history automatically; review and reauthorize explicitly. OAuth challenge review displays the history scope and rejects a history-only request. The tool exposes recorded dates, balances, movements and reconciliation for current positions; no bank identifiers, notes or raw Firestore IDs. Remote MCP remains staging-only.

### Cross-repository financial calculation contract (6.2c.5)

LTC is the canonical source for the six portfolio formula utilities. A dedicated PR workflow verifies their exact Git blob hashes against Lita main's `portfolio-calculation-contract.json` without running Lita code or accessing financial data. Intentional changes need a coordinated Lita sync from the reviewed LTC PR commit, followed by Lita's parity and build checks, merge, and a rerun of this LTC check. The initial guard PR requires Lita PR #88 merged first; a missing manifest fails closed rather than skipping checks. This detects source drift (including nonfunctional edits); it does not by itself prove calculations correct. See [Lita runbook](https://github.com/franciscofunes/lita-assitant/blob/main/docs/ltc-mcp-remote.md). No new runtime dependency or cloud resource.
