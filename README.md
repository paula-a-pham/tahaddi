# Tahaddi

A quiz competition app that anyone can customize. It works without internet and without an account; an optional account syncs your data when you're online. The app is in Arabic.

## Status

The project is set up (React, Vite, TypeScript), in Arabic, right to left. The app shows only a start page for now.

## Commands

- `npm install`: install everything, and turn on the git hooks.
- [gitleaks](https://github.com/gitleaks/gitleaks) must be installed (Windows: `winget install Gitleaks.Gitleaks`). Before every commit it checks the changes for secrets, and blocks the commit if it finds one.
- `npm run dev`: run the app at http://localhost:5173.
- `npm run build`: build the app into `dist/`.
- `npm run check`: types, lint, Feature-Sliced Design rules, and unit tests.
- `npm run test:e2e`: browser tests on phone, tablet, and desktop sizes, with accessibility checks. They use the installed Microsoft Edge and save screenshots in `screenshots/`.

## Tech stack

- **App:** React 19, TypeScript, Vite, the Cairo font (self-hosted).
- **Checks:** oxlint (lint), Steiger (Feature-Sliced Design rules), gitleaks (secrets).
- **Tests:** Vitest and Testing Library (unit and component), Playwright with axe (browser and accessibility).

## Folders

- `CLAUDE.md`: the project rules and decisions; the source of truth.
- `src/`: the app, in Feature-Sliced Design layers (`app`, `pages`, `widgets`, `features`, `entities`, `shared`). A layer imports only from the layers below it. So far: `app` (start-up and styles) and `shared/texts` (all the Arabic text the app shows). `@/` points to `src/`.
- `e2e/`: the browser tests.
- `public/`: files served as they are (the icon).
- `.githooks/`: the git hooks (`pre-commit` runs gitleaks).

## Branches and commits

- `main`: the live app.
- `development`: the latest work.
- `feat/<name>`: one branch per feature, merged into `development` through a pull request.
- Commit messages are one short line: `type: what changed` (types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`).
