# SkillTracker-UI

The Angular frontend of SkillTracker (NeoLevelUP), live at https://neolevelup.vercel.app.
Signed-out visitors get a Snake game; signing in leads into the app: TheSWEguide's Java, DSA, LLD and
HLD lessons, practice and interview prep, and a Mock Interview tab. How it got here is in
[docs/plan.md](docs/plan.md).

- Angular 21 (standalone components, `@angular/build:application`), Tailwind CSS 4
- Backend: [SkillTracker-Srcv](../SkillTracker-Srcv) (Spring Boot), on Render, with a Neon PostgreSQL database
- Hosting: Vercel (static files only; see [Deploying](#deploying))

## Running locally

Use Node 24 (`package.json` → `engines`). Angular 21 doesn't support Node 26 yet: it runs, with warnings.

```bash
npm install
npm run dev        # uses the LOCAL backend (http://localhost:8080) -> local PostgreSQL
npm run dev:live   # uses the LIVE backend (https://skilltracker-api-2ae9.onrender.com) -> live database
```

Both serve the app on `http://localhost:3000`. The backend is chosen at build time via
`src/environments/environment*.ts` (see `fileReplacements` in `angular.json`); `npm run build`
(production) always uses the live backend.

- `npm run dev` needs `SkillTracker-Srcv` running locally (`docker compose up -d`, then
  `mvn spring-boot:run`; see its README).
- `npm run dev:live` needs the live backend's `FRONTEND_URL` (set on Render) to include
  `http://localhost:3000`, otherwise the browser blocks the requests with a CORS error.

## Lesson content

`content/` holds the Java, DSA, LLD and HLD lessons, problems and cheat sheets. They are Markdown
bodies plus TypeScript curriculum metadata, copied from TheSWEguide and edited here now. The content
build turns them into JSON the app loads:

```bash
npm run validate   # checks the content: curriculum vs bodies, links, widget blocks, animations
npm run content    # writes public/content/** and public/search-index.json (skipped when nothing changed)
```

- Both run automatically: `npm run build` validates and builds the content first, and `npm run dev`
  builds it if needed. The output is git-ignored.
- Each lesson, problem and cheat sheet becomes one file, `public/content/<topic>/<lessons|problems|cheatsheets>/<slug>.json`.
  It holds the page's HTML, highlighted at build time with Shiki, plus the data of its interactive
  widgets (`src/lib/content/doc.ts`).
- The build lives in `tools/content`. The framework-free code it shares with the app is in `src/lib`
  (Markdown helpers, widget parsers, the animation scenes' logic, search scoring).
- How to write content: [docs/authoring-content.md](docs/authoring-content.md) and
  [docs/authoring-animations.md](docs/authoring-animations.md).

## Tests

```bash
npm test           # Angular unit tests (ng test), then the content tests (Vitest in Node, tools/tests)
npm run e2e        # end-to-end tests (Playwright, desktop Chrome and a Pixel 7)
```

- `npm run e2e` starts `npm run dev` itself, or reuses one already running on port 3000.
- The signed-in tests need the local backend on port 8080, and skip themselves when it isn't running.
- They use one test account per Playwright project in the local database, `e2e-desktop@example.com`
  and `e2e-mobile@example.com`, created on the first run. Progress is saved to the account, so the
  two projects each need their own.
- `e2e/global-setup.ts` signs both accounts in once and keeps the tokens in
  `e2e/.auth/tokens.local.json` (git-ignored) while they're valid (a day).
- The backend allows 20 login attempts per 15 minutes from one address. The sign-in tests use 6 per
  run, so after about three runs in 15 minutes they fail with 429. Restarting the local backend
  resets the limit.
- On Node 25 and later, `src/test-setup.ts` restores the simulated browser's `localStorage`, which
  Node's own `localStorage` global would otherwise hide.

**Against production.** The same tests can run against the live site and backend (`e2e/target.ts`),
signed in as the same two test accounts there. Their password isn't in the repo: set it yourself, in
your own terminal, before the run (PowerShell):

```powershell
$env:E2E_TARGET = 'production'; $env:E2E_PASSWORD = Read-Host 'Test accounts password'; npm run e2e
```

- The first run creates the two accounts with that password; later runs sign in with it.
- Each run resets those accounts' notebooks and some of their progress, and books and scores one
  session on each, so use them only for testing.
- The backend may take up to two minutes to wake up first (Render's free plan).
- The tokens are kept in `e2e/.auth/tokens.production.json` (git-ignored).

## Deploying

Vercel builds and serves the app from this repository ([vercel.json](vercel.json)):

- **Build:** framework preset Angular, build command `npm run build`, output directory `dist/browser`.
- **Routing:** every path without a file falls back to `index.html`, so deep links like `/java/generics-basics` work on refresh.
- **Branches:** production comes from `main` and is served at https://neolevelup.vercel.app. Every
  other branch gets a preview URL, and the `dev` branch keeps a stable one:
  `https://<project>-git-dev-<team>.vercel.app`. Preview URLs ask for a Vercel sign-in (deployment
  protection); the production domain doesn't.
- **Order:** when a change needs a new backend route, merge the backend's `dev` into `main` first and
  let Render deploy it. The live backend answers 404 for a path it doesn't have, and the app shows
  "Not saved".

**Analytics.** Vercel Web Analytics and Speed Insights come from Vercel's packages
(`@vercel/analytics`, `@vercel/speed-insights`), started in `src/main.ts`.
- Production builds report to the deployment's `/_vercel/` endpoints. Dev builds load Vercel's debug
  scripts, which only log to the console.
- Browsers driven by automation (the e2e tests, also when they run against production) load neither,
  so test runs don't count as visits.
- Neither records a URL's `#…` part: right after Google sign-in it holds a one-time code
  (`src/lib/analytics.ts`).
- Both are turned on in the project's dashboard (the **Analytics** and **Speed Insights** tabs).
- The packages list other frameworks as optional peers, which npm can't fit beside this project's
  Vite. Adding another Vercel package needs `npm install --legacy-peer-deps`; a plain `npm install`
  works.

**Security headers.** `vercel.json` sends these with every response:
- a Content-Security-Policy;
- `X-Frame-Options: DENY`;
- `X-Content-Type-Options: nosniff`;
- a referrer policy, a permissions policy and `Cross-Origin-Opener-Policy`.

How the policy works:
- **Scripts** come only from the site itself. Two pieces of inline code are allowed by their SHA-256 hash:
  - the theme script in `src/index.html`;
  - the `onload` handler that Angular's critical-CSS inlining adds to the stylesheet link. This one needs `'unsafe-hashes'`, which allows hashed handlers only.
- **If either changes without its hash, the browser blocks it:** the wrong theme flashes, or pages lose their styles. Two checks catch this:
  - `npm run build` checks the built `index.html` afterwards (`tools/csp/check-build.ts`, run as `postbuild`, so also on Vercel). It fails and prints the hash to add.
  - `npm test` checks the theme script, and that `connect-src` includes the API host from `src/environments/environment.ts`.
- **New hosts:** a new backend host, or any outside script, image or font host, needs adding to the policy as well.

The backend only accepts calls from origins listed in its `FRONTEND_URL` (Render → the service →
Environment, comma-separated). Add the production URL and the `dev` preview URL there, and leave
`localhost` out. The same list decides where Google sign-in may return.

## Layout

- `src/app/app.routes.ts`: the routes, in two frames:
  - the public pages, always dark (`layouts/game-layout`): Snake (`/home`) and `/login`;
  - the signed-in app, light or dark (`shell/`, with the ⌘K search): `/learn`, the topic pages
    (`/java`, `/dsa`, `/lld`, `/hld`), their lessons (`/java/generics-basics`), practice problems
    (`/lld/problems/parking-lot`) and DSA's cheat sheets, the animations (`/visualize`), and
    `/mock-interview`. Signed-out visitors are sent to `/login?returnUrl=…` and come back afterwards.
  - The old app's `/dashboard` and `/roadmaps` were removed in Phase 6b; they lead to `/learn`.
- `src/app/pages`: the signed-in pages. `pages/article` holds what lessons, problems and cheat sheets
  share: the three-column layout, the sidebars, and the body renderer, which mounts the interactive
  parts into the build's HTML. `src/app/widgets`: those parts (quiz, drill, checklist, estimator).
  `src/app/viz`: the animation player, its seven scenes, and the FLIP motion they move with.
  `src/app/ui`: smaller shared pieces (progress bars and icons, topic glyphs, the hub's map, and
  `markdown.component.ts`, which shows Markdown the learner wrote).
- The revision notebook (Java, LLD, HLD): `src/app/notebook` holds its tools on lesson and problem
  pages (bookmarks, the "difficult" and "revisit" flags, "My notes"), and `pages/notebook` the
  notebook page (`/java/notebook`), with backup export and import. Backups use TheSWEguide's format
  (`src/lib/progress/backup.ts`), so its backups import here.
- `pages/interview`: Java's interview question bank (`/java/interview`), each question practised
  with a draft, hints, the model answer and a self-rating, kept in the notebook. The content build
  renders the bank into `public/content/java/interview/<topic>.json`.
- `pages/interview/mock`: LLD's and HLD's timed mock interviews (`/hld/interview/url-shortener`):
  clarifying questions answered from the problem's script, a phase-by-phase draft with hints and
  the reference, the architecture or class diagram with a live preview, and a self-evaluation on
  the rubric. Attempts are kept with the account. The content build parses each written problem's
  breakdown into `public/content/<lld|hld>/interview/<slug>.json`; the kits (phases, budgets,
  guidance, rubric, keyword matching) are in `src/lib/interview/mock.ts`.
- `pages/mock-interview`: the Mock Interview tab (`/mock-interview`). It links to the practice above,
  with how far the learner has got and the interviews they left unfinished, and holds the scheduler
  for sessions with a person (book one, then score it 1–5 with notes; `GET`/`POST /api/interviews`,
  `PUT /api/interviews/{id}/feedback`).
- `pages/progress`: each topic's progress dashboard (`/java/progress`). `pages/dsa`: DSA's coding
  questions (`/dsa/problems`, status, revisit flag and notes per LeetCode question; helpers in
  `src/lib/dsa`) and its interview notes (`/dsa/notes`), which DSA has instead of a notebook.
- `src/app/core`: the theme, the learner's progress, notebook, checklist ticks and mock-interview
  attempts, the generated content files and their route resolvers, scrolling and page titles.
  Progress, the notebook and the interviews are kept in this browser per account
  (`user-storage.ts`) and saved to the account in the background (`state-sync.service.ts`,
  `GET`/`PATCH /api/state`). The header shows whether the latest changes have been saved.
- `src/lib/markdown/client.ts`: notes and saved answers are Markdown. They are rendered in the
  browser by building the page elements from the parsed Markdown against an allowlist, never by
  using the text as HTML.
- `src/app/components`: the screens from before the redesign: Snake (`home`) and `login`.
- `src/app/services`: API access and the sign-in state (`auth.service.ts`).
- `src/app/interceptors`: add the backend origin and the token to `/api` calls, and sign out on a 401.
- `src/styles.css`: TheSWEguide's design tokens (light and dark), fonts and typography.
- `public/`: files served as they are (`assets/logo.svg`).
- `e2e/`: Playwright tests.
- `docs/plan.md`: the plan.
