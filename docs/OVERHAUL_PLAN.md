# WMSU ReserVa Overhaul Plan

## 1. Safety & Context Assessment
- **Current Branch**: `feat/reserva-overhaul`
- **Safety Backup**: Branch `backup/pre-reserva-overhaul` is preserved and untouched.
- **Database**: PostgreSQL (`reserva_db` on `localhost:5432`) running locally under Prisma ORM. No production database touched.
- **Mandatory Directives**:
  1. Completely remove Tailwind CSS (dependencies, Vite plugin, CSS `@import "tailwindcss"`).
  2. Implement styling using plain CSS with CSS custom properties (`tokens.css`) and modular/BEM-style stylesheets.
  3. Integrate Leaflet with OpenStreetMap tiles (free, no API key) for interactive campus map visualization.
  4. Expand Prisma database schema to include:
     - `Zone`: `latitude`, `longitude`, `gridRows`, `gridCols`.
     - `Slot`: `layoutRow`, `layoutCol`.
     - `Reservation`: `referenceCode`.
  5. Build real-time CSS Grid Slot Layout Map (interactive 2D grid of slots by `layoutRow`/`layoutCol`).
  6. Autonomous execution across Steps 0 through 5.

## 2. Component & Architecture Inventory
| Item | Current State | Target State | Action |
| :--- | :--- | :--- | :--- |
| **Styling** | Tailwind CSS v4 | Plain CSS tokens (`tokens.css`) + CSS Modules/BEM classes | Replaced |
| **Tailwind Packages** | `@tailwindcss/vite`, `tailwindcss` | Removed from `frontend/package.json` | Removed |
| **Maps** | Static card | Interactive Leaflet + OpenStreetMap cards | Added (`leaflet`, `@types/leaflet`) |
| **Charts** | Inline CSS bar visualizations | Accessible hand-built SVG & canvas charts (occupancy donut, daily/weekly/monthly usage) | Replaced |
| **Zone Model** | Basic details | Includes `latitude`, `longitude`, `gridRows`, `gridCols` | Updated in Prisma |
| **Slot Model** | Basic details | Includes `layoutRow`, `layoutCol` for 2D spatial rendering | Updated in Prisma |
| **Reservation Model**| Basic details | Includes unique `referenceCode` (e.g. `WMSU-RES-XXXXX`) | Updated in Prisma |
| **Seed Data** | Sample slots | Exact Campus A (~180 slots) and Campus B (~100 slots) with realistic grid coordinates | Updated in `seed.ts` |
| **Testing** | 31 backend, 20 frontend | Comprehensive unit & integration tests updated for plain CSS classes | Updated |

## 3. Migration & Step Sequence
1. **Step 0**: Remove Tailwind packages & Vite plugin, generate `docs/OVERHAUL_PLAN.md`, install `leaflet` & `@types/leaflet`.
2. **Step 1**: Author `frontend/src/styles/tokens.css` (WMSU Crimson `#A6192E`, Maroon `#7A1020`, Tint `#FDECEE`, typography, radii, shadows, 8px grid) and plain CSS component styling.
3. **Step 2**: Enhance Prisma schema and run migrations; update controllers (`referenceCode`, coordinates, layout rows/cols), update seed script, verify backend API tests.
4. **Step 3**: Rebuild all User and Admin views using plain CSS and CSS Grid slot layout map; integrate Leaflet maps and SVG charts.
5. **Step 4**: Run full verification suite (backend integration tests, frontend Vitest tests, typecheck, build).
6. **Step 5**: Complete documentation in `README.md` and finalize `docs/OVERHAUL_PLAN.md`.
