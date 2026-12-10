# LTC$ — External notifications and PWA decision record

Status: research / **not shipped**. Updated 2026-10-18. Owners: LTC$ (React/Firebase) and Lita (Next.js/Vercel).

## Current behavior and goal

LTC already has an installable **manifest** (`public/manifest.json`), icons and HTTPS at `llevatuscuentas.vercel.app`. That **does not mean offline mode or background Web Push is implemented**. As of this decision, LTC displays owner-local bell notices, in-session toast events and optional browser notifications only while open. No phone or email should ever be sent without an explicit user opt-in.

Desired experience: user imports current card consumption from home-banking screenshots, chooses a personalized ceiling after reviewing PDF history and Lita suggestions, and receives an actionable external warning **only after** a server-side, idempotent evaluator detects a new threshold event. The savings message is a prompt to review the app, never authoritative bank advice.

## Capability by channel (verified 2026-10-18)

| Option | Realistic free tier / cost | App closed? | Recommendation |
| --- | --- | --- | --- |
| Standards-based PWA Web Push + **Firebase Cloud Messaging (FCM)** | Cloud Messaging itself is listed as **no-cost**. Firebase Authentication/Firestore reads, secure backend compute and Vercel Functions have their **own** limits/billing. | Yes on supported browser/device once subscribed and permitted | **First choice** for LTC given existing Firebase identity and Android/Chrome, server can reside in Lita |
| **Resend** transactional email | $0 starter, **3,000 emails per month, max 100 per day**; verified sending domain required | Yes | **Second choice**, opt-in digest or only critical alerts |
| **Brevo** transactional email | Free plan permits **300 emails/day**, branding and other limits apply | Yes | Alternative if domain/volume needs favor Brevo |
| **OneSignal** Web Push | Free offering and platform limits can change; 2026 changes include mobile MAU cap. Reconfirm specifically **web** subscribers/quotas before provider lock-in | Yes when correctly integrated | Simpler managed alternative but adds identity/token integration and vendor dependency |
| **Twilio** SMS to Argentina | **Pay-per-message, not an ongoing free tier**. Official public page lists approx. **US$0.1034 per outbound SMS segment** via international number, plus number/carrier fees and possible trial restrictions | Yes | **Not recommended** as default for frequent budget warnings; consider only explicit paid critical fallback |

Official references:
- FCM: https://firebase.google.com/pricing/ and https://firebase.google.com/docs/cloud-messaging/web/get-started
- Apple Home Screen Web Push (iOS/iPadOS 16.4+): https://webkit.org/blog/13878/
- Apple Web Push backend requirement: https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers
- Resend: https://resend.com/pricing
- Brevo: https://help.brevo.com/hc/es/articles/208580669-FAQ-Cu%C3%A1les-son-los-l%C3%ADmites-del-plan-Gratis
- Twilio AR: https://www.twilio.com/en-us/sms/pricing/ar
- Vercel Cron: https://vercel.com/docs/cron-jobs/usage-and-pricing and https://vercel.com/docs/cron-jobs/manage-cron-jobs

## Technical path to real PWA push

1. **Feature-detect** `'serviceWorker' in navigator`, `'PushManager' in window` and `'Notification' in window`; request permission **only upon user action**, never on first load. Apple iOS/iPadOS Web Push requires Home Screen-installed web apps (iOS 16.4+); Android/Chrome supports Web Push on HTTPS with the appropriate browser settings. Battery/OS and browser restrictions may still delay notifications.
2. Register a **stable, limited service worker** at LTC's origin (avoid interfering with Firebase login and SPA navigation). It receives push events with a privacy-safe message, opens `/bancos` on tap and handles subscription updates/revocations.
3. Generate FCM/VAPID client subscriptions per device. Store **only token, timestamps and delivery prefs** under strict `users/{uid}/pushSubscriptions/{deviceId}` rules. Protect against cross-user access and permit device-level revoke/logout cleanup. Do **not** commit tokens or put server credentials into `REACT_APP_*` values; VAPID public key is intentionally public.
4. Implement an authenticated *server-side* dispatcher in **Lita Next.js/Vercel**, using Firebase Admin/service account available only in Vercel server environment. Never trust client-supplied user IDs, ceiling ratios or message amounts. Fetch authorized user data using server rules, apply deterministic card-budget evaluation and check active preferences.
5. Persist an idempotent **delivery outbox** key `uid:currency:billing-window:level:channel`; use a transaction / lease and TTL, suppress repeats after a user acknowledged a warning, handle token expiry, failures and retries. **Never include bank names, balances or exact amounts in push lock-screen body by default**. CTA links to authenticated LTC instead.
6. Trigger on a **trusted event** following snapshot/charge import or a scheduled backend check for due dates. There is no automatic event when a user makes a purchase at the bank without uploading a new screenshot. Vercel Cron Pro supports frequent runs; Hobby timing restrictions are stricter. Authenticate scheduled invocations with `CRON_SECRET` and enforce rate limits, budgets and observability.
7. Offer explicit controls: per-channel opt-in/off, critical-only vs early-warning, quiet hours/time zone, digest frequency, test notification and revoke all devices. SMS must be off unless user separately opts into paid messaging.
8. Add integration tests for users changing devices, logouts, lost permissions, per-user authorization, duplicate imports, retry/idempotency and privacy-safe lock screen. Monitor delivery success, not just job execution.

```mermaid
flowchart LR
    A[Approved LTC screenshot / card charge] --> B[(Owner Firestore data)]
    B --> C[Trusted Lita evaluator]
    C --> D{New threshold crossing?}
    D -->|No| E[No message]
    D -->|Yes| F[(Idempotent delivery outbox)]
    F --> G[FCM Web Push]
    F --> H[Resend email if opted in]
    G --> I[Device service worker]
    I --> J[Open authenticated LTC card guardrails]
```

## Decision

**Do not implement an SMS sender or pretend that the existing browser Notification constructor is background push.** Adopt PWA + FCM first once the Lita backend is configured; email via Resend can be a low-cost optional fallback. No new keys, Firestore rules, PWA push registration or external messaging transport is deployed by this PR. The currently shipped bank alert and its thresholds remain deterministic and available in-app.

## Phase 1 implementation (2026-12-05)
Lita PR #52 adds actual FCM subscription and static test endpoint. LTC adds bundled same-origin service worker, account settings, opt-in browser permission, per-device preferences, test/revoke and installation instructions. No scheduled dispatch yet. Configure public REACT_APP_FCM_VAPID_KEY in LTC Vercel and dedicated LTC_PUSH_SERVICE_ACCOUNT_JSON in Lita Vercel (server only; IAM Firestore User and Firebase Cloud Messaging API Admin). Publish firestore.rules.push as backend-only denies; do not expose device token or rate collections via wildcard rules. Preferences saved now but only test push implemented; sign-out/lock intentionally leaves opt-in subscription active, disable before sharing a browser. FCM acceptance does not prove delivery. No offline financial cache. Verify Android, installed iOS and token rotation before enabling automatic dispatch. See docs in Lita. No issues.

## Phase 2 — scheduled dispatch
Lita #53 adds protected POST /api/ltc/push/dispatch and a GitHub Actions workflow every 15 minutes (best effort). LTC worker accepts fixed tasks/habits/finance messages; click opens allowlisted organization/habit/transactions routes. No sensitive data in notification payload. Publish both new backend-only denies in firestore.rules.push. Set the same random LTC_PUSH_CRON_SECRET (32+ characters) in Lita Vercel production and Lita GitHub Actions secrets ONLY after deploying this worker and verifying FCM test delivery. Existing subscribers may need to reopen LTC to update their worker. Default 09:00 Argentina for untimed items, task time for timed reminders; financial reminders once per item/day in lead window. No daily quote dispatch yet. Bounded six devices per sweep, 300 rows per source, 90-day stale registration threshold, at-most-once attempt per item/device/day; not precise delivery or unlimited scale. No new issues.

## Phase 3 — daily quote push
Opt in to Frase del día per device; independent Personalizar con Lita enables background AI. Generic phrases share the fallback catalog/UID/day selection with Lita, require no provider or context reads; personalized phrases reuse the saved quote in plannerQuotes when the in-app personalization is enabled. Without in-app opt-in the card continues to show the generic phrase. 09:00 Argentina best effort. Notification body is bounded and validated, routes remain fixed. Existing rules/credentials suffice; quote history/favorites are a separate phase. Personalization consent is separate from the in-app toggle, and disabling a device stops future sends, not notifications already delivered. No issues.

## Independent preferences and activation
Device settings distinguish browser subscription activation from preference saving. Unregistered users can save choices in localStorage scoped by account/browser even when VAPID is missing, without sending a request or granting permission. Registered users save via the authenticated Lita `preferences` action (no token rotation); success only after server confirmation. Disabling quote clears background personalization. The Home quote preference is separate. Deploy Lita PR #62 before this client; configure the public VAPID key in LTC Vercel Production and rebuild. Actual delivery requires the FCM API IAM role and configured dispatch schedule. No new Firestore rules.

## Test feedback and delivery diagnosis
The test action shows pending, error or FCM acceptance immediately beside the button. While the app is open, the real Firebase foreground callback can additionally confirm browser receipt and whether the notification display request succeeded. This does not prove the OS displayed a banner, and a background receipt is not confirmed by the open screen. The network call is bounded at 35 seconds. Expired registrations allow explicit reactivation. Requires Lita diagnostic PR #63 for detailed FCM errors; no new rules.
