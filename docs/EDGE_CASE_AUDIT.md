# Edge-case audit & fix backlog

_Prepared 2026-12-11 for a follow-up agent (Claude) to work through. Read the whole
file first, then pick a phase. Each item has a scenario, the location (where known),
the recommended fix, and acceptance criteria._

## Project context

- Monorepo: `backend` (Express + Prisma + PostgreSQL) and `frontend` (React 19 + Vite, plain CSS).
- Repo root: `C:\Users\Victus\OneDrive\Documents\GitHub\ReserVa`.
- Business rules live in `backend/src/config/constants.js` (overridable via `system_settings`,
  see `backend/src/services/settingsService.js`).
- Reservation status changes go through `backend/src/services/reservationStatusService.js`
  (`changeReservationStatus`) - prefer extending it over duplicating logic.
- Waitlist/offer logic: `backend/src/services/waitlistService.js`.
- Cron sweep: `backend/src/services/cronService.js`.
- Auth/RBAC: `backend/src/middleware/authGuard.js` (`requireAuth`, `requireAdmin`, `requireStaff`).
- Admin console pages: `frontend/src/pages/admin/*`, staff pages: `frontend/src/pages/staff/*`,
  shared console components: `frontend/src/components/console/*`.
- Design system: `frontend/src/styles/{tokens,components,layout,pages}.css`. Reuse existing
  `res-*` classes/components (`Card`, `Table`, `PageHeader`, `Callout`, `Modal`, `ConfirmModal`,
  `Pagination`, `EmptyState`, `Stat`, `Tabs`, `Chip`, `Badge`, `Input`, `Select`) - do not add a UI library.

### Verify work with

```powershell
npm --prefix backend test
npm --prefix frontend test
npm --prefix frontend run build
```

Keep all existing tests green and add tests for behavior you change.

---

## Already handled - do NOT re-fix

These were verified in code. Leave them alone unless you find a regression.

- Reservation double-booking races: `FOR UPDATE` locks on user + slot rows, half-open
  overlap predicate (`start < end AND end > start`), back-to-back bookings allowed
  (`backend/src/utils/overlap.js`).
- One active booking per user and per vehicle (API-enforced, including the pre-book path).
- Role/status changes take effect per request (DB re-read in `requireAuth`), and password
  changes invalidate older JWTs (`passwordChangedAt` check in `authGuard.js`).
- Upload MIME allow-list **and** magic-byte signature verification
  (`backend/src/middleware/uploadMiddleware.js`).
- Cancel-after-start blocked in `cancelReservation`.
- No-show sweep and waitlist offer expiry run in the 1-minute cron.
- Seed is guarded so `db:deploy` cannot wipe a live database (`backend/src/seed.js`).
- CI workflow exists (`.github/workflows/ci.yml`).

---

## Phase 1 - Data safety (do first)

### 1.1 Ephemeral OR/CR document storage in production (HIGH)
- Scenario: vehicle documents are written to local disk. On Render's free plan the disk
  is ephemeral, so every redeploy wipes them and verified vehicles lose their OR/CR.
- Where: `backend/src/middleware/uploadMiddleware.js`, `backend/src/controllers/vehicleController.js`,
  `UPLOAD_DIR` env.
- Fix: store documents in object storage (S3 / Cloudflare R2 / Supabase Storage) behind a
  small storage service with `put`, `getStream`, `delete`. Keep the authenticated download
  endpoint; never make the bucket public.
- Acceptance: upload a document, redeploy the backend, download it again via
  `GET /api/vehicles/:id/document`; deleting a vehicle also deletes its stored file.

### 1.2 No database backups (HIGH)
- Scenario: Render free Postgres has no backups; a bad deploy or `seed --force` destroys history.
- Fix: scheduled `pg_dump` (e.g. a cron automation or a GitHub Action) to external storage,
  plus a documented restore procedure in `docs/`.
- Acceptance: a backup file exists for the last 24 h and a restore into a scratch DB works.

### 1.3 Last-admin lockout (HIGH)
- Scenario: an admin demotes or suspends the only other active admin, leaving nobody able
  to administer the system.
- Where: `backend/src/controllers/adminController.js` (`updateUserRoleAdmin`, `updateUserStatusAdmin`).
- Fix: inside a transaction, count remaining active admins; refuse with 409 if the change
  would leave zero.
- Acceptance: attempting to demote/suspend the last active admin returns a clear 409 and
  changes nothing; with two admins it succeeds.

## Phase 2 - Correctness

### 2.1 Browser timezone ≠ Manila (HIGH)
- Scenario: "today", the min date and the advance window are computed from the browser clock
  while the server enforces Asia/Manila. Users abroad or with a wrong clock see options the
  server rejects.
- Where: `frontend/src/utils/operatingHours.js`, `frontend/src/components/common/DateTimePicker.jsx`,
  `frontend/src/hooks/useBookingFlow.js`, `frontend/src/utils/format.js` (`toCampusDateString`).
- Fix: derive every date/time comparison from a Manila formatter, not `new Date()` locals.
- Acceptance: with the browser timezone forced to UTC-8, the picker still only offers
  Manila-today..today+3 and valid same-day times.

### 2.2 Waitlist offers for windows that already passed (HIGH)
- Scenario: a pre-booking's window elapses while it waits; it still gets notified.
- Where: `backend/src/services/waitlistService.js` (`offerWaitlistForSlot`, `offerWaitlistForPreBooking`).
- Fix: skip candidates with `endTime <= now` (mark them `expired`).
- Acceptance: a pre-booking whose window ended is never offered; it becomes `expired`.

### 2.3 Double offers for the same slot (MEDIUM)
- Scenario: two simultaneous slot-release events notify two drivers for the same bay.
- Fix: lock the slot row (`SELECT ... FOR UPDATE`) before creating an offer, or use a partial
  unique constraint on active offers per slot.
- Acceptance: concurrent `offerWaitlistForSlot(slotId)` calls create at most one `notified` offer.

### 2.4 Extend a booking whose end time already passed (MEDIUM)
- Where: `backend/src/controllers/reservationController.js` (`extendReservation`).
- Fix: reject when `endTime < now` with a clear message.
- Acceptance: extension after the end time returns 400.

### 2.5 Check-in lower bound (MEDIUM - verify first)
- Scenario: check-in is allowed at any time before the end, even days early.
- Where: `backend/src/services/reservationStatusService.js` (`changeReservationStatus`).
- Fix: `occupied` only if `now >= startTime - GRACE_PERIOD_MINUTES`.
- Acceptance: check-in 20 min before start is rejected; 10 min before is allowed.

### 2.6 Zone closed with active/upcoming bookings (MEDIUM)
- Where: `backend/src/controllers/zoneController.js` (`updateZone`), staff zone update.
- Fix: when setting `status = 'closed'`, return the count of affected reserved/occupied
  bookings and require an explicit `force` flag, or block until they're resolved.
- Acceptance: closing a zone with upcoming bookings is either refused with a count or
  requires `force: true`.

### 2.7 Slots without layout coordinates (LOW)
- Scenario: slots with no `layoutRow/layoutCol` all stack at bay (1,1) on the map.
- Where: `frontend/src/components/common/parkingLayout.js`.
- Fix: fall back to an index-derived row/col so every bay is distinct.

## Phase 3 - Auth hardening

### 3.1 bcrypt 72-byte truncation (MEDIUM)
- Where: `strongPasswordSchema` in `backend/src/controllers/authController.js`.
- Fix: `.max(72, ...)` on byte length (or pre-hash with SHA-256 before bcrypt).
- Acceptance: a 100-char password is rejected with a clear message.

### 3.2 Forgot-password enumeration (MEDIUM)
- Verify the endpoint always returns the same body/status whether or not the email exists.
- Acceptance: timing and response identical for known and unknown addresses.

### 3.3 Phone rule mismatch (LOW)
- Backend accepts 10-11 digits; the frontend requires 11 digits starting `09`.
- Fix: one shared PH mobile rule (`^09\d{9}$`) on both sides.

### 3.4 Suspended user's existing booking (LOW - decide behavior)
- Currently a suspended driver can't check in, so their booking no-shows. The suspend
  dialog text says bookings "stay as they are". Either cancel active bookings on suspend
  (and say so) or allow check-in. Document the decision.

## Phase 4 - UX / frontend

### 4.1 Dark mode is partial (MEDIUM)
- Many inline hardcoded colors (`#fff`, `#FAFAFA`, `#27272A`, ...) stay light.
- Fix: replace inline colors on admin/staff/user surfaces with token variables
  (`var(--color-surface)`, `var(--color-text)`, ...). Prioritize Navbar, AdminLayout,
  console tables/cards, Modals.
- Acceptance: no white panels in dark mode on the admin and staff pages.

### 4.2 Socket reconnect leaves data stale (MEDIUM)
- Where: `frontend/src/context/AuthContext.jsx`, `frontend/src/hooks/useLiveRefresh.js`.
- Fix: on socket `connect`, re-run the live refresh callbacks.
- Acceptance: after killing and restoring the network, lists refresh without navigation.

### 4.3 Client role cache vs server role (MEDIUM)
- Scenario: an admin demotes a staff member; their open staff page still renders until reload.
- Fix: on any `403` from the API, re-fetch `/auth/me` and redirect to the correct portal.
- Acceptance: a demoted staff user is redirected within one failed action.

### 4.4 Unknown slot status styling (LOW)
- Map/legend fall back to "Available" for unknown statuses - a bad status must not look bookable.
- Fix: neutral gray fallback + "Unknown" legend entry.

### 4.5 Wizard autofill (LOW)
- Registration steps unmount fields; browser autofill can be lost when navigating back/forward.
- Fix: keep all fields mounted, hide inactive steps with CSS (`display: none`).

### 4.6 Silent catches (LOW)
- Several `.catch(() => {})` hide failures (zone lists in filters, notifications). Surface a
  toast or inline error for user-initiated loads; keep background ones silent.

## Phase 5 - Operations

### 5.1 Replace `prisma db push` with migrations (MEDIUM)
- `db:deploy` uses `prisma db push`, which has no history and no rollback.
- Fix: `prisma migrate dev` now, `prisma migrate deploy` in `db:deploy`. Commit the migrations.

### 5.2 In-memory rate limiting (LOW)
- Resets on restart and is per-instance. If the backend ever scales past one instance,
  use a shared store (Redis) or a gateway rule.

### 5.3 Cron double-run under multiple instances (LOW)
- Guard with a DB advisory lock (`pg_try_advisory_lock`) so only one instance sweeps.

### 5.4 Settings are per-process (LOW)
- Document that edits apply to the running instance; with multiple instances add a refresh
  (re-read on each request or pub/sub).

### 5.5 Frontend env validation (LOW)
- A missing `VITE_API_URL` silently falls back to localhost in production builds. Fail loudly
  at build/startup instead.

---

## Known-good test counts at hand-off

- Backend: 73+ tests passing (`node --test`).
- Frontend: 80 tests passing (`vitest`) and `vite build` succeeds.

Update this file (check items off, add notes) as you fix them so the next agent knows where
things stand.
