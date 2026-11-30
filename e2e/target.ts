// Where the end-to-end tests run.
//
// - By default, the local dev server (`npm run dev`, port 3000) and the local backend (port 8080)
//   with its local database.
// - With E2E_TARGET=production, the live site and backend, signed in as two test accounts
//   (e2e-desktop@example.com and e2e-mobile@example.com). Their password comes from E2E_PASSWORD and
//   is never written to the repo; the first run creates the accounts.

export interface Target {
  name: 'local' | 'production';
  /** The site under test. */
  site: string;
  /** The backend it calls. */
  api: string;
  /** The test accounts' password (only the local one has a fixed value). */
  password: string | undefined;
  /** How long the backend may take to answer its first request: Render's free plan sleeps. */
  wakeMs: number;
}

export const TARGET: Target =
  process.env['E2E_TARGET'] === 'production'
    ? {
        name: 'production',
        site: 'https://neolevelup.vercel.app',
        api: 'https://skilltracker-api-2ae9.onrender.com',
        password: process.env['E2E_PASSWORD'],
        wakeMs: 120_000,
      }
    : {
        name: 'local',
        site: 'http://localhost:3000',
        api: 'http://localhost:8080',
        password: 'correct-horse-42',
        wakeMs: 5_000,
      };
