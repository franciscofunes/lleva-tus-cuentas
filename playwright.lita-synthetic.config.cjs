const { defineConfig } = require('@playwright/test');
// Separate from the authenticated suite: no storageState, baseURL or credentials.
module.exports = defineConfig({
 testDir: './e2e', testMatch: '**/lita-experience.synthetic.spec.cjs',
 timeout: 60_000, expect: { timeout: 10_000 }, workers: 1, retries: 0,
 reporter: 'list', outputDir: '.qa-artifacts/lita-synthetic',
 use: { browserName: 'chromium', locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires',
  serviceWorkers: 'block', trace: 'off', screenshot: 'off', video: 'off' },
});
