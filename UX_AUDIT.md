# TenantCare workflow audit

## Implemented in this branch
- Admin status starts at current status instead of silently advancing when sending a note.
- New ticket submission has a synchronous duplicate-tap guard and warns about uncertain network outcomes.
- Emergency guidance, priority targets and photo privacy hints on tenant form.
- Portrait photo compression bounds both dimensions.
- Plain-object Supabase errors are recognized; common permission and network errors are clearer.
- Migration 0009 notifies admins when reports arrive, validates technician reassignment in progress and preserves original closure timestamps when notes are added.

## Acceptance checks (not yet executed)
1. Send an admin note on pending and in-progress tickets; status remains unchanged.
2. Submit a new report and confirm all helpdesk admins receive a notification.
3. Rapidly tap Submit; only one request starts. Disconnect immediately after submit; check My Reports before retry.
4. Upload portrait and landscape photos; both dimensions <=1280, optional photo removal still works.
5. Attempt direct API assignment to a non-technician; database rejects it.
6. Add a note to a closed ticket; original closed_at stays unchanged.
7. Verify emergency guidance and priorities at mobile and desktop widths.
8. Run existing 52 SQL tests, typecheck, lint and web build; repeat full role flow.

## Remaining risks and decisions
- Server-side idempotency for lost responses, duplicate reports by multiple staff, orphaned uploads.
- Concurrent admin edits and stale status changes; optimistic concurrency and draft preservation.
- Tenant cancellation, correcting wrong location/category, priority escalation and duplicate linking.
- Technician absence, transfer, refused assignment, parts delays and store access windows.
- Notify all authorized store users (not only reporter), new assignee and previous assignee appropriately.
- SLA clock business hours, reopen policy, escalation and long-running overdue reports.
- Distinguish completed awaiting confirmation from active repairs; clarify dashboard reporting windows.
- Offline draft persistence, failed photo previews, large result pagination, notification reconnect.
- Restrict unnecessary staff contact data; verify production signup, account deactivation and backup restores.
- Demo accounts must never be used with real mall data. Do not publish actual employee information.
- Emergency response is outside app scope; actual emergency contacts require mall approval.
- Announcement correction, expiry, audience targeting and duplicate publishing.
- Accessibility manual keyboard/screen-reader tests, localization and real device testing.
- No production database changes or live tests performed in this audit. Apply migration on a test database before production.

## Second implementation pass
- Migration 0010 adds per-reporter unique request keys, checked update RPC, and tenant messages with role/store enforcement and notification fan-out.
- All three ticket update screens now submit the observed timestamp; conflicts are rejected by the database.
- Tenant submission retries use the same key for the lifetime of the form. Reopening the form or a different employee reporting the same issue still requires duplicate review.
- Technician delay notes and mandatory repair details in the UI; delay is not a separate status and does not change SLA.
- Tenant messages appear in report history; closed reports remain closed.
- New tests required: same request key twice returns one report; concurrent status edit rejected; cross-store message denied; closed message denied; valid message notifies helpdesk; delay preserves status. Not executed here.
- Apply migrations 0009 and 0010 before deploying this branch. No live database changes made.

## Third implementation pass
- Tenant home highlights all reports awaiting confirmation.
- Staff search now includes issue, category and location; all, overdue and awaiting confirmation views.
- Ticket list reads beyond the default API row cap in 200-row pages (still not virtualized).
- Web form text and request reference are restored within the same browser tab; photos are not persisted. Not a native offline queue.
- Admin form detects a changed timestamp while editing and offers a review/reset action that preserves the note.
- Migration 0011 fixes first-response calculation (notes no longer count as assignment) and enforces technician repair notes.
- Still requires live verification of SQL, API, typecheck, lint, Vercel build, browser and native accessibility. Existing test cases that completed technician jobs without notes may need updated expected outcomes.

## Fourth pass
- Pending tenant cancellation with reason; helpdesk cancellation of active jobs; technician hold/resume and helpdesk hold handling.
- Priority changes require helpdesk reason and never extend the original SLA target. Holds do not pause SLA.
- Cancelled reports remain in history and are excluded from open counts and SLA breaches. Messages to cancelled reports are blocked.
- Staff updates notify all tenant accounts in the store. Migration 0012 required. No live tests executed.

## Fifth pass
- Restrict technician access to assigned report photos; update regression expectation.
- Photo retry and uncropped evidence, WIB timestamps, refresh after reconnect or foreground, safe-area padding and larger filter targets.
- Similar report hints based on same store, category and exact normalized location; does not prevent legitimate new reports.
- APK build profile and native identifiers configured; binary not compiled.

## Sixth pass
- Optional repair evidence uploaded by the assigned technician; separate photo label for tenants. Reopening clears the current evidence pointer (prior files are not automatically removed). Native text draft persistence uses existing SQLite localStorage; no automatic offline upload queue. Requires migration 0014. Failed evidence uploads may be retried or removed; orphan cleanup remains future work.

## Seventh pass
- Database cron checks every 15 minutes for due-soon, overdue, and 24-hour pending tenant confirmation notifications. Private deduplication log prevents repeat alerts per user and deadline. Overdue reports notify management as well as helpdesk and assigned staff. In-app notifications only, not OS push.
- Repair photo guard verifies the uploaded object exists and belongs to the assigned report; explicitly denies null/unauthorized changes.
- Technician assignment options show active job counts; admin draft is preserved across realtime status changes.
