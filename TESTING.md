# Testing: AEON TenantCare

This file lists every user requirement, how to test it, and what should happen.
It has two parts:

1. **Automated tests** that were run during development, with their results.
2. **Manual test checklist** you can follow in a live demo or for the testing section of the report.

Demo password for every account: `TenantCare2026!` (demo only). Accounts are listed in the README.
Before testing, load clean data: run `supabase/reset_demo.sql`, then `supabase/seed.sql`.

---

## 1. Automated tests

| Test | Tool | What it checks | Result |
|---|---|---|---|
| Security and status rules | `supabase/tests/rls_tests.sql` (Supabase SQL Editor) | 52 checks: each role only sees and changes what it is allowed to, invalid status moves are refused, nobody can delete a ticket, logged-out users get nothing, photo storage rules | **52 / 52 PASS** on the real Supabase project |
| Login and role routing | Playwright browser test | Each of the 4 roles lands on its own home page, cannot open other roles' pages, logs out, stays logged in after a page reload | **18 / 18 PASS** |
| Full ticket flow | Playwright browser test against the real Supabase project | Tenant reports a problem with a photo, admin assigns it, technician starts and completes it, tenant reopens it, admin reassigns, technician completes again, tenant confirms. Also live updates, notifications, announcements and access checks | **29 / 29 PASS**, no browser errors |
| Accessibility | axe-core (WCAG 2.1 A and AA rules) | 17 screens, each at phone width (390 px) and desktop width (1440 px) | **0 issues** on all 34 checks |
| Screen width | Playwright | No sideways scrolling at 390 px or 1440 px | **No overflow** on any screen |
| Code checks | `npm run typecheck`, `npm run lint`, `npm run build:web` | TypeScript errors, code style problems, web build | **0 errors** |

Bugs found by these tests and fixed before release:

- Choosing a photo failed in web browsers (image resize needed both width and height on web).
- After a reopened job was fixed again, the "Confirm fix" button did not come back.
- Red error messages stayed after the user fixed the field.
- Filter tabs stretched to fill the whole screen height.
- Accessibility: loading spinners had no name, selected chips and tabs did not announce "selected",
  some buttons had a spoken name that did not match their visible text.

---

## 2. Manual test checklist

Mark each row Pass or Fail during testing.

### Login and accounts

| ID | Requirement | Steps | Expected result |
|---|---|---|---|
| L1 | Users log in with email and password | Open the site, log in as Sari | Tenant home opens, showing "Sari Wijaya" and "UNIQLO · Ground Floor, G-12" |
| L2 | Each role opens its own home | Log in as Rina, Budi, Hendra in turn | Rina: "All reports". Budi: "My jobs". Hendra: "Dashboard" |
| L3 | Wrong password is handled | Log in as Sari with a wrong password | Red message "Email or password is wrong." The user stays on the login page |
| L4 | Empty fields are caught | Press "Log in" with empty fields | "Enter your email." and "Enter your password." appear under the fields |
| L5 | No public sign-up | Look for a sign-up screen | There is none. Footer says "Accounts are created by mall management." |
| L6 | Users cannot open other roles' pages | Logged in as Sari, type `/admin/tickets` in the address bar | Sari is sent back to her own home page |
| L7 | Forgot password | Press "Forgot password?", enter an email you can receive, open the link | "Set a new password" screen. After saving, the user is logged in |
| L8 | Log out | Profile tab, press "Log out" | Login screen opens. Pressing the browser back button does not show the app |

### Tenant: reporting problems

| ID | Requirement | Steps | Expected result |
|---|---|---|---|
| T1 | Tenant home shows a summary | Log in as Sari | Count cards (Pending, In progress, Completed), 2 recent reports, latest announcement |
| T2 | Report a problem | Tap "Report a problem", choose a category, fill in title, location, description, priority, tap "Submit report" | The new report opens with status "Pending" and a ticket number like MR-1013 |
| T3 | Missing information is shown clearly | Fill in everything except the category, scroll down, tap "Submit report" | The page scrolls up to "Issue category" with a red hint. Next to the button: "Please fill in 1 thing before sending: Issue category." |
| T4 | Optional photo | On the new report form, tap "Take or upload a photo", pick a picture, submit | The photo shows on the report detail page |
| T5 | SLA target is set | Open the report from T2 with High priority | "Target time" is 4 hours after it was submitted (Medium 24 h, Low 72 h) |
| T6 | Tenant sees only their store | Reports tab as Sari | Only UNIQLO reports. Log in as Andi: only Gramedia reports |
| T7 | Filter by status | Reports tab, tap Pending, In progress, Completed | The list shows only reports in that group |
| T8 | Report history | Open MR-1003 as Sari | Progress bar and an "Updates" list with every change, newest first |
| T9 | Confirm a fix | As Sari, open MR-1005 (Completed), tap "Confirm fix" | Status becomes "Closed", message "You confirmed this fix on …" |
| T10 | Reopen needs a reason | As Dewi, open MR-1010, tap "Reopen", then "Reopen report" with no text | "Tell us what is still wrong." Then type a reason and send: status becomes "Reopened" |

### Admin (Tenant Relations)

| ID | Requirement | Steps | Expected result |
|---|---|---|---|
| A1 | See all reports | Log in as Rina | Counts, search box, tabs. Pending list shows overdue and High priority first |
| A2 | Search | Type `Gramedia`, then `MR-1006` | Only matching reports are shown |
| A3 | Assign a technician | Open MR-1006, choose "Assigned", tap "Save and notify tenant" without a technician | "Choose who will fix this." Pick Budi, save: "Saved. The tenant has been notified." |
| A4 | Message the tenant | Write a message and save | The message appears in the report's Updates list, and the tenant gets a notification |
| A5 | Post an announcement | Announce tab, "New announcement", fill in and publish | It appears in the list. Every tenant gets a notification and sees it in News |
| A6 | Desktop layout | Open the admin pages on a wide screen | Side menu on the left. Reports in 2 columns. Update screen in 2 columns |

### Technician

| ID | Requirement | Steps | Expected result |
|---|---|---|---|
| J1 | Only own jobs | Log in as Budi | Only jobs assigned to Budi, sorted by target time. Overdue jobs are red |
| J2 | Start and finish a job | Open an "Assigned" job, tap "Start work", then "Mark as completed" with a note | Status moves to In progress, then Completed. The note appears in Updates |
| J3 | Cannot open other jobs | Type `/technician/jobs/1006` in the address bar | "This job is not assigned to you any more." |

### Management

| ID | Requirement | Steps | Expected result |
|---|---|---|---|
| M1 | Dashboard | Log in as Hendra | Open tickets, SLA breaches, average first response and fix time, tickets by category chart, repeat faults table |
| M2 | Repeat faults | Look at "Repeat faults" | UNIQLO, Air conditioner, 3 reports (from the demo data) |
| M3 | Read only | Reports tab, open any report | "View only" note, no buttons to change anything |

### Notifications and live updates

| ID | Requirement | Steps | Expected result |
|---|---|---|---|
| N1 | Bell shows unread | After A3, log in as Budi | The bell has a dot. Notifications list shows "New job MR-…" |
| N2 | Tap to open | Tap a notification | It opens the right report and is marked as read |
| N3 | Live updates | Open a report as Sari in one browser, change its status as Rina in another | Sari's page updates by itself within a few seconds, no refresh |
| N4 | New announcements | After A5, open News as a tenant | The new announcement has a red "New" label |

### Security (run in Supabase SQL Editor)

| ID | Requirement | Steps | Expected result |
|---|---|---|---|
| S1 | Row Level Security and status rules | Run `supabase/tests/rls_tests.sql` | 52 rows, all PASS |
| S2 | Nobody can delete tickets | Covered by S1 (tests 9 and 20) | "permission denied" for tenant and admin |
| S3 | Public sign-up is off | Supabase > Authentication > Sign In / Providers | "Allow new users to sign up" is off |
