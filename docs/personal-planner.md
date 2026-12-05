# Personal planner rollout

New authenticated route /organizacion: daily overview, original daily phrases, three priorities, calendar and dated tasks/events, recurring weekday habits with week/month completion, journal, countdowns, ARS/USD savings goal tracking.

Before deploying publish the two owner-only matches in firestore.rules.personalPlanner inside the existing ruleset (do not replace the ruleset). Check Firebase emulator authorization and deployed rules; no migration or new service is required. The UI never writes the expenses/banks/portfolio collections. Goal contributions are progress only, not actual cash movements. No journal content is sent to Lita.

Phase 1 limitations: no reminder delivery, PIN, bank-linking, recurring tasks, contribution ledger/undo, advanced edits, search, or dashboard integration. Follow-up should cover those features and test real multi-device behavior. Existing navigation remains unchanged except the new protected section. Local test/build not run in connector environment.

## Phase 2
Edit/reschedule entries with atomic removal of old priorities; search across item titles; optional calendar time and in-app day-before/day-of reminders (not background push); existing financial due dates shown read-only; new goal contributions recorded with date and reversible individually. Existing saved totals are preserved, but historical contributions cannot be reconstructed. Ledger capped at 100 entries per goal; no finance balance updates. Publish updated owner-only rules BEFORE enabling writes; older rules reject time/remind/ledger. Still not implemented: recurring tasks, habit reminders, PIN/reauthentication, background push, bank/portfolio linking and full emulator/multi-device checks. No new issues filed.

## Phase 3: recurring tasks and habit reminders
Weekly repeat schedules (all seven days for daily tasks), occurrence-specific completion stored under plannerDays.recurringTaskIds, day-specific priorities and calendar counts. No future occurrence completion; one-off tasks keep existing behavior. Editing a series changes its schedule including historical visibility, without erasing marks. Deleting a series removes it from the UI; historical IDs may remain in daily documents but are filtered. Habits may have an optional reminder time; the bell shows scheduled unfinished habits at/after that local time, while the app is open. No push delivery when closed. Read both today and tomorrow's daily docs before showing repeat reminders; one-off notifications remain independent. Publish updated rule snippet before writes.

## Remaining implementation queue (no new GitHub issues)
1. Daily motivational quote API in Spanish. Candidate: https://www.positive-api.online/phrase/esp (free per provider docs; verify reuse rights, response schema and reliability first). Alternative https://github.com/MCeciliaLuna/phrases-API (public-use claim, verify underlying quote rights). https://quotely.lol/developers offers documented free commercial API access but English content and separate quotation rights; ZenQuotes requires attribution and limits free CORS/traffic. Use a server-side proxy/cache, stable local-date selection, provider attribution, original Spanish offline fallback, bounded response validation, no personal data sent; optional favorites and share/copy later. Do not call an external provider on each render or claim an external quote when falling back.
2. Secure reauthentication / privacy lock, with explicit limits.
3. PWA background push, opt-in and delivery verification.
4. Link savings goals to existing bank and portfolio positions without double counting.
5. Full mobile, authenticated E2E and Firestore emulator verification.
