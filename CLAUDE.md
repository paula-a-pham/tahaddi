# Tahaddi: project context for Claude

Tahaddi is a general quiz competition app that anyone can fully customize. It grows out of the Arabic quiz app "دوري القديسين" (live at https://saints-league-app.vercel.app/), rebuilt from scratch in React. Tahaddi does everything the old app does (2026-12-13). The old app stays live as it is: never change it, its files, or its Vercel project (decided 2026-12-14).

Tahaddi is live at https://tahaddi-app.vercel.app.

This file is the source of truth. Claude's memory doesn't move between computers, so whenever a rule or decision changes, update this file in the same change.

## Rules

### How we work
1. Step by step: finish one thing with the user before starting the next.
2. When the user asks a question, only answer it. No work starts until the user says "go".
3. Ask the user only about big things: what the app does, names, money, and anything hard to change later. For small details, take the simplest way and tell the user in one line.
4. When the user has to choose, list the options, each with its good and bad side, and mark the recommended one.
5. Short, plain English. Lead with the answer. No tables or roadmaps unless asked.
6. When the user adds or changes a requirement, restate it briefly and update this file.

### Database
7a. The database is the user's. Claude may only read from it (for example look at tables, rows, and settings). Every other action is the user's, unless the user says otherwise each time: no changes to data or tables, no applying changes, no test accounts, no deleting. Claude writes the change files (`supabase/migrations/`); the user runs them.

### Git
7. `main` is the live app. `development` holds the latest work.
8. One branch per feature, from `development` (for example `feat/teams`). Before new work on an existing branch, update it with the latest `development`. Small changes that aren't a feature (like docs) go straight into `development`.
9. Every merge goes through a pull request, with a merge commit (never squash, and don't delete the branch). Never merge without the user's OK, each time.
10. Nothing is pushed without the user's go. Before every push, tell the user the branch, the commits, and the files.
11. Commit messages are one short line: `type: what changed` (types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`). Commits made by Claude end with the Co-Authored-By line. Commits use the name and email set in git on the user's computer, with real dates.
12. Keep `README.md` up to date: update it in the same change as the code.

### Code
13. Naming (only our own names; tools keep theirs): folders and files in lowercase with dashes (`team-card.tsx`); components and types in PascalCase; functions and variables in camelCase; hooks start with `use`; fixed values in UPPER_SNAKE_CASE; database names in snake_case, tables in plural.
14. The app is in Arabic only, right to left (no English in the app; the one exception is the English copyright line at the bottom, decided 2026-12-14). All screen text lives in one texts file, so wording is easy to change. What the organizer writes (questions, answers, team names) can be in any language, English included, so fields and the places that show this text use `dir="auto"` to show mixed text the right way. Code, comments, and commits are in English.
15. Secrets never go into the repo (this file included). They live only in `.env` files (kept out by `.gitignore`) and the hosting and GitHub settings. gitleaks checks every commit (`.githooks/pre-commit`, turned on by `npm install`) and blocks it if it finds a secret.
16. `src/` follows Feature-Sliced Design: `app`, `pages`, `widgets`, `features`, `entities`, `shared`. A layer imports only from the layers below it. Folders are created only when the first file needs them.
17. `.gitignore`: tools add their own lines when they're set up; merge them, never replace ours. create-vite overwrites files with the same name, so create the Vite project in a temporary folder and copy its files in.

### Quality
18. Every feature comes with its automatic tests and screenshot checks on phone, tablet, and desktop, in Arabic, right to left. The organizer screen must work well on every size, touch included.
19. Before asking the user for an OK, the checks must be green.
20. Later ideas go in `docs/backlog.md`, one line each: what it is, why it waits, and the date.

## Agreed direction

- React + Vite + TypeScript.
- Arabic only, right to left, like the old app.
- Local-first: everything works without an account and without internet. Accounts are optional: a signed-in user's data syncs to a database when online; without an account, data stays on the device only.
- Fully customizable (rounds, rules, look); themes like Christmas are settings, not separate copies.
- The look is one setting for the whole app (gear button): theme (default or Christmas), the app's name (shown in the top bar; empty = تحدّي), and a logo; the audience screen follows the organizer. No main color choice (decided 2026-12-14).
- No hint texts on the screens (decided 2026-12-20): what they explained is in the guide, opened by the (i) button in the top bar at the part for the current screen (`GUIDE` in the texts file). Kept on screens: errors, warnings, status messages, choices the organizer must make, and the questions rule under "الأسئلة". When a feature changes, update its part of the guide in the same change.
- Scores can be fixed with + and − at any time, even after the match ends (decided 2026-12-20). After the end, the winner follows the scores (the single leader, or a draw when the top is shared), and the saved result updates, keeping the time the match ended.
- Editor question rows (decided 2026-12-17): delete is on the row (no delete or move buttons inside an open question). Questions are reordered only by dragging the row's handle: with a mouse on computers, with a finger on phones and tablets. One save button, in the top bar that stays in view.
- A match has 2 to 6 teams (was 2 to 4; changed 2026-12-17). Each team has a fixed color. In the editor the count shows as the numbers 2–6 under "عدد الفرق".
- Helps are chosen per match, in the match settings, from 5 fixed helps: استشارة صديق، البحث (search in any source; was فتح الكتاب, its saved id stays `book`)، تلميح (the organizer says the hint out loud)، وقت إضافي، حذف إجابتين (takes away 2 random wrong choices; multiple choice with 3 or more choices only). Names and icons are fixed. Each team uses each help once per match, and only one help per question (decided 2026-12-20); every help adds the extra time and gives the points with a help (decided 2026-12-14; البحث and حذف إجابتين added 2026-12-17).
- Times (decided 2026-12-17): the question time, the extra time of a help, and the tie-break question time are 15 to 120 seconds; a value out of range becomes the nearest allowed one.
- Tie-break (decided 2026-12-17): its own settings in its section (question time and points); no helps in the tie-break. Tie-break questions are optional: with none, a tie at the end stays a draw; once there are any, at least 2 per team. Older matches' tie-break takes the match's time and points.
- Match editor: no explaining hint texts under the helps, the tie-break title, or in the save section (decided 2026-12-17).
- Hosting: Vercel, connected to the GitHub repo. Only `main` deploys (the live site); other branches deploy nothing, set in `vercel.json` (decided 2026-12-14).
- Releases: work collects in `development`. Merge `development` into `main` only when the user says to release, and release everything together (decided 2026-12-14).
- Next, in order: go live, then customization, then installing on phones and tablets with full offline use (PWA) (decided 2026-12-13).
- Loading a match that is already in the app (same id) asks the organizer, per match: replace it (it keeps its number), or add the file's copy as a new match with the next free number. "Add as new" is chosen at first (decided 2026-12-14).
- Accounts (decided 2026-12-14): Supabase (project `tahaddi`, Europe). Sign-in with email and password; the email must be confirmed (an activation link, so only real emails get accounts), and "forgot password" sends a link too. Emails go through the user's Gmail (custom SMTP in Supabase, app password; Brevo was preferred but its phone check failed). The account holds the matches and the settings (competition name, app name, theme, logo); a running match stays on its device. Sync: changes upload in the background, the newest change wins, deletes sync too: deleting a match removes its row from the account (decided 2026-12-21; no empty row kept). Safety (2026-12-21): a match is deleted from the account only when the organizer deleted it on the device, and deleted on a device only when the account had it at the last sync and no longer does; when unsure, it is kept and uploaded. Signing in from the account popup closes it once the first sync is done. Match limit (decided 2026-12-21): an account holds at most 25 matches, played ones included; without an account there is no limit. The app blocks a new match, a copy, or a file that does not fit (it says so), the home count shows "n من 25", and the database refuses a 26th too. Signing in on a device whose matches do not all fit with the account's shows a list of all of them, the account's marked "في الحساب": the organizer ticks up to 25 to keep ("تحديد أول 25" ticks the first 25); the rest are deleted from the device and the account. Closing that list cancels the sign-in. Signing in on a device with matches made without an account asks: add them, or remove them from the device. Signing out removes the account's data from the device. Several tabs of the app on one device (fixed 2026-12-21): the device's storage is the truth; the sync reads matches and settings from it, never from a tab's memory, and only one tab syncs at a time. After every change a tab tells the others, and they read it again from the storage. The publishable key lives in `.env.local` and Vercel's settings, never the secret key.
- Ownership (decided 2026-12-14): the app, its name, and the website belong to St. Mary Shoubra, and it is free and non-profit (never sold); the source code is © Paula Ashraf under the Apache License 2.0 (LICENSE + NOTICE: reuse must credit Paula Ashraf, and no rights to the names). The footer is the standard two English lines ("© 2026 St. Mary Shoubra. All rights reserved." / "Source code © 2026 Paula Ashraf"); the details, including "we never sell it and aren't responsible for anyone who does", are in NOTICE.
- Matches are played only on a computer connected to a large screen (decided 2026-12-16). A large screen: the device's screen (not the window) is at least 1024 px on its longest side, and the device has a mouse or trackpad. On phones and tablets the setup, control, and audience screens are off: no start button (a ready match shows a wide edit button), no audience screen button, no running-match bar, no note about it on the home screen (removed 2026-12-16), and links to those screens go home. Home, the editor, history, and every popup work on all devices; setup, control, and the audience screen are designed for large screens only.
- PWA: every file is saved on the first visit; a new version waits and is used the next time the app opens (never reloads during a match); the install button is in the settings, with the Share-menu steps on iPhone (decided 2026-12-14).
- Popups (decided 2026-12-20): in the middle of the screen, no scroll bar; a fixed title bar and a fixed button bar, with only the content between them scrolling. Settings are saved only with "تم"; ✕, Esc, or a click outside leave them as they were (a click outside does nothing once something changed). The account popup has no "تم": each view puts its own buttons in the bottom bar (sign in, make an account, send the link; signed in: sync now and sign out, under rows with the email, sync state and last sync). Yes/no questions (delete a match or a question, end a match, close a running match, start while one runs, delete this device's matches) are app popups, never the browser's box: the question as the title, a short line, "إلغاء" (focused) and a red button; Esc, ✕ or a click outside mean no.

## Not decided yet

- How the Arabic name shows in the app.
