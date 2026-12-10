# ReserVa system audit and gap report

_Last updated December 2026, after the full-audit roadmap (branch `overhaul/full-audit-roadmap`). This replaces the earlier report, which described the TypeScript/Leaflet version._

## Summary

The December audit found 13 confirmed bugs and a set of missing pages across the driver, staff and admin tiers. Six phases of work closed almost all of them. This document records what exists now and what is still open.

| Phase | Scope | Status |
|---|---|---|
| 1 | Bug fixes and safety | Done |
| 2 | Shared foundations and console redesign | Done |
| 3 | Driver experience | Done (email verification at sign-up not built, see below) |
| 4 | Staff check-in desk | Done |
| 5 | Admin tools | Done |
| 6 | Platform and quality | Done, with the exceptions listed below |

## What changed, by tier

### Drivers
- Public landing page with live free-slot counts; help/FAQ, terms, privacy and a real 404.
- Sign in returns you to the page you were trying to open. Forgot/reset password by email with single-use, 30-minute links. Changing a password signs out other devices.
- Home page: the current booking as a pass, waitlist offers, vehicle problems, availability by zone.
- One booking flow (zone, then vehicle and time, then slot, then confirm). The time is checked against the chosen zone's hours. Pick a slot or take the first free one. If the zone is full, join the waitlist.
- Digital pass with a scannable QR code, check-in, check-out, extend, cancel, directions and live countdowns.
- My bookings with Now, Upcoming, Past and Waitlist tabs. My vehicles with edit, resubmit-after-rejection and document view.
- Notifications page. Notifications are now sent for booking confirmed, checked in, cancelled by staff, no-show, ending soon, vehicle verified or rejected, waitlist offers and announcements.

### Staff
- Check-in desk: scan the pass QR with the camera, or look up by reference or plate. Check in, check out, no-show or cancel. Today's arrivals and who is parked now, updating live.
- Walk-ins: check in a verified vehicle on the spot into the first compatible free slot.
- No-shows get their own status and the driver is notified. Admins can operate any zone from the staff desk.

### Administrators
- Paginated, sortable, filterable lists for reservations, slots, vehicles and accounts. Server-side CSV export with no row cap.
- Bulk vehicle approve/reject and bulk slot maintenance.
- Reports (daily volume, zone breakdown, busy hours, no-show and cancellation rates, average stay).
- Audit log covering zones, slots, reservations, vehicles, accounts, settings and announcements, with the actor and a link to the affected record.
- Settings for booking rules (grace period, durations, booking window, daily cut-off, waitlist hold, vehicles per driver). Stored in the database and read by the driver app through `/api/rules`.
- Announcements to everyone, drivers, staff, one zone, or drivers with active bookings.
- Waitlist management. Create accounts with an emailed set-password link. Suspend with a reason that the user sees.
- Ctrl+K command palette, live indicator, pending-vehicle badge, light and dark themes.

### Platform
- One reservation status service enforces state transitions, slot sync, audit logging and notifications for every caller.
- Socket events for reservations go only to the owner, admins and that zone's staff, with a minimal payload.
- Zod validation on every list query. All date filtering uses Manila calendar days.
- Zones and slots with booking history are archived instead of deleted, so reports and past bookings keep their slot.
- No hard-coded JWT secret. Localhost CORS only outside production. Uploads are checked by file signature and named by type.
- The seed no longer wipes data on deploy; it only runs on an empty database unless `--force` is given.
- ESLint is configured and installed. GitHub Actions runs backend tests against Postgres, plus frontend lint, tests and build.
- Route-level code splitting (the main bundle went from 554 kB to about 290 kB).

## Still open

| Item | Why it's open | Suggested next step |
|---|---|---|
| Email verification at registration | Not built. Sign-up is limited to `@wmsu.edu.ph` addresses, but ownership of the address isn't confirmed. | Reuse the reset-token table to send a confirm-your-email link and block booking until confirmed. |
| Prisma enums for status fields | Converting existing text columns to enums with `prisma db push` would need a data migration. Statuses are validated with Zod at every API boundary instead. | Adopt `prisma migrate` first, then add enums in a reviewed migration. |
| Rate limiting is in memory | Fine for one instance; limits reset on restart and aren't shared between instances. | Move to a Redis-backed limiter if the API is scaled out. |
| Refresh tokens | Sessions last 7 days. Password changes and suspensions already end sessions. | Add short-lived access tokens with rotating refresh tokens if needed. |
| Fast Refresh lint warnings | 25 warnings where a file exports helpers alongside components. Development-only; no effect on users. | Move shared helpers into separate modules when those files are next touched. |
| Payments, penalties, recurring bookings | Out of scope for this roadmap. | Product decision. |
