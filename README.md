# WeekFlow
**Author: Andrei Ando**

A minimalist weekly planner built as a Progressive Web App (PWA) for iPhone and iPad. Tasks are shown by day, a full calendar sits alongside them, and reminders arrive as push notifications. Sign-in is required, and each person has a private account.

Live site: https://andoandrei.github.io

---

## Features

### Tasks
- Weekly view from Monday to Sunday
- Tap the circle to complete a task, completed tasks sort below open ones
- Swipe left to delete, long-press to edit
- Drag tasks between days
- Add a task with the + button (floating or on each day)
- Unfinished tasks roll over when a new week starts
- Undo after deleting
- The app scrolls to today's card on start

### Calendar
- Full screen calendar with Month, Week, Day and List views
- Events with title, date, start and end time, all-day option, colour and notes
- Tasks show next to events on their day
- Events also appear on the day cards, tap one to edit it
- Search across event titles and notes (every word must match, results split into Upcoming and Past)
- Quick add: type a line like "Dentist Friday 3pm" and review what was understood before saving (UK date order)
- "Also make it a task" switch on each event

### Reminders
- Push notifications on iPhone and iPad (after adding to the Home Screen and allowing notifications)
- Reminder choices: none, at time, 5, 10, 15, 30 minutes, 1 hour or 1 day before
- New events default to 30 minutes before
- "Send a test" button in the notifications card

### Backup and Restore
- Export tasks and events to a JSON file, saved to iCloud Drive through the Files app
- Restore from a backup file (older task-only backups still restore)
- Restoring rebuilds reminders for the restored events

### Feel
- Dark mode
- Sheets close by swiping down, with a discard check if something was typed
- Themed pop-up dialogs instead of system boxes
- Motion is plain CSS and is shortened when Reduce Motion is on

---

## Tech Stack

| Layer | Choice |
|---|---|
| UI | React 18 |
| Build | Vite 6 |
| Styling | Tailwind CSS 3 |
| Auth and data | Firebase (Auth with Email/Password, Firestore), Spark plan |
| Date parsing | chrono-node (UK English) |
| PWA | Custom service worker (network-first) |
| Push | Cloudflare Worker with a one-minute cron, direct Web Push (VAPID) |
| Hosting | GitHub Pages, deployed by GitHub Actions |

Everything runs on free plans with no card on file.

---

## How it fits together

```
iPhone / iPad (PWA)
  |  sign in, tasks, events (live Firestore listeners, offline cache)
  v
Firestore  <---- Cloudflare Worker (every minute)
  ^                 reads due reminders, sends Web Push, deletes the reminder
  |
  +-- reminders/{uid}_{eventId}   written by the app, times worked out on the device
```

- Sign-up needs an invite code. The code is kept private and is not stored in this repo.
- Reminder times are computed on the device that saves the event, so the Worker never handles time zones.
- Each device that turns notifications on saves its push subscription under the user's account.
- The Worker source, its secrets and its settings live in Cloudflare, not in this repo.

---

## Project Structure

```
weekflow/
  .github/workflows/deploy.yml   # Build and deploy to GitHub Pages
  public/
    sw.js                        # Service worker (offline, push, notification clicks)
    manifest.json                # PWA manifest
    icon-192.png, icon-512.png   # App icons
  index.html                     # HTML shell
  src/
    main.jsx                     # Entry point and service worker registration
    App.jsx                      # Auth gate and the Planner screen
    theme.js, index.css          # Theme, Tailwind and motion styles
    firebase/
      config.js                  # Firebase setup
      useAuth.js                 # Sign in, sign up, sign out
    components/
      AuthScreen.jsx             # Sign in and sign up
      DayCard.jsx, TaskRow.jsx   # Day cards and task rows
      DragContext.jsx            # Drag between days
      AddTaskSheet.jsx           # Add task sheet
      CalendarView.jsx           # Month, Week, Day, List and search
      EventSheet.jsx             # Add and edit events, quick add
      ConfirmDialog.jsx          # Themed confirm dialogs
      NotificationSetting.jsx    # Push on or off, test button
      BackupSheet.jsx            # Export and restore
      Checkbox.jsx, FAB.jsx, UndoToast.jsx
    hooks/
      useTasks.js                # Task state, sync and rollover
      useEvents.js               # Event sync and restore
      useEventTasks.js           # "Also make it a task" logic
      useReminders.js            # Reminder documents
      useSheetDrag.js            # Swipe down to close sheets
      useDarkMode.js
    utils/
      weekUtils.js               # Date helpers
      calendarUtils.js           # Calendar maths and event search
      reminderUtils.js           # Reminder options and defaults
      quickAdd.js                # Quick add parsing
      storage.js                 # Backup export and import
```

---

## Data

Stored in Firestore, private to each signed-in user:

| Path | Contents |
|---|---|
| `users/{uid}/tasks/{taskId}` | Tasks |
| `users/{uid}/events/{eventId}` | Events |
| `users/{uid}/devices/{id}` | Push subscriptions for that user's devices |
| `reminders/{uid}_{eventId}` | Pending reminders (written by the app, read only by the Worker) |

Task:

```json
{
  "id": "uuid-v4",
  "title": "Write weekly review",
  "completed": false,
  "assignedDate": "2026-06-10",
  "createdAt": "2026-06-10T09:00:00.000Z"
}
```

Event:

```json
{
  "id": "uuid-v4",
  "title": "Dentist",
  "date": "2026-06-12",
  "allDay": false,
  "start": "15:00",
  "end": "16:00",
  "color": "#4F8EF7",
  "notes": "",
  "alsoTask": false,
  "taskCreated": false,
  "remind": 30,
  "createdAt": "2026-06-10T09:00:00.000Z"
}
```

Backup files are version 3 (tasks and events). Version 1 and 2 files still restore.

---

## Development

```
npm install
npm run dev      # local dev server
npm run build    # production build into dist
```

Every push to `main` builds and deploys through GitHub Actions.

Notes:
- Import chrono-node from the main entry (`import { en } from 'chrono-node'`), not a subpath.
- After several quick commits, an older deploy run can fail with "No artifacts named github-pages were found". This is harmless if the newest run is green.
- To force the service worker cache to clear, bump `CACHE_NAME` in `public/sw.js`.

---

## Roadmap

- Done: Vite migration, sign-in and cloud sync, push reminders, calendar with events, backup of events, quick add, search, polish
- Next: repeating events (daily, weekly, monthly, yearly) with their reminders
- Later: external calendar feeds (bank holidays, council waste collections)
