# WMSU ReserVa — Campus Parking Reservation System

[![License: MIT](https://img.shields.io/badge/License-MIT-crimson.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-v20%2B-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19.0-61dafb.svg)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-4.21-lightgrey.svg)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2B-336791.svg)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6.4-2D3748.svg)](https://www.prisma.io/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-v4-38bdf8.svg)](https://tailwindcss.com/)

A modern, responsive, full-stack campus parking reservation platform built for **Western Mindanao State University (WMSU)** in Zamboanga City, Philippines. The system centralizes space allocation, alleviates campus congestion, enforces strict fair-use reservation policies, and provides administrative oversight with live slot availability tracking.

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Target Architecture & Tech Stack](#target-architecture--tech-stack)
3. [Campus Topology & Sample Capacity](#campus-topology--sample-capacity)
4. [Core Features & Business Rules](#core-features--business-rules)
5. [Database Schema](#database-schema)
6. [API Catalog](#api-catalog)
7. [Environment Variables](#environment-variables)
8. [Getting Started & Local Setup](#getting-started--local-setup)
9. [Seed Accounts](#seed-accounts)
10. [Automated Testing & Quality Verification](#automated-testing--quality-verification)
11. [Design System & Theme](#design-system--theme)
12. [Professor Critique Matrix](#professor-critique-matrix)
13. [Intentional Scope Exclusions](#intentional-scope-exclusions)

---

## System Overview

WMSU ReserVa provides students, faculty, and administrative staff with a real-time reservation and parking management platform:
- **Student & Staff Users** register their campus vehicles with official Land Transportation Office (LTO) OR/CR proof, explore available zones and slots, reserve parking within operating hours, and monitor their active reservations.
- **Campus Administrators** manage zones, create and maintain slots, review and approve/reject vehicle documents with transparent feedback, monitor live arrivals and no-shows, and inspect daily, weekly, and monthly utilization analytics.

---

## Target Architecture & Tech Stack

```
┌────────────────────────────────────────────────────────┐
│                   Frontend (React 19)                  │
│  Vite • TypeScript • Tailwind CSS v4 • Lucide Icons    │
│  User Portal (Mobile-First)  │ Admin Portal (Sidebar)   │
└───────────────────────────┬────────────────────────────┘
                            │ REST API & WebSocket (ws://)
┌───────────────────────────▼────────────────────────────┐
│                  Backend (Express.js)                  │
│  TypeScript • JWT Auth • Socket.IO • node-cron         │
│  Controllers • Middleware (Auth & RBAC) • Services     │
└───────────────────────────┬────────────────────────────┘
                            │ Prisma ORM
┌───────────────────────────▼────────────────────────────┐
│               PostgreSQL Database (v16+)               │
│  Users • Vehicles • Zones • Slots • Reservations • Logs│
└────────────────────────────────────────────────────────┘
```

- **Frontend**: React 19, TypeScript strict mode, Vite, Tailwind CSS v4 with custom WMSU Fighting Crimsons design tokens, Lucide React icons, Vitest + React Testing Library.
- **Backend**: Express.js REST API, TypeScript, Socket.IO for real-time broadcasts, `node-cron` scheduled background worker (every 1 minute) for leeway checks and auto-expiry.
- **Database & Persistence**: PostgreSQL relational database with Prisma ORM (migrations, type-safe client, declarative schema).
- **Security & Authorization**: JWT stateless tokens stored securely in browser storage, bcrypt password hashing (10 salt rounds), role-based middleware (`user` vs `admin`).

---

## Campus Topology & Sample Capacity

The platform manages two distinct campus locations in Baliwasan, Zamboanga City:

| Campus Location | Address | Sample Slots | Zones Included | Operating Hours |
| :--- | :--- | :--- | :--- | :--- |
| **Campus A Parking** | Normal Road, Baliwasan | **180 Slots** (120 Regular, 10 PWD, 6 EV, 4 Reserved, 40 Motorcycle) | Zone A1, Zone A2, Zone A3 | Mon–Sat: 05:30 – 21:00 |
| **Campus B Parking** | San Jose Road, Baliwasan | **100 Slots** (70 Regular, 6 PWD, 4 Reserved, 20 Motorcycle) | Zone B1, Zone B2 | Mon–Sat: 06:00 – 20:00 |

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
- **15-Minute Leeway**: If a user does not arrive and check in within **15 minutes** past the reservation start time, the scheduled `node-cron` worker automatically marks the reservation as `expired` and frees the slot.
- **Duration vs. Leeway**: Duration defines total parking time (15 minutes to 8 hours), distinct from the 15-minute arrival grace window.
- **End-Time Expiry**: When the reservation end time is reached, active reservations automatically transition to `expired`.

### 4. Advance Booking Windows & Intervals
- Booking intervals are allowed in increments of **15 minutes** (minimum duration: 15 minutes; maximum duration: 8 hours).
- Users may reserve slots up to **3 days in advance**.
- Reservations are strictly constrained within the zone's operating hours.
- Cancellations are permitted at any time **before** the scheduled start time.

### 5. Real-Time Slot Tracking
- Socket.IO connection emits `slot:status_changed` and `reservation:updated` events immediately whenever a reservation is created, cancelled, checked in, or expired.
- Fallback polling is embedded in the frontend API client.

---

## Database Schema

Prisma models located in [backend/prisma/schema.prisma](file:///backend/prisma/schema.prisma):

```mermaid
erDiagram
    User ||--o{ Vehicle : "owns (max 3)"
    User ||--o{ Reservation : "places"
    User ||--o{ AuditLog : "initiates"
    Zone ||--o{ Slot : "contains"
    Slot ||--o{ Reservation : "allocated to"
    Vehicle ||--o{ Reservation : "used in"

    User {
        int id PK
        string fullName
        string email UK
        string passwordHash
        string role
        string memberType
        string status
    }
    Vehicle {
        int id PK
        int userId FK
        string plateNumber UK
        string type
        string verificationStatus
        string rejectionReason
    }
    Zone {
        int id PK
        string name
        string location
        int capacity
        string allowedVehicleType
        string operatingHours
    }
    Slot {
        int id PK
        int zoneId FK
        string slotNumber
        string vehicleType
        string status
    }
    Reservation {
        int id PK
        int userId FK
        int vehicleId FK
        int slotId FK
        datetime startTime
        datetime endTime
        string status
    }
    AuditLog {
        int id PK
        string action
        string details
        int performedBy FK
    }
```

---

## API Catalog

Base URL: `http://localhost:5000/api`

### Authentication (`/api/auth`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register new student/staff account | No |
| `POST` | `/api/auth/login` | Authenticate and obtain JWT token | No |
| `GET` | `/api/auth/me` | Fetch authenticated user profile | Bearer Token |

### Vehicles (`/api/vehicles`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/vehicles` | List user's registered vehicles | Bearer Token |
| `POST` | `/api/vehicles` | Register vehicle with OR/CR file upload | Bearer Token |
| `GET` | `/api/vehicles/:id` | Get vehicle details | Bearer Token |
| `DELETE` | `/api/vehicles/:id` | Remove unverified or inactive vehicle | Bearer Token |

### Parking Zones (`/api/zones`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/zones` | List all parking zones with slot summaries | Public |
| `GET` | `/api/zones/:id` | Get zone details with list of slots | Public |

### Parking Slots (`/api/slots`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/slots` | Query slots by zone, status, or vehicle type | Public |
| `GET` | `/api/slots/availability` | Real-time counts (total, available, occupied) | Public |
| `GET` | `/api/slots/:id` | Get slot details | Public |
| `PATCH` | `/api/slots/:id/status` | Update slot status (maintenance/available) | Admin |

### Reservations (`/api/reservations`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reservations` | List user's reservations | Bearer Token |
| `POST` | `/api/reservations` | Create reservation (validates rules & conflicts) | Bearer Token |
| `PATCH` | `/api/reservations/:id/cancel` | Cancel pending reservation before start | Bearer Token |

### Administrator Control (`/api/admin`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/stats` | KPI statistics (slots, occupancy rate, pending) | Admin |
| `GET` | `/api/admin/reports` | Daily, weekly, monthly parking usage reports | Admin |
| `GET` | `/api/admin/vehicles` | List all vehicles across campus with filter | Admin |
| `PATCH` | `/api/admin/vehicles/:id/status`| Verify or reject vehicle with reason | Admin |
| `GET` | `/api/admin/reservations` | Live master reservation list | Admin |
| `PATCH` | `/api/admin/reservations/:id/status`| Check-in or manually cancel reservation | Admin |
| `GET` | `/api/admin/users` | List all registered accounts | Admin |
| `PATCH` | `/api/admin/users/:id/status` | Activate or suspend user account | Admin |
| `POST` | `/api/admin/zones` | Create new parking zone | Admin |
| `PUT` | `/api/admin/zones/:id` | Update parking zone details | Admin |
| `POST` | `/api/admin/slots` | Create new parking slot | Admin |
| `PUT` | `/api/admin/slots/:id` | Update slot configuration | Admin |
| `DELETE` | `/api/admin/slots/:id` | Delete parking slot | Admin |

---

## Environment Variables

### Backend Configuration (`backend/.env`)

```ini
PORT=5000
DATABASE_URL="postgresql://reserva_user:reserva_password@localhost:5432/reserva_db?schema=public"
JWT_SECRET="reserva_jwt_super_secret_production_key_wmsu_crimson_2026"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="http://localhost:5173"
CLIENT_URL="http://localhost:5173"
NODE_ENV="development"
```

### Frontend Configuration (`frontend/.env`)

```ini
VITE_API_URL="http://localhost:5000/api"
VITE_SOCKET_URL="http://localhost:5000"
```

---

## Getting Started & Local Setup

### Prerequisites
- **Node.js**: v20 or higher
- **PostgreSQL**: Local service or Docker container running on port `5432`

### 1. Database Setup with Docker (Recommended)

From the project root:
```bash
docker compose up -d
```
This spins up PostgreSQL 16 on `localhost:5432` with user `reserva_user`, password `reserva_password`, and database `reserva_db`.

### 2. Install Dependencies

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

### 3. Initialize & Seed Database

```bash
# Push schema to database
npm --prefix backend run db:push

# Seed Campus A (180 slots), Campus B (100 slots), demo users & vehicles
npm --prefix backend run seed
```

### 4. Run the Development Servers

```bash
# Starts backend (:5000) and frontend (:5173) concurrently
npm run dev
```

Visit the web application at **`http://localhost:5173`**.

---

## Seed Accounts

| Role | Email | Password | Pre-seeded Status |
| :--- | :--- | :--- | :--- |
| **System Administrator** | `admin@wmsu.edu.ph` | `AdminPassword123!` | Full admin privileges |
| **Student** | `student@wmsu.edu.ph` | `StudentPassword123!` | Pre-verified car (`ZAM-1234`) & motorcycle (`MC-9999`) |
| **Faculty / Staff** | `staff@wmsu.edu.ph` | `StaffPassword123!` | Pre-verified SUV (`WMSU-5678`) |

---

## Automated Testing & Quality Verification

Run the entire automated verification suite with a single command from root:

```bash
npm test
```

This runs:
1. **Backend Tests (31 tests)**:
   - REST API endpoint integration tests (`/api/health`, `/api/zones`, `/api/slots/availability`, `/api/auth/login`).
   - Core business rule validations (15-min minimum booking, 8-hour maximum duration, 3-day advance window, 15-min arrival leeway, 1-active reservation constraint).
   - Conflict prevention interval overlap predicates (encompassing, interior, left-overlap, right-overlap, back-to-back, disjoint).
   - JWT authentication & role-based middleware guards (student vs admin).
2. **Frontend Component Tests (20 tests)**:
   - `Badge` component variant rendering and icons.
   - `SlotGridCell` state styling (`available`, `reserved`, `occupied`, `maintenance`, `selected`).
   - `Button` loading states, disabled interactions, and custom Crimson variants.
   - `DateTimePicker` interval stepping and 44px minimum touch targets.
3. **Frontend Production Build**:
   - `tsc -b && vite build` TypeScript strict mode compilation and asset bundling.

---

## Design System & Theme

Designed to match the **Western Mindanao State University (Fighting Crimsons)** visual identity:

- **Primary Crimson**: `#A6192E`
- **Maroon Accent**: `#7A1020`
- **Crimson Tint**: `#FDECEE`
- **Status Indicators** (always paired with icon + label for accessibility):
  - **Available**: Emerald `#10B981` / `#D1FAE5`
  - **Reserved**: Crimson `#A6192E` / `#FDECEE`
  - **Occupied**: Slate `#475569` / `#F1F5F9`
  - **Expired**: Muted `#64748B` / `#E2E8F0`
  - **Maintenance**: Amber `#F59E0B` / `#FEF3C7`
- **Accessibility**: Minimum 44px touch targets on all interactive controls, WCAG AA contrast compliance.
- **Living Component Preview**: Explore all UI tokens and reusable components at **`http://localhost:5173/design-system`**.

---

## Professor Critique Matrix

| Professor Critique | Implementation in WMSU ReserVa |
| :--- | :--- |
| **Spam Reserved (Dapat isa lang per user)** | Enforced in `backend/src/controllers/reservationController.ts`. Only 1 active reservation (`reserved` or `occupied`) permitted per user. Second attempts return `400 Bad Request`. |
| **Only registered vehicle can enter** | Enforced at reservation creation. The selected vehicle must have `verificationStatus === 'verified'`. Unverified or rejected vehicles are blocked. |
| **Modern Navigation UI** | Dual layout implemented: Collapsible, elevated sidebar navigation for Campus Administrators (`AdminLayout.tsx`); responsive desktop header + mobile bottom tab bar for Students/Staff (`UserLayout.tsx`). |
| **Leeway Time (Kailan ka pupunta)** | Automated 15-minute leeway rule implemented in `cronService.ts`. If the user does not arrive within 15 minutes of scheduled start time, the reservation automatically expires. |
| **Parking Duration vs Reservation Time** | Distinct data fields and user picker: Reservation Start Time defines expected arrival window, while Duration defines length of parking stay (from 15 minutes up to 8 hours). |
| **Reservation Time (15 mins minimum)** | Minimum booking duration is strictly 15 minutes, with 15-minute interval selection chips. |
| **Reports (Month, Weekly, Daily)** | Built into `AdminDashboardPage.tsx` and `adminController.ts (/api/admin/reports)`. Displays real-time bar charts and statistical aggregations for Daily, Weekly, and Monthly parking utilization. |
| **User Account Rejection Dispute** | Transparent rejection reason displayed on user's vehicle card (`MyVehiclesPage.tsx`). Users can inspect why a submission was rejected and re-submit corrected documents. |
| **Responsiveness** | Responsive design tested and verified across mobile (375px+), tablet (768px+), and desktop (1024px+). |

---

## Intentional Scope Exclusions

In accordance with project scope guidelines, the following features from general campus systems were deliberately excluded:
- **Online Payments / E-Wallets** (GCash, Maya, Cashier references, refunds)
- **Violation Penalty Points & Formal Appeals**
- **Waitlists & Permit Subscriptions**
- **Campus Events & Broadcast Announcements**
- **Standalone Gate Guard Tablet App**
- **Visitor / Guest Parking Accounts**
- **Hardware Integrations** (LPR cameras, physical gate barrier relays, ground sensors)
- **Offline PWA Mode & Filipino Translations** (Standard English UI with WMSU campus nomenclature)
- **Dark Mode** (Light theme adhering to WMSU Crimson & White branding)

---

## License

This project is developed for Western Mindanao State University. Licensed under the [MIT License](LICENSE).
