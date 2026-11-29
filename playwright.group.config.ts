import fs from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// โหลด .env ให้ฝั่ง Playwright test runner อ่าน EXPO_PUBLIC_SUPABASE_* ได้ด้วย
// (ถ้าไม่มีไฟล์ .env จะข้ามไป แล้ว group-realtime.spec.ts จะ test.skip() เอง)
if (fs.existsSync('.env')) {
  process.loadEnvFile('.env');
}

/**
 * ทดสอบ E2E สำหรับ group mode (Supabase Realtime + Postgres)
 * รัน: npm run test:e2e:group (build web พร้อม .env ลง dist-group + serve ที่ port 4598)
 */
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /group-realtime\.spec\.ts/,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4598',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command:
      'npx expo export --platform web --output-dir dist-group --clear && node tests/server/static.mjs dist-group 4598',
    url: 'http://localhost:4598',
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
