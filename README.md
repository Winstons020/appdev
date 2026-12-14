# AEON TenantCare

A tenant operations app for AEON Mall BSD City (300+ stores).

**The problem:** store problems like broken AC, leaking pipes, power faults, broken lights and stuck
doors were reported by phone, WhatsApp groups and paper forms. Requests got lost, nobody clearly
owned them, tenants kept calling to chase progress, and management had no data on response times
or repeat faults.

**The solution:** tenants submit maintenance tickets in the app, the Tenant Relations helpdesk
assigns them to a technician, every status change is recorded, and management sees performance on
a dashboard. The mall can also post announcements to all tenants.

The app runs as a website (main target) and on Android and iOS from the same code.

## Features

| Role | What they can do |
|---|---|
| **Tenant** (store staff) | Report a problem with an optional photo, follow their store's reports, confirm a fix or reopen it with a reason, read announcements, get notifications |
| **Admin** (Tenant Relations helpdesk) | See all reports, search and filter them, assign a technician, change status, message the tenant, post announcements |
| **Technician** | See jobs assigned to them, sorted by target time with overdue jobs marked, start and finish jobs with a note |
| **Management** | Dashboard (open tickets, response and fix times, SLA breaches, tickets by category, repeat faults) and read-only access to all reports |

Status changes and notifications update live, without refreshing the page.

## Tech stack

- **Expo (React Native) with Expo Router, TypeScript**: one codebase for web, Android and iOS, with file-based screens and type checking.
- **Supabase**: PostgreSQL database, login (Auth), photo storage and Row Level Security, so no separate backend server is needed.
- **Supabase Realtime**: pushes ticket and notification changes to open screens.
- **Vercel**: free hosting for the website, rebuilt on every push.
- **Git and GitHub**: version control.

## Setup from zero

### 1. Create the Supabase project

1. Sign up at supabase.com (Free plan) and create a project. Region: **Southeast Asia (Singapore)**.
2. In **Authentication > Sign In / Providers**, turn **off** "Allow new users to sign up" and save.
   Hiding the sign-up screen in the app is not enough: anyone with the public key could still call
   the sign-up API directly. Accounts are created by staff.

### 2. Build the database

In the Supabase dashboard, open **SQL Editor**. For each file below: open a new query, paste the
whole file, click **Run**.

1. Every file in `supabase/migrations/`, **in number order** (`0001` to `0012`).
   Each one should say "Success. No rows returned".
2. `supabase/seed.sql`: stores, the 8 demo logins, 12 tickets with history, 4 announcements and notifications.
3. `supabase/tests/rls_tests.sql`: a table with one row per test. **Every row should say PASS.**
   The tests undo their own changes, so you can run them at any time.

**Start again from clean demo data** (before a presentation, or after testing added extra tickets):
run `supabase/reset_demo.sql`, then `supabase/seed.sql`. Tickets cannot be deleted from the app on
purpose, so this is the only way to remove them.

### 3. Run the app on your computer

You need Node.js 20 or newer.

1. Copy `.env.example` to `.env`. Fill in the project URL and the publishable (anon) key from
   **Supabase > Project Settings > API Keys**. Never put the secret or `service_role` key here.
2. Install packages: `npm install`
3. Start the web version: `npx expo start --web` (opens http://localhost:8081)

Other commands: `npm run typecheck`, `npm run lint`, `npm run format`, `npm run build:web`
(builds the website into `dist/`).

### 4. Put the website online (Vercel, free)

1. In Vercel, import the GitHub repository. `vercel.json` already sets the build command and output folder.
2. In **Settings > Environment Variables**, add `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_ANON_KEY` as **Config** (not Secret), for Production and Preview.
3. Every push to `main` updates the live site. Other branches get private preview links.

### 5. Password reset emails

"Forgot password?" emails a link back to the app. In Supabase **Authentication > URL Configuration**:

- **Site URL**: the live website address.
- **Redirect URLs**: add `http://localhost:8081/**` and the live website address followed by `/**`.

On the Free plan, Supabase's built-in email only sends to members of your Supabase team, a few
emails per hour. The demo addresses are not real inboxes, so test this with your own email.

## Demo accounts

**Password for every demo account: `TenantCare2026!`** (demo only, never use it for a real account).

| Role | Name | Email |
|---|---|---|
| Tenant (UNIQLO) | Sari Wijaya | sari.wijaya@uniqlo-bsd.co.id |
| Tenant (Gramedia) | Andi Pratama | andi.pratama@gramedia-bsd.co.id |
| Tenant (Sushi Tei) | Dewi Lestari | dewi.lestari@sushitei-bsd.co.id |
| Admin (Tenant Relations) | Rina Kusuma | rina.kusuma@aeonmall-bsd.co.id |
| Technician (Engineering) | Budi Santoso | budi.santoso@aeonmall-bsd.co.id |
| Technician (Electrical) | Agus Hidayat | agus.hidayat@aeonmall-bsd.co.id |
| Technician (Housekeeping) | Lina Marlina | lina.marlina@aeonmall-bsd.co.id |
| Management | Hendra Wijaya | hendra.wijaya@aeonmall-bsd.co.id |

## How the data is protected

- **Row Level Security is on for every table.** Tenants only see their own store's tickets,
  technicians only see jobs assigned to them, management can read everything but change nothing.
  The screens hide what a role cannot use, but the real protection is in the database.
- **Status rules live in the database** (`0003_ticket_rules.sql`), so they cannot be skipped from
  the browser: `pending → assigned → in_progress → completed → closed`, and
  `completed → reopened → assigned`. Reopening needs a note.
- **Nobody can delete a ticket.** No delete right is given on any table.
- **Users only send the fields they may set.** A tenant sends the category, title, location,
  description, priority and photo; the database fills in the store, reporter, status and SLA deadline.
- **Photos are private.** Each store has its own folder in Storage and photos are shown with links
  that expire after one hour.
- **SLA targets** are in one place (`sla_hours()` in `0002_helpers.sql`): High 4 hours,
  Medium 24 hours, Low 72 hours.
- Only the public (publishable) key is in the app. `.env` is not committed.

## Upgrade an existing database

Apply migrations `0009`, `0010` and `0011` in order on a test database before deploying the upgraded frontend. These are not applied automatically by Vercel. See UX_AUDIT.md for the pending acceptance checks.

## Testing

See [TESTING.md](TESTING.md) for the automated test results and the manual test checklist.

## Folder structure

```
app/              screens (Expo Router). One folder per role, so each role has its own web address
  _layout.tsx     loads fonts and decides which role folders the logged-in user may open
  (auth)/         login and forgot password (/login, /forgot-password)
  tenant/         home, tickets/ (list, new, detail), news, notifications, profile
  admin/          tickets/ (all reports, update), announcements/ (list, new), notifications, profile
  technician/     jobs/ (list, job detail), notifications, profile
  management/     dashboard, tickets/ (read-only), profile
components/       shared UI pieces (buttons, fields, cards, tab bar, charts)
  ticket/         parts of the ticket detail page (summary, details, photo, timeline)
  screens/        screens shared by several roles (profile, notifications, all reports)
lib/              all Supabase calls and app logic
  tickets.ts, announcements.ts, notifications.ts, dashboard.ts   database calls
  ticket-status.ts   status labels, grouping and allowed moves for the screens
  auth.ts, auth-context.tsx   login and the logged-in user's profile
  realtime.ts     live updates, photo.ts  photo picking and compression
types/            database types, written to match the migrations
theme.ts          every colour, font size and spacing value
assets/           app icon and splash image (plain "A" letter mark)
supabase/
  migrations/     database tables, rules and security, run in number order
  seed.sql        demo data
  reset_demo.sql  removes all data so seed.sql can be run again
  tests/          RLS and status rule tests (rls_tests.sql), plus a stand-in for testing on plain Postgres
```

## Supabase Free plan note

Free projects **pause after about 7 days with no activity**. Before a demo, open the Supabase
dashboard. If the project says "Paused", click **Restore project** and wait a few minutes.
Do this the day before, not just before the demo.
