# Google Maps API Migration & Simplified Slots Overlay Report

## Summary

Migrated ReserVa's map components (`ZoneMap` and `CarParkMap`) from Leaflet/OpenStreetMap to the **Google Maps JavaScript API**, simplified the available-slots UI overlay on the interactive car park map, and added a toggle to hide or show the overlay.

---

## Changes Made

### 1. Google Maps JavaScript API Integration
- **Lazy Script Loader (`frontend/src/utils/googleMapsLoader.ts`)**:
  - Added `loadGoogleMaps()` to lazily inject the Google Maps JavaScript API script (`v=weekly`) once per session using `VITE_GOOGLE_MAPS_API_KEY`.
  - Handles already-loaded `window.google.maps`, concurrent callers, and script load error recovery.
- **Environment & TypeScript Configuration**:
  - Configured `VITE_GOOGLE_MAPS_API_KEY` in `frontend/.env` (gitignored) and documented it in `frontend/.env.example`.
  - Added `VITE_GOOGLE_MAPS_API_KEY` to `ImportMetaEnv` in `frontend/src/vite-env.d.ts`.
  - Installed `@types/google.maps` in `frontend/package.json` and added `"google.maps"` to `compilerOptions.types` in `frontend/tsconfig.json`.
  - Removed the unused `leaflet/dist/leaflet.css` import from `frontend/src/index.css`.

### 2. Map Components Migrated
- **`frontend/src/components/common/ZoneMap.tsx`**:
  - Replaced `L.map`, `L.tileLayer`, and `L.marker` with `google.maps.Map`, `google.maps.Marker`, and `google.maps.InfoWindow`.
  - Displays a crimson circular `P` pin at the zone's coordinates and opens an info window with the zone name and free-slot count on click, with graceful error fallback.
- **`frontend/src/components/common/CarParkMap.tsx`**:
  - Replaced Leaflet map, tile layers, polygons, and divIcon markers with `google.maps.Map`, `google.maps.Polygon`, and `google.maps.Marker`.
  - Supports **Hybrid**, **Satellite**, and **Street (`roadmap`)** Google Maps base layers, plus **2D** and **3D** perspective controls.

### 3. Simplified Slots Availability Overlay & Hide/Show Toggle
- **Simplified Availability Overlay (`data-testid="slots-availability-overlay"`)**:
  - Replaced the 6-card KPI bar above the map, the bulky bottom-left facility card, the duplicate bottom legend bar, and the 5 hardcoded landmark pins/emoji badges with a single compact floating pill at the bottom-left of the map showing:
    - Live **Available / Total** count (`X / Y available`)
    - Compact inline counts for **Reserved**, **Occupied**, and **Maintenance** (when > 0)
  - Simplified on-map slot labels to crisp single-line slot numbers without cluttered emoji labels, paired with a compact hover badge (`data-testid="hovered-slot-overlay"`) showing slot number, status badge, and vehicle type.
- **Hide / Show Overlay Option**:
  - Added a **"Hide Overlay" / "Show Overlay"** toggle button (`aria-pressed={showOverlay}`) in the map toolbar.
  - When hidden, all on-map slot polygons, slot labels, the perimeter polygon, and floating availability/hover overlays are cleared (`setMap(null)`), leaving an unobstructed Google Map view.

### 4. Tests
- **`frontend/src/__tests__/CarParkMap.test.tsx`**:
  - Added unit test verifying that the simplified slots availability overlay renders expected counts and that clicking **Hide Overlay** / **Show Overlay** toggles both the floating UI overlay and Google Maps overlay visibility (`setMap(null)`).

---

## Verification

Executed in `frontend/`:
- `npm run typecheck` (`tsc -b`): **Passed** (0 errors)
- `npm test` (`vitest run`): **Passed** (5 test files, 27 tests passing)
- `npm run build` (`tsc -b && vite build`): **Passed**
