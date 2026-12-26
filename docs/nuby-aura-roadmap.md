# Nuby — aura de Lita

Keep existing placement and confirmed XP evolution. No independent rewards.

- N1: animated awakening, CSS fallback and reduced-motion crossfade to Three.js. Merged in LTC #380 at `8cd6c2bd975ce5f797f00b2f8cc697b371bae8d8`; documentation and card-statement main checks passed, mobile visual QA pending.
- N2 — implemented, review/CI pending: two-second pointer hold, cancel on movement/cancel, viewport-clamped draggable portal, keyboard alternatives, return to dock, same mounted renderer. Floating is scoped to the existing evolution component (leaving the planner or unmounting returns to dock); no persisted position or new XP. Synthetic tests cover timing, cancellation, drag bounds, keyboard, theme classes and renderer identity/disposal. Real touch, WebGL, narrow viewport and authenticated preview QA remain pending.
- N3: double tap/click or explicit accessible action opens full-screen comic-style 8-bit space with blurred backdrop, focus management, Escape and mobile safe areas.
- N4: opt-in owner-scoped conversational integration with Lita, reflective philosophical tone, verified achievements/goals/learning only, no automatic financial access or writes, no invented memories or XP. Clearly distinguish reflection from advice; preserve consent and privacy.
- N5: mobile/desktop light/dark, reduced motion, touch, keyboard, performance and authenticated QA.

No paid assets required. Next: N3 after review; N4/N5 and all existing release gates remain pending.
