# WMSU ReserVa — Campus Parking Reservation System

[![License: MIT](https://img.shields.io/badge/License-MIT-crimson.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-v20%2B-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19.0-61dafb.svg)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-4.21-lightgrey.svg)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2B-336791.svg)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6.4-2D3748.svg)](https://www.prisma.io/)
[![CSS: Plain CSS Tokens](https://img.shields.io/badge/CSS-Tokens_%26_BEM-crimson.svg)](#design-system--styling-architecture)

A modern, responsive, full-stack campus parking reservation platform built for **Western Mindanao State University (WMSU)** in Zamboanga City, Philippines. The system centralizes space allocation, alleviates campus congestion, enforces strict fair-use reservation policies, and provides administrative oversight with live slot availability tracking.

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Target Architecture & Tech Stack](#target-architecture--tech-stack)
3. [Design System & Styling Architecture](#design-system--styling-architecture)
4. [Campus Topology & Capacity](#campus-topology--capacity)
5. [Core Features & Business Rules](#core-features--business-rules)
6. [Database Schema](#database-schema)
7. [API Catalog](#api-catalog)
8. [Environment Variables](#environment-variables)
9. [Getting Started & Local Setup](#getting-started--local-setup)
10. [Deployment (Vercel + Render)](#deployment-vercel--render)
11. [Automated Testing & Quality Verification](#automated-testing--quality-verification)
12. [Intentional Scope Exclusions](#intentional-scope-exclusions)

---

## System Overview

WMSU ReserVa provides students, faculty, and administrative staff with a real-time reservation and parking management platform:
- **Student & Staff Users**: Register campus vehicles with official Land Transportation Office (LTO) OR/CR proof, explore available zones and slots on an interactive Leaflet map, reserve parking within operating hours, and monitor active reservations.
- **Campus Administrators**: Manage zones, create and maintain slots, review and approve/reject vehicle documents with transparent feedback, monitor live arrivals and no-shows, and inspect daily, weekly, and monthly utilization analytics.

---

## Target Architecture & Tech Stack

```
┌────────────────────────────────────────────────────────┐
│                   Frontend (React 19)                  │
│  Vite • TypeScript • Plain CSS Tokens • BEM Components │
│  Google Maps • Hand-built SVG Charts                   │
│  User Portal (Responsive)   │ Admin Portal (Sidebar)   │
└───────────────────────────┬────────────────────────────┘
                            │ REST API & WebSocket (ws://)
┌───────────────────────────▼────────────────────────────┐
│                  Backend (Express.js)                  │
│  JavaScript • JWT Auth • Socket.IO • node-cron         │
│  Controllers • Middleware (Auth & RBAC) • Services     │
└───────────────────────────┬────────────────────────────┘
                            │ Prisma ORM
┌───────────────────────────▼────────────────────────────┐
│               PostgreSQL Database (v16+)               │
│  Users • Vehicles • Zones • Slots • Reservations • Logs│
└────────────────────────────────────────────────────────┘
```

- **Frontend**: React 19, Vite (JavaScript), plain CSS tokens (`tokens.css`), BEM component styles (`components.css`), layout styles (`layout.css`), Google Maps campus overlays, hand-built SVG charts, Vitest + React Testing Library. **Zero Tailwind CSS and zero third-party UI component libraries.**
- **Backend**: Express.js REST API (JavaScript), Socket.IO for real-time broadcasts, `node-cron` scheduled background worker (every 1 minute) for leeway checks and auto-expiry.
- **Database & Persistence**: PostgreSQL relational database with Prisma ORM (migrations, type-safe client, declarative schema).
- **Security & Authorization**: JWT stateless tokens stored in browser storage, bcrypt password hashing (10 salt rounds), role-based middleware (`user` vs `admin`).

---

## Design System & Styling Architecture

### WMSU Fighting Crimsons Color Palette
- **Primary**: Crimson `#A6192E` (`var(--color-primary)`)
- **Primary Dark / Header / Sidebar**: Maroon `#7A1020` (`var(--color-primary-dark)`)
- **Primary Tint**: Tint `#FDECEE` (`var(--color-primary-tint)`)
- **Surface**: White `#FFFFFF` (`var(--color-surface)`)
- **Page Background**: Light Gray `#F7F7F8` (`var(--color-background)`)
- **Text**: Dark Charcoal `#1A1A1A` (`var(--color-text)`)
- **Muted Text**: Medium Gray `#6B6B73` (`var(--color-text-muted)`)
- **Borders**: `#E4E4E7` (`var(--color-border)`)

### Semantic Status Colors (Icon + Text Pairing)
Per accessibility guidelines, **color alone never conveys status**:
- **Available**: Emerald Green `#2E7D32` with check icon (`.res-badge--available`, `.res-slot-cell--available`)
- **Reserved**: WMSU Crimson `#A6192E` with clock/ticket icon (`.res-badge--reserved`, `.res-slot-cell--reserved`)
- **Occupied**: Charcoal `#52525B` with vehicle icon (`.res-badge--occupied`, `.res-slot-cell--occupied`)
- **Expired**: Muted Gray `#9CA3AF` with clock icon (`.res-badge--expired`)
- **Maintenance**: Amber `#B45309` with warning icon (`.res-badge--maintenance`, `.res-slot-cell--maintenance`)
- **Pending Verification**: Amber `#92400E` with clock icon (`.res-badge--pending`)
- **Verified**: Emerald Green `#15803D` with check icon (`.res-badge--verified`)
- **Rejected**: Maroon `#7A1020` with close icon (`.res-badge--rejected`)

### Reusable BEM Components
- `.res-btn` / `.res-btn--primary` / `.res-btn--secondary` / `.res-btn--danger` / `.res-btn--outline` / `.res-btn--ghost` (44px touch targets)
- `.res-badge` / `.res-badge--*` (WCAG compliant status tags)
- `.res-card` (12px border radius, subtle elevation)
- `.res-slot-cell` / `.res-slot-cell--*` (interactive 2D slot cell supporting `layoutRow`/`layoutCol`)
- `.res-modal-backdrop` / `.res-modal` (accessible dialog with keyboard dismiss)
- `.res-toast` (feedback notifications)
- `.res-tabs` / `.res-tab--active`
- `.res-table` (zebra striping, responsive overflow)
- `<ZoneMap>`: Interactive Leaflet map card with custom WMSU marker pin
- `<CarParkMap>`: Dedicated 2D Top-Down Architectural Blueprint & 3D Isometric View with pitch/rotation controls, live status highlighting, parking infrastructure (Gate 1 Entry boom barrier, Gate 2 Campus Exit, two-way central drive aisle), and 3D vehicle models rendered in occupied stalls.

---

## Campus Topology & Capacity

The platform manages two campus parking grounds in Baliwasan, Zamboanga City:

| Campus Location | Address | Sample Slots | Geographic Coordinates* | Operating Hours |
| :--- | :--- | :--- | :--- | :--- |
| **Campus A Parking** | WMSU Main Campus, University Parking Lot (Museum & CED) | **180 Slots** (120 Regular, 10 PWD, 10 EV, 40 Motorcycle) | `6.9135° N, 122.0608° E` | Mon–Sat: 05:30 – 21:00 |
| **Campus B Parking** | WMSU Campus B, San Jose Road (Science & ILS Quad) | **100 Slots** (70 Regular, 6 PWD, 4 Reserved, 20 Motorcycle) | `6.9139° N, 122.0626° E` | Mon–Sat: 06:00 – 20:00 |

*\*Note: Coordinates calibrated to exact university lot locations as identified on campus survey.*

---

## Core Features & Business Rules

### 1. Anti-Spam Reservation Policy
- **Strict Limit**: Exactly **1 active reservation** per user at any given time (`reserved` or `occupied`).
- A user cannot reserve a new slot until their existing reservation is completed, cancelled, or expired.

### 2. Vehicle Verification Gate
- Only vehicles with **verified** status (`verificationStatus = 'verified'`) can be used to reserve parking spaces.
- Students and staff may register up to **3 vehicles** under their account.
- Each vehicle requires uploading an official OR/CR document.
- Administrators review submissions and can approve or reject with custom feedback visible to the user.

### 3. Arrival Leeway & Auto-Expiry
- **15-Minute Leeway**: If a user does not arrive within **15 minutes** past the reservation start time, the scheduled `node-cron` worker automatically marks the reservation as `expired` and frees the slot.
- **Duration vs. Leeway**: Duration defines total parking time (15 minutes to 8 hours), distinct from the 15-minute arrival grace window.
- **End-Time Expiry**: When the reservation end time is reached, active reservations automatically transition to `expired`.

### 4. Advance Booking Windows & Intervals
- Booking intervals are allowed in increments of **15 minutes** (minimum duration: 15 minutes; maximum duration: 8 hours).
- Users may reserve slots up to **3 days in advance**.
- Free cancellation is permitted strictly **before** the scheduled start time.

---

## Database Schema

```prisma
model User {
  id           Int           @id @default(autoincrement())
  fullName     String
  email        String        @unique
  passwordHash String
  role         Role          @default(user)
  memberType   MemberType    @default(student)
  idNumber     String?
  college      String?
  phone        String?
  status       UserStatus    @default(active)
  createdAt    DateTime      @default(now())
  vehicles     Vehicle[]
  reservations Reservation[]
  auditLogs    AuditLog[]
}

model Vehicle {
  id                 Int                @id @default(autoincrement())
  userId             Int
  plateNumber        String             @unique
  type               VehicleType
  make               String?
  model              String?
  color              String?
  orCrDocument       String?
  verificationStatus VerificationStatus @default(pending)
  rejectionReason    String?
  createdAt          DateTime           @default(now())
  user               User               @relation(fields: [userId], references: [id])
  reservations       Reservation[]
}

model Zone {
  id                 Int          @id @default(autoincrement())
  name               String       @unique
  location           String
  latitude           Float?
  longitude          Float?
  gridRows           Int?         @default(10)
  gridCols           Int?         @default(18)
  capacity           Int
  allowedVehicleType String       @default("mixed")
  operatingHours     String       @default("05:30 - 21:00")
  status             ZoneStatus   @default(open)
  createdAt          DateTime     @default(now())
  slots              Slot[]
}

model Slot {
  id           Int           @id @default(autoincrement())
  zoneId       Int
  slotNumber   String        @unique
  vehicleType  SlotType      @default(car)
  status       SlotStatus    @default(available)
  layoutRow    Int?
  layoutCol    Int?
  createdAt    DateTime      @default(now())
  zone         Zone          @relation(fields: [zoneId], references: [id])
  reservations Reservation[]
}

model Reservation {
  id            Int               @id @default(autoincrement())
  referenceCode String            @unique
  userId        Int
  vehicleId     Int
  slotId        Int
  startTime     DateTime
  endTime       DateTime
  status        ReservationStatus @default(reserved)
  createdAt     DateTime          @default(now())
  user          User              @relation(fields: [userId], references: [id])
  vehicle       Vehicle           @relation(fields: [vehicleId], references: [id])
  slot          Slot              @relation(fields: [slotId], references: [id])
}

model AuditLog {
  id        Int      @id @default(autoincrement())
  userId    Int?
  action    String
  details   String
  ipAddress String?
  createdAt DateTime @default(now())
  user      User?    @relation(fields: [userId], references: [id])
}
```

---

## API Catalog

### Public & Authentication
- `POST /api/auth/register` — Create student/staff account
- `POST /api/auth/login` — Authenticate and receive JWT token
- `GET /api/auth/me` — Retrieve current authenticated profile
- `PATCH /api/auth/me` — Update phone or college affiliation
- `GET /api/health` — Health check endpoint

### Campus Zones & Slots
- `GET /api/zones` — List all campus zones with live slot counts
- `GET /api/zones/:id` — Get single zone details
- `GET /api/slots` — Search & filter slots (`q`, `zoneId`, `vehicleType`, `status`, `page`, `limit`)
- `GET /api/slots/availability` — Real-time slot availability statistics

### Vehicle Management (User)
- `GET /api/vehicles` — List user's registered vehicles
- `POST /api/vehicles` — Register vehicle and upload OR/CR document
- `DELETE /api/vehicles/:id` — Remove unverified vehicle

### Reservations (User)
- `POST /api/reservations` — Book a parking slot (validates vehicle, overlap, single active rule)
- `GET /api/reservations/mine` — List user's bookings (upcoming, active, past)
- `PATCH /api/reservations/:id/cancel` — Cancel reservation before start time

### Administration (Admin Only)
- `GET /api/admin/dashboard` — Aggregated KPIs, utilization reports, and audit logs
- `POST /api/admin/zones` — Create a new parking zone
- `PUT /api/admin/zones/:id` — Update zone parameters and operating hours
- `DELETE /api/admin/zones/:id` — Delete zone (blocked if active reservations exist)
- `POST /api/admin/slots` — Create single slot
- `POST /api/admin/slots/bulk` — Generate sequential slots (`prefix`, `startNumber`, `endNumber`)
- `PATCH /api/admin/slots/:id` — Toggle maintenance or update slot type
- `DELETE /api/admin/slots/:id` — Delete slot (blocked if active reservations exist)
- `GET /api/admin/vehicles` — List all submitted vehicles
- `PATCH /api/admin/vehicles/:id/verify` — Approve or reject with reason
- `GET /api/admin/reservations` — Monitor all campus reservations
- `PATCH /api/admin/reservations/:id/status` — Manually update status (`occupied`, `expired`, `cancelled`)
- `GET /api/admin/users` — List campus users
- `PATCH /api/admin/users/:id/status` — Suspend or reactivate user account

---

## Environment Variables

### Backend (`backend/.env`)
```ini
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://reserva_user:reserva_password@localhost:5432/reserva_db?schema=public"
JWT_SECRET="a-random-string-of-at-least-32-characters"   # required in production
CLIENT_ORIGIN="http://localhost:5173"                       # comma-separated list allowed
BOOTSTRAP_ADMIN_EMAIL="admin@wmsu.edu.ph"
BOOTSTRAP_ADMIN_PASSWORD="choose-a-strong-password"
BOOTSTRAP_ADMIN_NAME="Campus Administrator"

# Email for password resets and new-account links.
# Leave SMTP_HOST empty in development: links are printed to the server log.
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
MAIL_FROM="WMSU ReserVa <no-reply@wmsu.edu.ph>"
```

Booking rules (grace period, durations, booking window, daily cut-off, waitlist hold, vehicles per driver) start from the env defaults in `backend/.env.example` and are then managed by administrators on **Admin → Settings**; saved values are stored in the database and override the env.

### Frontend (`frontend/.env`)
```ini
VITE_API_URL="http://localhost:5000/api"
VITE_SOCKET_URL="http://localhost:5000"
VITE_GOOGLE_MAPS_API_KEY="your_google_maps_api_key_here"
```

---

## Getting Started & Local Setup

### Prerequisites
- Node.js v20+ and npm
- PostgreSQL v16+ (or Docker)

### Installation & Launch

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Initialize Database & Campus Topology**:
   ```bash
   # Push schema to PostgreSQL
   npx prisma db push --schema=./backend/prisma/schema.prisma

   # Seed Campus A & B zones and slots (no demo accounts).
   # Skips when zones already exist; add -- --force to reset campus data (deletes all reservations).
   npm run seed
   ```

4. **Run the checks** (backend tests need the database):
   ```bash
   npm test          # backend tests, frontend lint, frontend tests, production build
   ```
   The same checks run in GitHub Actions on every pull request (`.github/workflows/ci.yml`).

3. **Run Both Backend and Frontend**:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000`

Register a normal user account from `/register`. The first admin is created automatically when `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` are set and no admin exists yet.

---

## Deployment (Vercel + Render)

### Backend on Render
- Blueprint: `render.yaml` (web service `reserva-api` + Postgres `reserva-db`)
- Build: `npm install && npm run build` (from `backend/`)
- Pre-deploy: `npm run db:deploy` (schema push; the seed only runs on an empty database)
- Start: `npm start`
- Required env: `CLIENT_ORIGIN` (Vercel URL), `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`; set `SMTP_*` so password-reset emails are delivered

### Frontend on Vercel
- Root directory: `frontend`
- Env: `VITE_API_URL`, `VITE_SOCKET_URL`, `VITE_GOOGLE_MAPS_API_KEY`
- SPA rewrites are defined in `frontend/vercel.json`

---

## Automated Testing & Quality Verification

Run the complete test suite across both frontend and backend:
```bash
npm test
```

### Test Suite Coverage:
- **Backend**: 31 tests passing (`node --test test/*.test.js`)
  - REST endpoint contracts
  - Core business rules (15-min min, 8-hour max, 3-day window, 15-min arrival leeway, single active reservation)
  - Interval overlap conflict detection
  - JWT Authentication & RBAC middleware
- **Frontend**: 26 tests passing (`vitest run`)
  - `Badge.test.tsx` (semantic status colors, BEM modifiers, icon+text coupling)
  - `Button.test.tsx` (primary/secondary/danger variants, 44px min-height, loading states)
  - `SlotGridCell.test.tsx` (accessible labeling, selection modifiers, click handlers)
  - `DateTimePicker.test.tsx` (booking rules, operating hour validations)
- **Production Bundle**: TypeScript clean compilation (`tsc -b`), zero build errors.
- **CSS Quality**: 0 Tailwind CSS classes remaining in the codebase.

---

## Intentional Scope Exclusions

As specified by project criteria, the following items are intentionally omitted:
- Payments, fees, and refunds
- Penalty points and appeals
- Waitlist management
- Parking permits and sticker sales
- Events and campus announcements
- Guard mobile app
- Visitor accounts
- Automated license plate recognition (ALPR) hardware
- PWA / offline mode
- Filipino translations
- Dark mode
- Playwright E2E tests
