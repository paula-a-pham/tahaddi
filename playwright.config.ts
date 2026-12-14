import { defineConfig, devices } from '@playwright/test'

// Uses the Edge already installed on the computer. Set PW_CHANNEL to use another browser.
const channel = process.env.PW_CHANNEL ?? 'msedge'

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    channel,
  },
  projects: [
    {
      name: 'phone',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    },
    {
      name: 'tablet',
      use: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Edge'], viewport: { width: 1366, height: 768 }, channel },
    },
  ],
  webServer: {
    // Test the built app, as it runs on Vercel (the dev server loads each stylesheet on its own).
    command: 'npm run build && npx vite preview --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: false,
    timeout: 120000,
  },
})
