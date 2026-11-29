import { defineConfig, devices } from '@playwright/test'

// The UI and API must already be running. No webServer is started here on purpose.
export default defineConfig({
  testDir: './e2e',
  // All tests share one warehouse database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [
    ['list'],
    ['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || 'test-results/report.json' }],
  ],
  // Test artifacts live apart from the JSON report so that clean-up does not remove it.
  outputDir: 'test-results/artifacts',
  use: {
    baseURL: process.env.UI_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:5173',
    // Traces and videos are off because they would record typed passwords.
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
