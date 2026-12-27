# N5.3a — isolated authenticated Nuby acceptance

This is **local, explicitly opted-in production QA infrastructure**, not evidence of a live run. The existing loopback Chromium suite and Lita handler integration tests remain credential-free. The live spec is not executed by GitHub Actions. Never use a personal LTC session, production financial data, journals, actual habit answers or credentials in a fixture, PR, chat or CI secret. No automatic account creation, challenge completion, grading, award or financial write is performed by this harness.

## 1. Prepare the isolated synthetic account

- In the authorized Firebase project, create a dedicated QA identity separate from all personal identities. Seed only fictional data, including a habit whose exact title starts with `LTC QA Nuby `. Using the existing UI and the normal challenge lifecycle, establish a small, positive **verified** XP/completed balance and at least one visible recent reward. This seeding is a separate explicitly authorized administrative/manual task; do not fabricate the summary, edit XP directly, or reuse a real habit. Pause any other activity on this account during QA.
- Independently verify both exact production main commit SHAs and READY aliases in Vercel before running: `https://llevatuscuentas.vercel.app` and `https://holalita.vercel.app`. Do not proceed if a release is stale or failed. The fixture records these observed SHAs and the environment flag attests the operator verified them; the browser runner cannot independently query Vercel's private Git deployment metadata. Recheck aliases immediately after the run; if either changed, discard the acceptance evidence.
- Locally hash the dedicated account's Firebase UID (not a token or email). For example, in Bash: `read -rs QA_UID; printf '%s' "$QA_UID" | sha256sum; unset QA_UID`. Copy only the 64-character digest to the local fixture. Never share the raw UID, token, or digest externally.

Create the gitignored `.qa-auth/nuby-live-fixture.json` locally. Replace placeholders with the observed **synthetic** values and exact verified releases. Example only (not production evidence):

~~~json
{
  "ownerSha256": "REPLACE_WITH_LOCAL_SHA256",
  "habitTitle": "LTC QA Nuby Lectura demo",
  "xp": 10,
  "completed": 1,
  "historyCount": 1,
  "ltcSha": "REPLACE_WITH_EXACT_LTC_SHA",
  "litaSha": "REPLACE_WITH_EXACT_LITA_SHA"
}
~~~

The fixture rejects extra fields, invalid hashes/SHAs, nonsynthetic titles and missing/empty progress. Count the rows of the actual **Últimas 20 recompensas** section (1–20), not an invented historical total.

## 2. Run only on a local developer machine

Node 24, locked app dependencies, and pinned Playwright installed locally without changing the application lockfile:

~~~sh
npm ci --include=optional --ignore-scripts --no-audit --no-fund
npm install --no-save --package-lock=false --ignore-scripts @playwright/test@1.62.1
npx playwright install chromium

export LTC_QA_BASE_URL=https://llevatuscuentas.vercel.app
export LTC_QA_ALLOW_PRODUCTION=yes
export LTC_QA_NUBY_RELEASE_VERIFIED=yes
export LTC_QA_NUBY_LIVE=yes
export LTC_QA_AUTH_STATE=.qa-auth/nuby-storage-state.json
node scripts/qa/prepare-nuby-auth.cjs
npx playwright test --config=playwright.config.cjs e2e/nuby.authenticated.spec.cjs
~~~

Use the fresh browser opened by the preparation script. The script checks the synthetic habit, counters and owner-matched read-only history request before saving dedicated state; it does not reuse the generic persistent browser profile, blocks model/challenge endpoints, and refuses to overwrite a saved state. The local state file contains credentials and is created with restrictive permissions where supported. Delete it deliberately if expired or when QA is finished; never upload it. Unset the variables after the run. Do not enable Playwright DEBUG logs, traces, video or screenshots. If the account or release cannot be verified, stop; do not replace it with a personal login or relax the guards.

The test additionally matches the SHA-256 of the outgoing Firebase token subject **on the read-only history preflight before arming any live model call, and before allowing every reflection POST**. This is a local account guard, not signature verification; Lita still cryptographically authenticates the token. The browser will load normal LTC UI reads, so the operator must use the synthetic account from the start; the request guard is not permission to open a personal account.

## 3. Acceptance provided by this suite

- Guided reflection and opting into AI do not send a request. Progress sharing is unchecked by default.
- Three sequential, fixed synthetic user messages only: two non-shared requests (second exactly continues the first generated exchange), then a separate shared request after reset. No challenge generation/evaluation; such requests are blocked. All Nuby POSTs must match the exact approved HTTPS endpoint, owner digest, consent, topic, bounded allowed payload and expected sequence. Unarmed, extra, mismatched or cross-owner requests are aborted. No automatic retry. Three successful HTTP requests may incur existing provider usage (up to two provider attempts per request).
- Require HTTP 200, genuine AI envelope, private no-store response, allowlisted mood and bounded bubbles. Require not_shared when unchecked and exact verified counters when explicitly shared. Provider unavailability or an invalid response fails; no fabricated answers or silent fallback. No model output or request headers/body in test logs.
- Verify rendered bubbles, progress counters in the dialog, clear history when sharing changes, revoke consent, close/reload/reopen with default local mode and unchecked sharing. Compare freshly loaded XP and completed counters and a local hash of the visible recent reward rows before/after. This is a sampled UI/owner-context acceptance, **not** a complete Firestore ledger audit or independent deployed-rule proof.
- Separate human acceptance still required: review model tone, safety, relevance, lack of fabricated memories or financial advice, on-device touch/IME/accessibility, GPU and battery, unavailable summary/provider failures and authenticated account-switch isolation. Synthetic CI covers deterministic fallbacks, abort, stale response and role bounds; it does not certify live provider behavior, actual owner isolation for two accounts or all Firestore rules.
- P5.4 remains separate: authorized isolated challenge open/evaluate/replay, exactly one atomic XP award, refreshed UI and independent deployed rules validation. Do not trigger awards from this reflection-only harness.

Only record date, exact verified SHAs, pass/fail/not-run per case, counts of requests and whether counters/recent history matched. No raw tokens, UID hashes, dialogue, provider responses, personal data, screenshots or financial records. A skipped run, unavailable model or failed gate is **not** acceptance. No live run was executed when this infrastructure was introduced.

## 4. Automated offline guard checks

~~~sh
node --test scripts/qa/nuby-live.test.cjs
node --check e2e/nuby.authenticated.spec.cjs
node --check scripts/qa/prepare-nuby-auth.cjs
~~~

The dedicated Nuby browser workflow runs these checks plus the existing synthetic loopback suite, without installing credentials or executing the live spec.
