import { defineConfig, devices } from '@playwright/test';

// Locally you can point at an installed Chrome with CHROME_PATH=/path/to/chrome.
const executablePath = process.env.CHROME_PATH || undefined;

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    bypassCSP: true, // lets axe inject its script; the page's own CSP is checked separately
    launchOptions: { executablePath, args: ['--no-sandbox'] },
    trace: 'retain-on-failure',
  },
  // Tests run against the built site (_site), the same files that get deployed.
  webServer: { command: 'bash scripts/build.sh && python3 -m http.server 4173 -d _site', port: 4173, reuseExistingServer: !process.env.CI, timeout: 120_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
