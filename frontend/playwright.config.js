import { defineConfig, devices } from '@playwright/test'

// Runs against the Vite dev server (which proxies /api to the backend on :8000).
// Public pages use the real backend; signed-in flows mock /api/v1/* per test.
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 2,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:5173',
    trace: 'retain-on-failure',
    // Every test starts with the tracking choice already made (no consent banner over the page);
    // e2e/analytics.spec.js clears it to test the banner itself.
    storageState: 'e2e/consent-decided.json',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
