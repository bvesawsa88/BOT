// Playwright — เทสต์ UI ผ่านเบราว์เซอร์จริง: `npm run test:e2e`
// เบราว์เซอร์ติดตั้งไว้ใน node_modules (PLAYWRIGHT_BROWSERS_PATH=0) ไม่ต้องโหลดแยก
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || '0';

const { defineConfig, devices } = require('@playwright/test');

const PORT = +(process.env.E2E_PORT || 3100);

module.exports = defineConfig({
  testDir: './e2e',
  timeout: 30000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'node server.js',
    env: { PORT: String(PORT) },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 60000,
  },
});
