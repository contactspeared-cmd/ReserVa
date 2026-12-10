# Edge-case audit & fix backlog

_Last updated 2026-12-11. Status of every item from the original audit._

Legend: **FIXED** = implemented and covered by tests · **PENDING** = still open, with the reason.

## Project context

- Monorepo: `backend` (Express + Prisma + PostgreSQL) and `frontend` (React 19 + Vite, plain CSS).
- Repo root: `C:\Users\Victus\OneDrive\Documents\GitHub\ReserVa`.
- Business rules: `backend/src/config/constants.js` (overridable via `system_settings`, see `settingsService.js`).
- Reservation status changes: `backend/src/services/reservationStatusService.js` (`changeReservationStatus`).
- Waitlist: `backend/src/services/waitlistService.js` · Cron sweep: `backend/src/services/cronService.js`.
- Auth/RBAC: `backend/src/middleware/authGuard.js` (`requireAuth`, `requireAdmin`, `requireStaff`).
- Console pages: `frontend/src/pages/{admin,staff}/*` · Console components: `frontend/src/components/console/*`.
- Design system: `frontend/src/styles/{tokens,components,layout,pages}.css`.

### Verify work with

```powershell
npm --prefix backend test
npm --prefix frontend test
npm --prefix frontend run build
```

Current: **backend 76 tests**, **frontend 85 tests**, production build OK.

---

## Status summary

| # | Item | Status |
|---|------|--------|
| 1.1 | Ephemeral OR/CR document storage | **PENDING** - needs object storage (S3/R2) credentials |
| 1.2 | No database backups | **PENDING** - needs backup storage + scheduler |
| 1.3 | Last-admin lockout | **FIXED** - role/status changes refuse to leave zero active admins |
| 2.1 | Browser timezone ≠ Manila | **FIXED** - `useBookingFlow.localIsoDate` now uses the campus formatter (rest of the app already did) |
| 2.2 | Waitlist offers for elapsed windows | **FIXED** (phase A) - ineligible candidates skipped, stale windows expire |
| 2.3 | Double offers for one slot | **FIXED** (phase A) - single hold created under a lock |
| 2.4 | Extend after end time | **FIXED** - returns 400 "already ended" |
| 2.5 | Check-in lower bound | **FIXED** (phase A) - start−grace … start+grace, staff override with reason |
| 2.6 | Zone closed with bookings | **FIXED** (phase A) - relocation service moves affected bookings |
| 2.7 | Slots without layout coordinates | **FIXED** - server bay positions with grid fallback |
| 3.1 | bcrypt 72-byte truncation | **FIXED** - password schema rejects > 72 bytes |
| 3.2 | Forgot-password enumeration | **FIXED** - identical generic response |
| 3.3 | Phone rule mismatch | **FIXED** - backend now enforces `^09\d{9}$` like the UI |
| 3.4 | Suspended user's booking | **FIXED** (phase A) - upcoming bookings cancelled on suspension |
| 4.1 | Dark mode partial | **FIXED** - admin/staff/console surfaces are fully tokenized (verified: zero hardcoded neutral colors left) |
| 4.2 | Socket reconnect stale data | **FIXED** (phase A) - refetch on reconnect |
| 4.3 | Client role cache vs server | **FIXED** - API 403s emit `reserva:forbidden`, the auth context re-reads `/auth/me`, and route guards redirect from the fresh role |
| 4.4 | Unknown slot status styling | **FIXED** - neutral gray "Unknown" fallback, no longer looks bookable |
| 4.5 | Wizard autofill across steps | **FIXED** - all registration fields stay mounted; inactive steps use the `hidden` attribute |
| 4.6 | Silent catches | **PENDING** - low impact, needs a case-by-case pass |
| 5.1 | `db push` instead of migrations | **PENDING** - needs a planned baseline (`migrate resolve`) on production before switching |
| 5.2 | In-memory rate limiting | **PENDING** - only matters if the backend scales past one instance |
| 5.3 | Cron double-run across instances | **FIXED** - `pg_try_advisory_lock` around each sweep |
| 5.4 | Per-process settings | **PENDING** - documented; single instance today, so edits apply immediately in-process |
| 5.5 | Frontend env validation | **FIXED** - production builds warn (or fail on Vercel) when `VITE_API_URL` is missing |

---

## Notes for the next agent

- Remaining PENDING items are either infrastructure tasks that need credentials
  (1.1, 1.2), a planned production migration cutover (5.1), or low-impact polish (4.1, 4.3, 4.5, 4.6, 5.2, 5.4).
- When touching reservation lifecycle code, run the backend suite: the lifecycle and
  status-transition tests are sensitive to changes in `reservationStatusService.js`.
- Keep all existing tests green and add tests for behavior you change.

---

## Leaving: how check-out works

1. **Leave the bay.** The driver taps Check out on their pass while driving off. The bay is freed at once and offered to the waitlist.
2. **Drive to the gate.** The same QR works as an exit pass for 30 minutes. Staff see the car under "Heading to the gate".
3. **Leave the zone.** A guard scans the pass and confirms the exit (`exitedAt`). This step is optional: the bay is already free.

If the driver forgets: the pass asks "Have you left?" when location is already allowed and they are 200 m+ from the bay;
the gate scan checks them out; after the end time the booking becomes an overstay (staff alerted, next driver moved);
leftovers close at the end of the day. Code: `exitController.js`, `ReservationPassPage.jsx`, `StaffCheckInPage.jsx`.

Run `npm run qa` in `backend` for the end-to-end scenarios (separate local database, `reserva_qa`).
