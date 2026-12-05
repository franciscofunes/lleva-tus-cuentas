# Personal planner rollout

New authenticated route /organizacion: daily overview, original daily phrases, three priorities, calendar and dated tasks/events, recurring weekday habits with week/month completion, journal, countdowns, ARS/USD savings goal tracking.

Before deploying publish the two owner-only matches in firestore.rules.personalPlanner inside the existing ruleset (do not replace the ruleset). Check Firebase emulator authorization and deployed rules; no migration or new service is required. The UI never writes the expenses/banks/portfolio collections. Goal contributions are progress only, not actual cash movements. No journal content is sent to Lita.

Phase 1 limitations: no reminder delivery, PIN, bank-linking, recurring tasks, contribution ledger/undo, advanced edits, search, or dashboard integration. Follow-up should cover those features and test real multi-device behavior. Existing navigation remains unchanged except the new protected section. Local test/build not run in connector environment.

## Phase 2
Edit/reschedule entries with atomic removal of old priorities; search across item titles; optional calendar time and in-app day-before/day-of reminders (not background push); existing financial due dates shown read-only; new goal contributions recorded with date and reversible individually. Existing saved totals are preserved, but historical contributions cannot be reconstructed. Ledger capped at 100 entries per goal; no finance balance updates. Publish updated owner-only rules BEFORE enabling writes; older rules reject time/remind/ledger. Still not implemented: recurring tasks, habit reminders, PIN/reauthentication, background push, bank/portfolio linking and full emulator/multi-device checks. No new issues filed.
