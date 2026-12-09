# WeekFlow
**Author: Andrei Ando**

A minimalist weekly planner for iPhone and iPad, built as a PWA. Tasks by day, a full calendar, and push reminders. Sign-in is required and each person has a private account.

Live site: https://andoandrei.github.io

## Features
- Weekly task view (Monday to Sunday): complete, swipe to delete, long-press to edit, drag between days, undo
- Unfinished tasks roll over when a new week starts
- Calendar with Month, Week, Day and List views, plus event search
- Events with time, all-day option, colour, notes and reminder
- Repeating events: daily, weekly, monthly or yearly, with an optional end date
- Edit or delete "This event only" or "All events"
- Quick add: type "Gym every Monday 7am remind me 1 hour before" and review before saving
- "Also make it a task" switch on events, one task per occurrence for repeats
- Push reminders (after adding to the Home Screen), the next 14 for each repeating event
- Backup and Restore of tasks and events as a JSON file
- Dark mode, swipe-down sheets, CSS-only motion

## Tech
React 18, Vite 6, Tailwind 3, Firebase (Auth and Firestore, Spark plan), chrono-node, a custom service worker, and a Cloudflare Worker (one-minute cron, Web Push). Hosted on GitHub Pages via GitHub Actions. All free, no card.

## How it fits together
- The app talks to Firestore (live listeners, offline cache).
- The app writes a small reminder document per upcoming reminder, with the send time worked out on the device.
- The Cloudflare Worker checks every minute, sends due pushes and deletes the reminder.
- Sign-up needs a private invite code, which is not in this repo. The Worker and its secrets live in Cloudflare, not here.

## Project structure
```
.github/workflows/deploy.yml   Build and deploy
public/                        sw.js, manifest.json, icons
src/
  App.jsx, main.jsx, theme.js, index.css
  firebase/                    config, useAuth
  components/                  UI: day cards, tasks, calendar, sheets, dialogs, backup
  hooks/                       tasks, events, reminders, sheet drag, dark mode
  utils/                       dates, calendar, reminders, quick add, backup
```

## Data
Firestore, private per user:
- `users/{uid}/tasks/{taskId}`
- `users/{uid}/events/{eventId}`
- `users/{uid}/devices/{id}` (push subscriptions)
- `reminders/{uid}_{eventId}` or `reminders/{uid}_{eventId}_{date}` for repeats (pending reminders)

A repeating event is stored once, with `repeat`, `repeatUntil`, `skip` (deleted days) and `overrides` (edited days).

Backup files are version 4. Versions 1 to 3 still restore.

## Development
```
npm install
npm run dev
npm run build
```
Every push to `main` deploys. Import chrono-node from the main entry (`import { en } from 'chrono-node'`). Bump `CACHE_NAME` in `public/sw.js` to clear the service worker cache.

## Roadmap
Next: bank holidays and council waste collection feeds.
