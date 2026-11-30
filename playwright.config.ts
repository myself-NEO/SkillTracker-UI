import { defineConfig, devices } from '@playwright/test';
import { TARGET } from './e2e/target';

/**
 * End-to-end tests, by default against `npm run dev` (ng serve on port 3000), which talks to the
 * Spring Boot backend on http://localhost:8080. The sign-in tests need that backend running
 * (SkillTracker-Srcv: `docker compose up -d`, then `mvn spring-boot:run`) and skip themselves when it
 * isn't. With E2E_TARGET=production they run against the live site and backend instead (e2e/target.ts).
 */
const local = TARGET.name === 'local';

export default defineConfig({
  testDir: './e2e',
  // Signs the test accounts in once per run (e2e/backend.ts).
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  // More workers queue up client navigations on the dev server and time out.
  workers: 4,
  reporter: 'list',
  // The live site is further away than the dev server.
  timeout: local ? 30_000 : 60_000,
  expect: { timeout: local ? 5_000 : 10_000 },
  use: {
    baseURL: TARGET.site,
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } }
  ],
  // The dev server only for local runs; production is already up.
  webServer: local
    ? {
        command: 'npm run dev',
        url: 'http://localhost:3000',
        reuseExistingServer: true,
        timeout: 180_000
      }
    : undefined
});
