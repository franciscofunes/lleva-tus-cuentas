# N5.1 — synthetic Nuby browser acceptance

This suite tests the **real** HabitCreature, NubyComic, reflection service, Three.js scene, Tailwind configuration and LTC stylesheet on a loopback-only fixture. It is intentionally distinct from the authenticated Playwright configuration: there is no storageState, Firebase SDK, financial fixture, user account, live Lita call, screenshot, recording or uploaded trace. The fixture aliases only Firebase auth and endpoint URLs at bundling time. It uses fake owner identities and frozen 343 XP / 34 completions. The loopback server serves three static assets only; Playwright intercepts the one synthetic conversation endpoint and rejects all other requests. CSP blocks external connections; remote font imports are removed. No fixture is reachable through production routes.

## Run
Use Node 24 and the locked repository dependencies. Install pinned Playwright separately so the application lockfile and dependencies are unchanged:
~~~sh
npm ci --include=optional --ignore-scripts --no-audit --no-fund
QA_TOOLS="$(mktemp -d)"
npm install --prefix "$QA_TOOLS" --no-save --no-package-lock --ignore-scripts --no-audit --no-fund playwright@1.62.1
node "$QA_TOOLS/node_modules/playwright/cli.js" install chromium
NODE_PATH="$QA_TOOLS/node_modules" node --test e2e/nuby.synthetic.test.cjs
~~~
CI installs Chromium system dependencies with `--with-deps`. An optional `NUBY_CHROMIUM_PATH` selects a local compatible Chromium executable (unset in CI). The dedicated **Nuby browser checks** workflow runs on relevant PRs, main pushes and manual dispatch; no credentials required. It does not replace existing Jest or production build checks.

## Checks
- Light/dark at 360, 390 and 1440 CSS pixels: no horizontal overflow, actual 44px dialog actions, native modal focus/keyboard traversal and Escape focus restoration; no request during guided local reflection.
- Chromium touch input through CDP: short tap does not release; two-second hold launches to lower-left above fixed navigation; drag and docking return; double tap opens dialog; no synthetic habit clicks; transparent gesture tap highlight.
- Consent separate from progress sharing; no request on opt-in alone; valid bounded message roles, UTF-8 request size and multi-turn continuity; reduced-height viewport composer reachability (keyboard approximation only). Changing sharing or leaving clears history. Synthetic verified counters in a response deliberately differ from displayed XP: they must not change it. No browser storage, IndexedDB or unrelated network request.
- Provider failure/retry, manual cancel (must never trigger a new submit), stale response rejection, account switch invalidation.
- Real software-rendered WebGL: same canvas on release/return; count real draw calls to verify dock pauses during reflection, restarts after close, reduced motion stops continuous rendering and overlay/dock canvases dispose on close/unmount. No FPS/device-performance certification.

Three browser-discovered regressions were corrected in the scoped Nuby components: Tailwind 3.3 does not emit the expected `min-h-11` utility, so explicit `min-h-[44px]` actions replace it. React could reuse the cancellation button as the submit button during a native click; a distinct keyed element and preventDefault prohibit inadvertent resubmission. Reparenting during a two-second touch hold could retarget its native click to the newly visible return control; the hold now suppresses that gesture’s click only, preserving new pointer gestures and keyboard activation. No scoring, reward, provider, Firestore or financial logic changed.

## Remaining acceptance
The suite is component-level browser integration, not full authenticated application E2E. Actual Android/iOS touch, visual quality, native keyboard/IME, accessibility audit, device GPU/battery and full page layout remain N5 gates. N5.2 expressiveness and N5.3 dedicated-account real-model/XP acceptance remain separate. Use only an isolated synthetic account for authenticated testing, follow the existing authenticated QA target policy, never store/upload auth state, and obtain actual production evidence before closing P5.4 or N5. No historical XP regrading.

## N5.2.4b — performance and physical-device acceptance

Quality is ephemeral and local to the mounted renderer. Coarse pointer starts at balanced; desktop starts at full. Each quality tier caps draw scheduling, backing resolution and stage-specific particles only:

| Tier | Target FPS | DPR cap | Particle fraction |
|---|---:|---:|---:|
| Full | 30 | 1.5 | 100% |
| Balanced | 24 | 1.25 | 75% |
| Economy | 15 | 1 | 50% |

The controller uses >=1 second windows with at least 12 rAF intervals and 3 draw submissions. An overloaded window has >=25% gaps over 28ms or mean CPU submission >=10ms; healthy means <=8% slow gaps and mean <=5ms. Two overloaded windows downgrade one tier; five healthy windows upgrade one tier up to the initial ceiling. Pausing clears timing windows rather than treating hidden time as pressure. These are engineering heuristics, not GPU or battery measurements. DPR is capped, never increased beyond device DPR. Colors, silhouette, stage and accessory visibility do not depend on quality. A synthetic software WebGL test uses DPR 2 and injects CPU cost, verifies actual canvas dimensions, active particle count, same canvas, capped draw count and offscreen idle. No runtime metric export or browser battery API.

Physical gate (still pending): use the exact deployed LTC SHA and an isolated QA account, never real financial data. On representative Android Chrome and iOS Safari, use equivalent viewport, brightness, battery mode and ambient conditions; record device/browser version, starting tier, 60s idle dock / float / conversation, 60s offscreen and 3 open/close/remount cycles. Capture frame intervals and GPU/main-thread profiling with platform tools, backing resolution and particle count; compare dropped frames and memory after cleanup against the previous release. Repeat comparable sessions (at least 3 per mode) for power/battery, separately measure device idle baseline, avoid claiming battery savings from CPU submission or short percentage changes alone. Verify visible focus, 44px actions, long press/drag/double tap, screen reader names, light/dark, reduced motion, no extra context, no changes in verified XP. Record aggregate results only, no screenshots with personal data or persistent identifiers. If quality or battery results regress, adjust the bounded policy after evidence. This is not a physical-device or WCAG certification.

## N5.3a authenticated infrastructure (not a live result)

See [isolated Nuby authenticated QA](nuby-authenticated-qa.md) for the separately opted-in local real-model harness, owner-matched read-only history preflight, fixed three-call limit, consent, response and XP/history invariants. CI executes only its offline guard tests and syntax checks; the existing loopback fixture never receives credentials. Live run, model review and physical-device/P5.4 acceptance remain pending.
