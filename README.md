# AEON TenantCare

A tenant operations app for AEON Mall BSD City. Tenants report maintenance problems,
mall staff assign and fix them, every status change is recorded, and management sees
response times on a dashboard. The mall can also post announcements to tenants.

> This README is filled in phase by phase. Phases 1 to 6 are done: database, login and role routing,
> tenant, admin and technician screens, notifications, announcements and live updates.

## Tech stack

- **Expo (React Native) + Expo Router, TypeScript**: one codebase for web, Android and iOS.
- **Supabase**: PostgreSQL, Auth, Storage and Row Level Security, with no separate backend server.
- **Git and GitHub**: version control.

## Database setup

You need a Supabase project (Free plan, region **Southeast Asia (Singapore)**).
Everything below is done in the Supabase dashboard, in **SQL Editor**.

1. Run each file in `supabase/migrations/` **in number order** (`0001` to `0008`).
   For each one: open a new query, paste the whole file, click **Run**.
   You should see "Success. No rows returned".
2. Run `supabase/seed.sql` once. It adds the stores, the demo logins, 12 tickets,
   4 announcements and notifications.
3. Run `supabase/tests/rls_tests.sql`. You get a table with one row per test.
   **Every row should say PASS.** The tests undo their own changes, so you can run them any time.
4. In **Authentication > Sign In / Providers**, turn **off** "Allow new users to sign up" and save.

**Start again from clean demo data** (for example before a presentation, or after testing added
extra tickets): run `supabase/reset_demo.sql`, then `supabase/seed.sql` again. Tickets cannot be
deleted from the app on purpose, so this is the only way to remove them.
   Hiding the sign-up screen is not enough: anyone with the public key could still call the
   sign-up API directly.

## Run the app

You need Node.js 20 or newer.

1. Copy `.env.example` to `.env` and fill in your project URL and publishable (anon) key from
   **Supabase > Project Settings > API Keys**. Never put the secret or `service_role` key here.
2. Install packages: `npm install`
3. Start the web version: `npx expo start --web` (opens http://localhost:8081)

Other useful commands: `npm run typecheck`, `npm run lint`, `npm run build:web` (builds the website into `dist/`).

### Password reset emails

"Forgot password?" sends an email with a link back to the app. Supabase only sends users to
addresses on its allow list. In **Authentication > URL Configuration**:

- **Site URL**: the address of the live website (or `http://localhost:8081` while testing).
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

## How the database is protected

- **Row Level Security is on for every table.** Tenants only see their own store's tickets,
  technicians only see jobs assigned to them, management can read everything but change nothing.
- **Status rules live in the database** (`0003_ticket_rules.sql`), so they cannot be skipped
  from the browser: `pending → assigned → in_progress → completed → closed`, and
  `completed → reopened → assigned`. Reopening needs a note.
- **Nobody can delete a ticket.** No delete right is given on any table.
- **Users can only send the fields they are allowed to set.** For example a tenant sends the
  category, title, location, description, priority and photo; the database fills in the store,
  reporter, status and SLA deadline itself.
- **SLA targets** are in one place (`sla_hours()` in `0002_helpers.sql`): High 4 hours,
  Medium 24 hours, Low 72 hours.

## Folder structure (so far)

```
app/            screens (Expo Router). One folder per role, so each role has its own web address:
  (auth)/       login and forgot password (/login, /forgot-password)
  tenant/       /tenant/...       technician/   /technician/...
  admin/        /admin/...        management/   /management/...
  _layout.tsx   loads fonts and decides which role folders the logged-in user may open
components/     shared UI pieces (buttons, fields, cards, tab bar), ticket/ (ticket detail parts)
                and screens/ (screens shared by several roles: profile, notifications, all reports)
lib/            all Supabase calls and app logic: tickets.ts, announcements.ts, notifications.ts,
                ticket-status.ts (status rules for the UI), realtime.ts (live updates), photo.ts
types/          database types, written to match the migrations
theme.ts        every colour, font size and spacing value
supabase/
  migrations/   database schema, rules and security, run in number order
  seed.sql      demo data
  reset_demo.sql  removes all data so seed.sql can be run again
  tests/        RLS and status rule tests (rls_tests.sql), plus a stand-in for testing on plain Postgres
```

## Supabase Free plan note

Free projects **pause after about 7 days with no activity**. Before a demo, open the
Supabase dashboard. If the project says "Paused", click **Restore project** and wait a few
minutes. Do this the day before, not just before the demo.
