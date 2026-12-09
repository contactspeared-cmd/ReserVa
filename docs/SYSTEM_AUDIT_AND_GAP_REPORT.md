# ReserVa — Full-Stack System Audit & Gap Analysis Report

**Audit Date:** December 9, 2026  
**Scope:** Entire repository (`backend/`, `frontend/`, `docs/`, root configuration)  
**Benchmark Systems:** SpotHero, ParkWhiz, Honk, and modern university/enterprise campus parking management portals

---

## 1. Executive Summary

ReserVa is a functional full-stack campus parking reservation prototype (React + TypeScript + Vite frontend; Express + TypeScript + Prisma + PostgreSQL + Socket.IO backend) with core flows for registration/login, vehicle registration with OR/CR document upload, zone/slot browsing (including Google Maps overlay), reservation booking, and basic admin management.

However, compared to production-grade parking platforms, **ReserVa has critical gaps across security, concurrency, UI/UX completeness, and operational lifecycle**:

- **Missing Modals & Confirmations:** Four destructive/critical admin and user actions rely on browser-native `window.confirm()`, two admin state changes execute with zero confirmation, and key modals (vehicle edit, slot edit, reservation detail / scannable QR pass, inline OR/CR document preview, user detail inspection) are missing or contain dead state.
- **Redundant & Divergent Design Systems:** Legacy static HTML/CSS/JS prototypes (`frontend/public/*.html`, `css/styles.css`, `js/app.js`) still ship in `dist/`, two incompatible token systems (`styles/tokens.css` vs `theme/tokens.ts`) coexist, several JSX pages reference undefined CSS variables (`--color-primary-dark`, `--shadow-card`) and undefined animation classes (`res-pulse`, `res-spin`), `leaflet` remains installed and documented in `README.md` despite switching to Google Maps, and `DesignSystemPage.tsx` is exposed publicly without auth.
- **Backend Security & Concurrency Risks:** Double-booking race conditions exist because `createReservation` uses Prisma's default `ReadCommitted` transaction without row-level locking or exclusion constraints; CORS falls through to allow any origin with `credentials: true`; `/uploads` serves user OR/CR documents publicly without authentication; Socket.IO has no JWT auth or rooms; and there is no rate limiting, `helmet`, refresh tokens, token revocation, or password reset.
- **Missing Core Parking Lifecycle Features:** No scannable QR/gate-pass check-in/out, no reservation extension or overstay/violation tracking, no waitlist or recurring schedules, no notifications center, no pricing/receipts, and no CSV/PDF exports or bulk admin actions.

---

## 2. Architecture & Redundancy Audit

### 2.1 Legacy Static Prototype Shipped in `frontend/public/`
Vite copies everything in `frontend/public/` verbatim into `frontend/dist/`. Currently, an entire legacy static prototype ("PARKWISE" / `campuspark_vehicles_v1` `localStorage` demo) is still present and deployed:
- `frontend/public/add-vehicle.html` (L1–114)
- `frontend/public/my-vehicles.html` (L1–67)
- `frontend/public/admin-vehicle-verification.html` (L1–90)
- `frontend/public/css/styles.css` (906 lines, dark green theme unrelated to the WMSU Crimson/Maroon React app)
- `frontend/public/js/app.js` (455 lines, `localStorage`-backed demo logic)
- Unused Vite starter/template assets: `frontend/public/favicon.svg`, `frontend/public/icons.svg`, `frontend/src/assets/hero.png`, `frontend/src/assets/react.svg`, `frontend/src/assets/vite.svg`

### 2.2 Overlapping & Broken Styling / Token Systems
1. **Two Divergent Token Sources:**
   - `frontend/src/styles/tokens.css` defines CSS custom properties (e.g., `--color-primary-maroon`).
   - `frontend/src/theme/tokens.ts` defines `WMSU_COLORS` and `STATUS_CONFIG` with different hex values (e.g., `#18181B` vs `#1A1A1A`, `#15803D` vs `#2E7D32`) and is **never imported** by `Badge.tsx` or any page.
2. **Undefined CSS Variables Used in JSX:**
   - `var(--color-primary-dark)` is referenced in `RegisterPage.tsx` (L55), `MyVehiclesPage.tsx` (L205), `ReserveFlowPage.tsx` (L197), and `AdminVehiclesPage.tsx` (L188), but `tokens.css` (L5) defines `--color-primary-maroon`, not `--color-primary-dark`.
   - `var(--shadow-card)` is referenced in `RegisterPage.tsx` (L43), `ParkingZonesPage.tsx` (L158), `ReserveFlowPage.tsx` (L161), and `AdminDashboardPage.tsx` (L78), but `tokens.css` (L69–72) only defines `--shadow-xs`, `--shadow-sm`, `--shadow-md`, and `--shadow-lg`.
3. **Leftover Tailwind Classes Without Tailwind:**
   - `frontend/index.html` (L10) still has `class="bg-[#F7F7F8] text-zinc-900 ..."` even though Tailwind CSS is not installed in `frontend/package.json`.
4. **Mismatched Keyframe / Animation Names:**
   - `frontend/src/styles/components.css` defines `resSlideUp` (L382) and `resSkeleton` (L550), whereas:
     - `Button.tsx` (L42) and `Table.tsx` (L32) reference `resSpin`
     - `ProtectedRoute.tsx` (L21), `SlotBrowserPage.tsx` (L188), and `ReserveFlowPage.tsx` (L397) reference `res-spin`
     - `MyReservationsPage.tsx` (L126), `MyVehiclesPage.tsx` (L136), `ParkingZonesPage.tsx` (L71), `AdminDashboardPage.tsx` (L46), and `AdminZonesPage.tsx` (L147) reference `res-pulse` (not defined in `components.css`).

### 2.3 Unused / Half-Wired Shared Components & Dead State
- `frontend/src/components/common/EmptyState.tsx`, `Pagination.tsx`, and `Skeleton.tsx` exist as shared components but are **unused** across pages (pages inline their own empty states and `res-pulse` skeleton divs).
- `Tabs.tsx` (L15) declares `variant?: 'underline' | 'pill' | 'segmented'` (used by `SlotBrowserPage.tsx` L99 as `variant="segmented"`), but `Tabs.tsx` (L19–24) ignores the `variant` prop completely.
- `AdminSlotsPage.tsx` (L26) declares `const [editSlot, setEditSlot] = useState<Slot | null>(null)` which is never rendered or updated.
- `Navbar.tsx` (L12) declares unused `mobileMenuOpen` state.
- `backend/src/middleware/authGuard.ts` (L94–102) exports `requireUser`, which is never used in any route.
- `backend/src/middleware/uploadMiddleware.js` (legacy JS file) sits alongside `backend/src/middleware/uploadMiddleware.ts`.

### 2.4 Stale Dependencies, Exposed Dev Routes & Monorepo Setup
- **Stale Map Dependency & Docs:** `frontend/package.json` (L14, L24) still includes `leaflet` and `@types/leaflet`, and `README.md` (L36, L47, L63) documents "Leaflet + OpenStreetMap", even though `ZoneMap.tsx` and `CarParkMap.tsx` now use `loadGoogleMaps` (`frontend/src/utils/googleMapsLoader.ts`).
- **Exposed Design System Route:** `frontend/src/App.tsx` (L41) exposes `/design-system` (`DesignSystemPage.tsx`) publicly without authentication, and `Sidebar.tsx` (L49) links to it in the Admin Sidebar.
- **Root vs Workspace Config:** Root `package.json` (L13–16) runs scripts via `npm --prefix backend|frontend` instead of npm workspaces, with `concurrently` in root `devDependencies` and app dependencies split across `frontend/package.json` and `backend/package.json`.

---

## 3. Missing Modals, Dialogs & Confirmations Inventory

ReserVa already has a reusable `Modal` component (`frontend/src/components/common/Modal.tsx`), yet multiple pages bypass it or lack essential modals altogether:

| Area / Action | Current Behavior | File & Lines | What Well-Known Systems Have |
| --- | --- | --- | --- |
| **Delete Vehicle** | Native `window.confirm()` | `MyVehiclesPage.tsx` L83–86 (`handleDeleteVehicle`) | Branded destructive confirmation modal showing plate/model and active-reservation warning |
| **Delete Zone** | Native `window.confirm()` | `AdminZonesPage.tsx` L105–108 (`handleDeleteZone`) | Confirmation modal warning about cascading slot/history impact |
| **Delete Slot** | Native `window.confirm()` | `AdminSlotsPage.tsx` L144–145 (`handleDeleteSlot`) | Confirmation modal showing slot number and active booking check |
| **Suspend / Reactivate User** | Native `window.confirm()` | `AdminUsersPage.tsx` L42–48 (`handleToggleStatus`) | Confirmation modal with optional suspension reason input (saved to `AuditLog`) |
| **Approve Vehicle** | Executes immediately, zero confirmation | `AdminVehiclesPage.tsx` L48–61 (`handleApprove`) | Confirmation or side-by-side verification modal after inspecting OR/CR |
| **Toggle Slot Maintenance** | Executes immediately, zero confirmation | `AdminSlotsPage.tsx` L131–142 (`handleToggleMaintenance`) | Confirmation modal warning if upcoming reservations are affected |
| **Edit Vehicle** | Missing (`api.updateVehicle` exists in `api.ts` L199–202, no UI) | `MyVehiclesPage.tsx` | Edit Vehicle modal for updating model/color/OR-CR document |
| **Edit Slot** | Missing (`editSlot` state declared at L26, unused) | `AdminSlotsPage.tsx` L26 | Edit Slot modal for `slotNumber`, `vehicleType`, `layoutRow`, `layoutCol` |
| **Reservation Detail & QR Pass** | Only Cancel modal exists (`cancelModalId` L229–252); `ReserveFlowPage.tsx` L526–535 renders static placeholder SVG | `MyReservationsPage.tsx`, `ReserveFlowPage.tsx` | Reservation Detail modal with real scannable QR code, check-in status, directions link, and receipt |
| **OR/CR Document Preview** | Renders generic file icon + hardcoded `http://localhost:5000/uploads/...` link | `AdminVehiclesPage.tsx` L233–266 (hardcoded URL L255) | Inline image/PDF preview modal using authenticated API endpoint / `VITE_API_URL` |
| **User Detail Inspection** | Missing | `AdminUsersPage.tsx` | User Detail modal showing registered vehicles, reservation history, and violations |

---

## 4. Frontend UX, Accessibility & Feature Gaps

### 4.1 UX, State Management & Real-Time Gaps
- **No React ErrorBoundary:** Neither `frontend/src/main.tsx` nor `frontend/src/App.tsx` wraps routes in an ErrorBoundary; any uncaught render or Google Maps error crashes the entire SPA.
- **Silent Fetch Failures:** `ParkingZonesPage.tsx` (L22–23), `SlotBrowserPage.tsx` (L52–53), `MyReservationsPage.tsx` (L29–30), and `AdminDashboardPage.tsx` (L18–19) only `console.error` on failure with no error banner or retry button (`AdminDashboardPage.tsx` L43 stays stuck on skeletons indefinitely if `data` is `null`).
- **Socket.IO Client Issues (`frontend/src/context/AuthContext.tsx`):**
  - Connects unconditionally on mount (L29–40) even when `token === null`, with no JWT handshake.
  - `logout()` (L83–87) clears `localStorage` and state but never calls `api.logout()` (`api.ts` L191) and never disconnects the socket.
  - Pages (`AdminDashboardPage.tsx`, `AdminReservationsPage.tsx`, `MyReservationsPage.tsx`, `ParkingZonesPage.tsx`, `SlotBrowserPage.tsx`) re-fetch entire lists on every `slot:updated` / `reservation:changed` event without debouncing or incremental patching.
  - `AdminDashboardPage.tsx` (L70–73) renders a hardcoded green `"Live Socket Sync"` badge regardless of actual `socket.connected` state.
- **Unwired Pagination & Non-Debounced Search:**
  - `Pagination.tsx` is unused. `SlotBrowserPage.tsx` (L44) hardcodes `limit: 500`, `AdminSlotsPage.tsx` (L57) hardcodes `limit: 250`, and `ReserveFlowPage.tsx` (L86) hardcodes `limit: 150`. `AdminReservationsPage.tsx`, `AdminUsersPage.tsx`, `AdminVehiclesPage.tsx`, and `MyReservationsPage.tsx` have no pagination.
  - Search inputs in `SlotBrowserPage.tsx` (L115), `AdminSlotsPage.tsx` (L186), `AdminReservationsPage.tsx` (L119), `AdminUsersPage.tsx` (L80), and `AdminVehiclesPage.tsx` (L114) require pressing Enter/Submit rather than debounced live filtering.

### 4.2 Accessibility (a11y) Gaps
- `Modal.tsx` (L48–57) has `role="dialog"`, `aria-modal="true"`, and `Escape` handling, but lacks `aria-labelledby`, focus trapping, initial focus placement, and focus restoration on close.
- `ReserveFlowPage.tsx` (L269–284) uses clickable `<div>` cards for vehicle selection instead of `<button>` / `role="radio"` with keyboard navigation.
- `DateTimePicker.tsx` (L72, L89, L106) `<label>` elements lack `htmlFor`/`id` linkage.
- Error banners in `LoginPage.tsx` (L62), `RegisterPage.tsx` (L54), and `ReserveFlowPage.tsx` (L196) lack `role="alert"`.
- Neither `UserLayout.tsx` nor `AdminLayout.tsx` has a skip-to-content link, and `CarParkMap.tsx` map mode lacks a keyboard-navigable slot list fallback.

### 4.3 Missing User & Admin Features vs. Well-Known Systems
- **Auth & Account:** No Forgot Password / Reset Password flow, no Change Password in `ProfilePage.tsx`, no email verification flow, and `LoginPage.tsx` (L35–44) exposes hardcoded demo credentials in the production UI.
- **Digital Pass & Gate Operations:** No scannable QR/barcode pass (`ReserveFlowPage.tsx` L526–535 is a static SVG), no self-service or guard Check-In / Check-Out, no Extend Reservation flow, no live grace-period/expiry countdown timer, and no Overstay/Violation alerts.
- **Booking & Discovery:** No Recurring Reservations (e.g., weekly class schedules), no Favorite zones/slots, no Waitlist / "Notify me when a slot opens" when a zone is full (`ParkingZonesPage.tsx` L193 just disables the button), no Pricing/Tariff breakdown or downloadable Receipt, and no "Open in Google Maps" turn-by-turn directions link from `ZoneMap.tsx` / `ReserveFlowPage.tsx`.
- **Notifications:** `Icon.tsx` (L101) defines a `bell` icon that is unused; there is no in-app Notification Center or email/push preference settings.
- **Admin Operations:** No CSV/PDF export for reservations, utilization, or audit logs; no dedicated searchable Audit Log page (only a truncated recent-activity card in `AdminDashboardPage.tsx` L222–245); no Bulk Actions (bulk approve/reject vehicles, bulk maintenance toggle, bulk cancel); and no QR/Plate scanner view for gate attendants.

---

## 5. Backend Security, Database, API & Concurrency Gaps

### 5.1 Authentication & Account Security
- **No Forgot / Reset / Change Password:** `backend/src/routes/auth.ts` (L17–21) only exposes `POST /register`, `POST /login`, `GET /me`, `PATCH /me`, and `POST /logout`. `updateProfileSchema` (`authController.ts` L22–26) only permits `fullName`, `phone`, and `college`.
- **No Email Verification:** `register` (`authController.ts` L28–75) immediately sets `status: 'active'` (L50) and returns a signed JWT (L54); `User` (`schema.prisma` L10–29) has no `emailVerified` or verification token columns.
- **No Refresh Tokens & Hardcoded Fallback Secret:** `signToken` (`authGuard.ts` L23–35) issues a single 7-day JWT (`expiresIn: process.env.JWT_EXPIRES_IN || '7d'`, L33) with hardcoded fallback `JWT_SECRET` `'wmsu_reserva_jwt_super_secret_dev_key_2026'` (L21).
- **No-Op Logout / No Revocation:** `logout` (`authController.ts` L212–214) returns success without blacklisting or revoking the JWT.
- **No Rate Limiting or Lockout:** `backend/package.json` has no `express-rate-limit`; `/api/auth/login` and `/api/auth/register` are unthrottled; `User` has no `failedLoginAttempts` or `lockedUntil`.
- **Coarse RBAC:** Only `'user'` vs `'admin'` (`authGuard.ts` L8, L80–92); no `guard`/`attendant` or `zone_manager` roles.

### 5.2 Database & Prisma Schema Gaps (`backend/prisma/schema.prisma`)
- **Stringly-Typed Enums:** All status/type fields (`User.role`, `User.memberType`, `User.status`, `Vehicle.type`, `Vehicle.verificationStatus`, `Zone.allowedVehicleType`, `Zone.status`, `Slot.vehicleType`, `Slot.status`, `Reservation.status`) are raw `String`s instead of Prisma `enum`s.
- **Missing Indexes:** No indexes on `User` (`role`, `status`, `memberType`), `Vehicle.verificationStatus`, `Zone`, or `AuditLog` (`performedBy`, `action`, `createdAt`).
- **Hard Deletes + Cascade History Loss:** `deleteVehicle` (`vehicleController.ts` L155), `deleteSlot` (`slotController.ts` L284), and `deleteZone` (`zoneController.ts` L167) perform hard deletes, while `Reservation` (`schema.prisma` L92–100) uses `onDelete: Cascade` on `user`, `vehicle`, and `slot`, silently destroying historical `expired`/`cancelled` reservations.
- **Incomplete `AuditLog`:** Only stores `action`, free-text `details`, `performedBy`, and `createdAt` (no `entityType`, `entityId`, `ipAddress`, or structured JSON metadata). Only `updateUserStatusAdmin` (`adminController.ts` L180) and `verifyVehicle` (`vehicleController.ts` L226) log; zone, slot, and reservation admin mutations do not.
- **Missing Domain Models:** No `Payment`/`Tariff`/`Invoice`, `Notification`, `Waitlist`/`RecurringReservation`, `CheckIn`/`CheckOut`/`qrToken`, or `Violation`/`Overstay` models (`cronService.ts` L11–72 simply expires reservations without overstay tracking).

### 5.3 API, Concurrency & Infrastructure Security Gaps
- **Double-Booking Race Condition (`reservationController.ts` L149–198):** `createReservation` uses Prisma's default `ReadCommitted` transaction without `SELECT ... FOR UPDATE` or a PostgreSQL exclusion constraint—two concurrent requests for the same `slotId` and overlapping time window can both pass `conflict === null` and double-book. Furthermore, the "1 active reservation per user" check (L80–94) and `MAX_VEHICLES_PER_USER` check (`vehicleController.ts` L45–52) run *outside* transactions.
- **Missing Validation Middleware on Vehicle Routes:** `backend/src/routes/vehicles.ts` (L18–19) does **not** attach `validateBody(addVehicleSchema)` or `validateBody(updateVehicleSchema)` even though both schemas are imported at L7–8.
- **Unvalidated `:id` Params & Past Start Times:** Controllers use `parseInt(String(req.params.id), 10)` without `isNaN` checks (non-numeric IDs cause 500s). `createReservation` (L23–59) does not reject `startTime` in the past, and `operatingHours` parsing (L129–146) is fragile and server-timezone-dependent.
- **Unbounded List Endpoints:** `getMyReservations`, `getMyVehicles`, `getZones`, `getUsersAdmin`, and `getVehiclesAdmin` have no pagination; `getReservationsAdmin` (`reservationController.ts` L333) hardcodes `take: 100` with no `page` or `total`.
- **Broken CORS & Missing `helmet`:** Both `app.ts` (L22–29) and `socketService.ts` (L9–16) fall through to `callback(null, true)`, allowing **any** origin with `credentials: true`. No `helmet` middleware is installed.
- **Insecure File Uploads & Public `/uploads`:** `uploadOrCr` (`uploadMiddleware.ts` L27–39) checks only client-spoofable MIME types (no magic-byte check) and keeps client `extname`; `app.ts` (L39) serves `/uploads` publicly via `express.static` with no authentication; `deleteVehicle` never unlinks orphaned files from `storage/uploads/`.
- **Unauthenticated Socket.IO Broadcasts:** `initSocket` (`socketService.ts` L6–45) has no JWT verification middleware and broadcasts all reservation/slot events globally via `io.emit` without rooms.
- **Inconsistent Error Mapping & Health Check:** Unhandled Prisma errors (`P2002`, `P2025`, `P2003`) and Multer errors leak as 500s (`app.ts` L67–78); `GET /api/health` (L50–56) does not verify database connectivity; no `/metrics` or OpenAPI/Swagger documentation exists.

---

## 6. Testing & DevOps Gaps

- **Backend Tests (`backend/test/`):**
  - `apiEndpoints.test.js` (73 lines) runs 6 basic checks against `dist/app.js` and a live seeded DB.
  - `businessRules.test.js` (80 lines), `conflictLogic.test.js` (60 lines), and `roleGuard.test.js` (62 lines) test **inline synthetic/copy-pasted helpers** rather than importing actual controllers, `BUSINESS_RULES`, or `authGuard.ts`.
  - Zero test coverage for `authController`, `vehicleController`, `reservationController` concurrency/conflicts, `slotController`, `zoneController`, `adminController`, `cronService`, or `socketService`.
- **Frontend Tests (`frontend/src/__tests__/`):**
  - Only 5 isolated component tests (`Badge`, `Button`, `CarParkMap`, `DateTimePicker`, `SlotGridCell`). Zero tests for `AuthContext`, `api.ts`, `ProtectedRoute`, `Modal`, or any user/admin page flow.
- **DevOps & Runtime Operations:**
  - No `.github/workflows` CI/CD pipeline (lint, typecheck, test, build).
  - Unstructured `console.log` / `console.error` across `server.ts`, `app.ts`, `cronService.ts`, and `seed.ts` (no `pino`/`winston` or HTTP request logger).
  - Incomplete graceful shutdown in `backend/src/server.ts` (L31–41): does not close `io`, does not stop the `node-cron` task, and lacks a force-exit timeout or `unhandledRejection` handler.

---

## 7. Comparison Matrix vs. Well-Known Parking Systems

| Capability | SpotHero / ParkWhiz / Campus Portals | ReserVa Current State | Gap Severity |
| --- | --- | --- | --- |
| **Atomic Slot Locking** | `SELECT FOR UPDATE` / exclusion constraint | `ReadCommitted` transaction (race condition) | Critical |
| **Authenticated File Access** | Signed URLs / auth-gated downloads | Public `express.static('/uploads')` | Critical |
| **CORS & Security Headers** | Strict origin allowlist + `helmet` + rate limit | CORS allows all origins; no `helmet`/rate limit | Critical |
| **Branded Confirmation Modals** | Consistent modals for all destructive actions | 4x `window.confirm()`, 2x unconfirmed | High |
| **Scannable QR / Gate Pass** | Dynamic signed QR + check-in/out + extend | Static placeholder SVG, no check-in/out | High |
| **Password Reset & Verification** | Forgot/reset password + email verification | Missing completely | High |
| **Notifications & Overstay Alerts** | In-app bell + email/push + overstay tracking | Unused `bell` icon; silent auto-expiry | High |
| **Pagination & Live Search** | Server pagination + debounced filters | Unbounded lists / hardcoded limits | Medium |
| **Audit Trail & Exports** | Full structured audit log + CSV/PDF export | Partial `AuditLog`; no export | Medium |
| **Styling & Asset Hygiene** | Single design system, clean build | Legacy `public/*.html`, dual tokens, broken vars | Medium |

---

## 8. Prioritized Remediation Roadmap

### P0 — Critical Security & Data Integrity
1. Fix CORS allowlist in `backend/src/app.ts` and `socketService.ts`; add `helmet` and `express-rate-limit` on `/api/auth/*`.
2. Protect `/uploads` behind an authenticated controller endpoint (or signed URLs), validate magic bytes, and unlink files on `deleteVehicle`.
3. Prevent double-booking race conditions in `createReservation` using `SELECT ... FOR UPDATE` or a PostgreSQL `EXCLUDE USING gist` constraint, and move per-user active-reservation and vehicle-limit checks inside transactions.
4. Attach `validateBody(addVehicleSchema)` / `validateBody(updateVehicleSchema)` in `backend/src/routes/vehicles.ts` and validate all `:id` route params.
5. Add JWT authentication and user/admin rooms to `socketService.ts`, and disconnect/reconnect cleanly in `AuthContext.tsx`.

### P1 — High-Impact UX, Modals & Lifecycle Features
1. Replace all 4 `window.confirm()` calls (`MyVehiclesPage`, `AdminZonesPage`, `AdminSlotsPage`, `AdminUsersPage`) and add confirmation modals for `AdminVehiclesPage` approval and `AdminSlotsPage` maintenance toggle.
2. Build missing modals: **Edit Vehicle** (`MyVehiclesPage`), **Edit Slot** (`AdminSlotsPage`), **Reservation Detail & real QR Pass** (`MyReservationsPage`, `ReserveFlowPage`), **Inline OR/CR Preview** (`AdminVehiclesPage`), and **User Detail** (`AdminUsersPage`).
3. Add React `ErrorBoundary`, error/retry states on all data-fetching pages, `aria-labelledby` + focus trapping in `Modal.tsx`, and fix `role="alert"` / `<label htmlFor>` accessibility gaps.
4. Implement Forgot/Reset/Change Password and Check-In / Check-Out / Extend Reservation workflows.

### P2 — Design Hygiene, Maintainability & DevOps
1. Remove legacy `frontend/public/*.html`, `public/css/styles.css`, `public/js/app.js`, `leaflet` dependencies, and `backend/src/middleware/uploadMiddleware.js`.
2. Consolidate `styles/tokens.css` and `theme/tokens.ts`; fix undefined `--color-primary-dark`, `--shadow-card`, `res-pulse`, `res-spin`, and `Tabs.tsx` `variant` prop; gate `/design-system` behind dev/admin.
3. Convert `schema.prisma` string statuses to `enum`s, add missing indexes, switch to soft deletes (`deletedAt`), and expand `AuditLog` + CSV export.
4. Replace synthetic backend tests with real integration tests, add frontend page/context tests, add structured logging + graceful `io`/`cron` shutdown, and add GitHub Actions CI.
