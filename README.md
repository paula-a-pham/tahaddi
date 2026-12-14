# Tahaddi

A quiz competition app that anyone can customize. It works without internet and without an account; an optional account syncs your data when you're online. The app is in Arabic.

## Status

Rebuilt from the old app (which stays live as it is). It does everything the old app does:
- the matches list (make, copy, and delete matches, saved on the device);
- the question editor (4 question types, tie-break questions, what is missing before saving, reordering, and copying questions from other matches);
- the settings (this year's competition name; per match: number of teams, times, and points);
- running a match (team names, the question board, timer, helps, judging, 3-2-1 reveal, timeouts, tie-break, fixing scores by hand, sounds and effects; a running match survives a reload);
- the audience screen (`display.html`, opened in a second window for the projector: results board, question board, timer, answers only after the result, effects; the organizer's button shows if it's connected);
- the history of played matches, and backup files (save all, download one match, load from a file). The files use the old app's format, so matches move between the two. When a loaded match is already in the app, you choose: replace it, or add the file's copy as a new match (chosen at first).

Accounts (optional): sign in with email and password (account button in the top bar); a new account works once its activation link (sent by email) is opened, to save your matches and settings in your account and open them on any device. Changes sync in the background, offline changes upload later, and the newest change wins. Without an account everything stays on the device. Signing in on a device with matches made without an account asks whether to add them to the account; signing out removes the account's data from the device (it stays in the account).

Install and offline: the app installs on phones, tablets, and computers (settings → تثبيت التطبيق; on iPhone from Safari's Share menu), and after the first visit it works without internet, the audience screen too. A new version downloads in the background and is used the next time the app opens, so it never reloads during a match.

Customization so far:
- the look (gear button): a theme (default or Christmas, with snow and Christmas sounds), the app's name, and your own logo; the audience screen follows it;
- the helps (match settings): each match chooses which of 4 helps teams get: استشارة صديق، فتح الكتاب، تلميح، وقت إضافي. Matches made before keep the two old ones.

## Commands

- `npm install`: install everything, and turn on the git hooks (skipped where there is no git, like on Vercel).
- [gitleaks](https://github.com/gitleaks/gitleaks) must be installed (Windows: `winget install Gitleaks.Gitleaks`). Before every commit it checks the changes for secrets, and blocks the commit if it finds one.
- `npm run dev`: run the app at http://localhost:5173.
- `npm run build`: build the app into `dist/`.
- `npm run check`: types, lint, Feature-Sliced Design rules, and unit tests (including a check that every stylesheet closes its blocks).
- `npx playwright test e2e/tour.spec.ts`: a screenshot of every screen in both themes at every size, in `screenshots/<size>/tour/`, to look at before a release.
- `npm run test:e2e`: builds the app, then runs browser tests on it at phone, tablet, and desktop sizes, with accessibility checks. They use the installed Microsoft Edge and save screenshots in `screenshots/`.

## Tech stack

- **App:** React 19, TypeScript, Vite, the Cairo font (self-hosted).
- **Data on the device:** Dexie (IndexedDB) for saved data, Zustand for what the screens show.
- **Accounts and sync:** Supabase (sign-in, Postgres with Row Level Security); the database setup is in `supabase/migrations/`. The app needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`; on Vercel in the project's Environment Variables). Without them there are no accounts.
- **Install and offline:** vite-plugin-pwa (a service worker saves every file; the app icons are in `public/icons/`).
- **Checks:** oxlint (lint), Steiger (Feature-Sliced Design rules), gitleaks (secrets).
- **Tests:** Vitest and Testing Library (unit and component), Playwright with axe (browser and accessibility).

## Folders

- `CLAUDE.md`: the project rules and decisions; the source of truth.
- `docs/backlog.md`: ideas for later.
- `src/`: the app, in Feature-Sliced Design layers. A layer imports only from the layers below it. `@/` points to `src/`.
  - `app/`: start-up and the shared styles (`app/display/` starts the audience screen).
  - `pages/`: one folder per screen (`home`, `editor`, `setup`, `control`, `history`, and `display` for the audience screen).
  - `widgets/`: big blocks used by screens (`topbar`).
  - `features/`: user actions (`run-game`: the match rules, the running match, its clock, and the link to the audience screen; `import-export`: backup files).
  - `entities/`: the data and its rules (`match`: the match, its questions, and saving them; `competition`: this year's competition name; `look`: theme, app name, and logo).
  - `shared/`: `texts` (all the Arabic text), `db` (the local database), `ui` (icons, messages, dialogs), `router` (which screen is shown, kept in the address), `display-protocol` (the messages between the organizer and the audience screen), `lib` (small helpers, sounds, and effects).
- `e2e/`: the browser tests.
- `public/`: files served as they are (the icon, and the sounds in `sounds/`).
- `.githooks/`: the git hooks (`pre-commit` runs gitleaks).

## Hosting

Vercel, connected to this repo: only `main` deploys, and it is the live site. Pushes to `development` or any other branch deploy nothing (`vercel.json`: `git.deploymentEnabled`). Vercel finds the Vite setup by itself (build: `npm run build`, output: `dist/`, with `index.html` for the organizer and `display.html` for the audience screen).

## Branches and commits

- `main`: the live app.
- `development`: the latest work.
- `feat/<name>`: one branch per feature, merged into `development` through a pull request.
- Commit messages are one short line: `type: what changed` (types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`).

## Copyright and license

- The Tahaddi app, its name, and its website are owned by **St. Mary Shoubra**. Tahaddi is free and non-profit: it is not sold to anyone, and no profit is made from it.
- The source code is © 2026 **Paula Ashraf**, licensed under the [Apache License 2.0](LICENSE). Anyone may use the website. Anyone may reuse the code, but must keep the copyright notices and the [NOTICE](NOTICE) file, and must not present it as their own work. The license gives no right to use the names.
- St. Mary Shoubra and Paula Ashraf never sell Tahaddi. Anyone who sells it, or a copy or changed version of it, does so on their own, without our permission, and we are not responsible for it.
