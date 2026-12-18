# Lita Experience 2.0 — isolated rendered QA

The synthetic Chromium suite renders the actual HabitChallenge, HabitLearningAnalytics, GenericModal, theme hook and app CSS/Tailwind configuration. Only habitChallengeService is replaced at bundle time. The browser uses a reserved fake origin with intercepted responses, rejects other requests and disables service workers. No Firebase authentication, Firestore write, model call or production account. External Google font imports are excluded; their loaded typography is not verified.

## Coverage

- 320, 390, 1440, 1728 CSS pixels × light/dark: explicit consent, question and answer UI, long feedback, confirmed fixture XP, collapsed answer, closing and restoring focus, review queue and due/future distinction.
- Computed modal extent, internal/document horizontal overflow, 44px close control, title/close spacing and primary text-to-dialog contrast (not a complete WCAG assessment).
- Browser keyboard Tab/Shift+Tab, closed disclosure, nested Escape, scroll-lock lifecycle and invoking focus.
- Simulated visualViewport contraction/restoration and input identity/draft retention. Chromium layout is real; OS keyboard and mobile browser chrome are not.

## Run locally

```sh
npm ci --ignore-scripts
npm install --no-save --package-lock=false --ignore-scripts @playwright/test@1.56.1
npx playwright install chromium
npx playwright test --config=playwright.lita-synthetic.config.cjs
```

CI: Lita synthetic browser QA. Synthetic-only consent, feedback and learning screenshots are retained for 7 days in its Actions artifact. Review individual images for hierarchy and cropping; passing geometry assertions alone are not visual approval.

## Still required for final acceptance

Use the existing authenticated QA setup with a synthetic sign-in and permitted preview. Verify the actual PersonalPlanner and Preferences screen, synchronized data, priority writes, progress history and the deployed cross-origin Lita chat. Test physical Android and iOS keyboards, screen-reader announcements, touch targets and contrast across interactive states. No personal account or real chat history belongs in CI artifacts. See [authenticated QA](financial-ui-visual-qa.md) and [Lita host integration](lita-ux-229.md).
