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
| Security, status rules and clean-up | `supabase/tests/rls_tests.sql` (Supabase SQL Editor) | 66 checks: each role only sees and changes what it is allowed to, invalid status moves are refused, only Tenant Relations sets the priority, the SLA target follows the priority, no user can delete a report, the 14-day and 30-day clean-up, logged-out users get nothing, photo storage rules | **66 / 66 PASS** on a local copy of the database (to be confirmed on Supabase after migration 0009) |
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
| T1 | Tenant home shows a summary | Log in as Sari | Count cards (Waiting, Approved or ongoing, Fixed), 2 recent reports, latest announcement |
| T2 | Report a problem | Tap "Report a problem", choose a category, fill in title, location, description, choose "When do you need it fixed?", tap "Submit report" | The new report opens with status "Pending" and a number like MR-1013 |
| T3 | Stores do not set a priority | Look at the new report form and the report details as Sari | No priority anywhere. The form asks for a suggested deadline instead |
| T4 | Missing information is shown clearly | Fill in everything except the category, scroll down, tap "Submit report" | The page scrolls up to "Issue category" with a red hint. Next to the button: "Please fill in 1 thing before sending: Issue category." |
| T5 | Optional photo | On the new report form, tap "Take or upload a photo", pick a picture, submit | The photo shows on the report page |
| T6 | Tenant sees only their store | Reports tab as Sari | Only UNIQLO reports. Log in as Andi: only Gramedia reports |
| T7 | Approved and pending first | Reports tab, tab "All" | Approved reports first, then Pending (and Reopened), then Ongoing, Fixed, Complete. Tabs in the same order |
| T8 | Report history | Open MR-1003 as Sari | 5-step progress bar (Pending, Approved, Ongoing, Fixed, Complete) and an "Updates" list, newest first |
| T9 | Problem is back | As Sari, open MR-1005 (Fixed), tap "The problem is back", then "Reopen report" with no text | "Tell us what is still wrong." Type a reason and send: status becomes "Reopened" |
| T10 | Automatic complete | Covered by the SQL tests (clean-up checks) | A report fixed 14 days ago becomes Complete with "Automatic" in its history |

### Admin (Tenant Relations)

| ID | Requirement | Steps | Expected result |
|---|---|---|---|
| A1 | See all reports | Log in as Rina | Counts, search box, tabs (Pending, Approved, Ongoing, Fixed, Complete). Overdue and High priority first |
| A2 | Search | Type `Gramedia`, then `MR-1006` | Only matching reports are shown |
| A3 | Approve = validate the report | Open MR-1006 (Pending), keep "Approved", tap "Save and notify the store" with nothing else | "To approve, set the priority and choose a technician." Set High and Budi, save: "Saved. The store has been notified." |
| A4 | Admin can change the priority | Open an Ongoing report, change Low to High, save | Priority is High, the target time moves, and Updates shows "Priority set to High" (staff only) |
| A5 | Message the store | Write a message and save | The message appears in Updates, and the store gets a notification |
| A6 | Announcement category and Important flag | Announce tab, "New announcement", choose "Maintenance", switch on "Mark as important", publish | It shows a red Important tag and a Maintenance tag, at the top of the list. Every tenant gets a notification |
| A7 | Announcement search and pages | Type a word from a title in "Search announcements", then tap a category tab | Only matching announcements. With more than 10, "Page 1 of 2" with Next and Previous |
| A8 | Desktop layout | Open the admin pages on a wide screen | Side menu on the left. Reports in 2 columns. Update screen in 2 columns |

### Technician

| ID | Requirement | Steps | Expected result |
|---|---|---|---|
| J1 | Only own jobs | Log in as Budi | Only jobs assigned to Budi, sorted by target time. Overdue jobs are red |
| J2 | Start and finish a job | Open an "Approved" job, tap "Start work", then "Mark as fixed" with a note | Status moves to Ongoing, then Fixed. The note appears in Updates |
| J3 | Cannot open other jobs | Type `/technician/jobs/1006` in the address bar | "This job is not assigned to you any more." |

### Management

| ID | Requirement | Steps | Expected result |
|---|---|---|---|
| M1 | Dashboard | Log in as Hendra | Open tickets, SLA breaches, average first response (sent to approved) and fix time, tickets by category chart, repeat faults table |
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
| S1 | Row Level Security, status rules and clean-up | Run `supabase/tests/rls_tests.sql` | 66 rows, all PASS |
| S2 | No user can delete reports | Covered by S1 | "permission denied" for tenant and admin. Only the daily clean-up removes old complete reports |
| S4 | Daily clean-up is scheduled | Supabase > Integrations > Cron (or run `select * from cron.job;`) | Job `tenantcare-daily-cleanup` runs every day at 20:00 UTC (03:00 Jakarta) |
| S3 | Public sign-up is off | Supabase > Authentication > Sign In / Providers | "Allow new users to sign up" is off |
