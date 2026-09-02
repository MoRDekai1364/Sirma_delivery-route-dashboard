# Delivery Route Optimization Dashboard

Team project — Transportation & Logistics. A dashboard that assigns delivery orders to vehicles and plans efficient routes, visualized on a map.

## Tech Stack

**Backend:** Python, FastAPI, SQLAlchemy, PostgreSQL, Alembic
**Frontend:** React 18, Vite, Tailwind, react-leaflet (Leaflet)

## Architecture

- REST API backend, React SPA frontend
- Orders, depots, and vehicles use a fictional 2D coordinate system (`x, y`), mapped to a Bulgaria-bounded lat/lng box for display (`frontend/src/utils/coords.js`)
- Routing: greedy capacity-based assignment → nearest-neighbor route construction → per-vehicle 2-opt optimization, with pickup-before-delivery precedence when an order has a `pickup_depot_id`
- Real-world distances via OSRM `/table` and `/route`, falling back to Euclidean on failure/timeout (`services/distance.py`)
- Orders that can't be assigned are flagged `unserved` and retried on the next planning run
- Route lifecycle: `draft` → `active` → `completed`, with per-stop completion tracking and mid-route insert/urgent-reoptimize support
- Vehicles carry typed, set kg payload-capacity ranges (`services/vehicle_types.py`); order volume is also kg. Vehicles can belong to a `Fleet` — a fleet is assigned/routed as one atomic unit, never a single member alone (`services/assignment.py`)
- `AvoidZone` records (rect/circle) exist in the data model; routing-side penalty logic is not wired in yet — see `ROADMAP.md`
- City/town display name for order locations resolves online-first (Nominatim) with an offline fallback over the 100 largest Bulgarian settlements (`frontend/src/utils/geocode.js`), mode controlled from Settings

## Project Structure

```
delivery-route-dashboard/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── database.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   ├── routers/        # orders, vehicles, routes, depots, settings, fleets, avoid_zones
│   │   ├── services/       # distance, assignment, routing, time_windows, vehicle_types
│   │   └── seed.py
│   ├── alembic/
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── components/     # MapView, OrderForm, VehicleForm, MetricsPanel,
│   │   │                    SettingsModal, OrderSummaryPanel, RouteVariantsModal
│   │   ├── utils/          # coords, geocode
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
├── setup.ps1
├── start.ps1
├── stop.ps1
└── README.md
```

## Setup (Windows)

One-time environment setup — checks/installs Python, Node.js, PostgreSQL, creates the database and user, installs dependencies:

```powershell
.\setup.ps1
```

Edit `backend/.env` if using different DB credentials than the defaults.

## Running the Project

Start PostgreSQL, backend, and frontend together:

```powershell
.\start.ps1
```

Backend: `http://localhost:8000` (interactive docs at `/docs` — also reachable from the in-app Settings panel)
Frontend: `http://localhost:5173`

Stop everything:

```powershell
.\stop.ps1
```

## Manual Setup (if not using scripts)

**Backend:**
```powershell
cd backend
pip install -r requirements.txt --break-system-packages
alembic upgrade head
python app/seed.py
cd app
uvicorn main:app --reload
```

**Frontend:**
```powershell
cd frontend
npm install
npm run dev
```

## API Endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/orders/` | Create order |
| POST | `/orders/import` | Bulk-create orders from CSV |
| GET | `/orders/` | List orders |
| GET | `/orders/{id}` | Get order |
| PUT | `/orders/{id}` | Update order |
| DELETE | `/orders/{id}` | Delete order |
| POST | `/vehicles/` | Create vehicle |
| GET | `/vehicles/` | List vehicles |
| GET | `/vehicles/{id}` | Get vehicle |
| PUT | `/vehicles/{id}` | Update vehicle |
| DELETE | `/vehicles/{id}` | Delete vehicle |
| POST | `/depots/` | Create depot |
| GET | `/depots/` | List depots |
| DELETE | `/depots/{id}` | Delete depot |
| GET | `/settings/` | Get app settings |
| PUT | `/settings/` | Update app settings |
| POST | `/fleets/` | Create fleet |
| GET | `/fleets/` | List fleets |
| GET | `/fleets/{id}` | Get fleet |
| PUT | `/fleets/{id}` | Update fleet |
| DELETE | `/fleets/{id}` | Delete fleet (members become unfleeted, not deleted) |
| POST | `/fleets/{id}/vehicles/{vehicle_id}` | Add a vehicle to a fleet |
| DELETE | `/fleets/{id}/vehicles/{vehicle_id}` | Remove a vehicle from a fleet |
| POST | `/avoid-zones/` | Create avoid zone (rect or circle) |
| GET | `/avoid-zones/` | List avoid zones |
| PUT | `/avoid-zones/{id}` | Update avoid zone |
| DELETE | `/avoid-zones/{id}` | Delete avoid zone |
| GET | `/routes/` | List all routes |
| POST | `/routes/plan` | Run route planning over pending/unserved orders |
| POST | `/routes/urgent-order` | Insert an urgent order, re-optimize only the affected vehicle |
| POST | `/routes/{id}/activate` | Activate a draft route |
| POST | `/routes/{id}/stops/{stop_id}/complete` | Mark a stop completed |
| POST | `/routes/{id}/insert-stop` | Insert a stop into an active route's uncompleted tail |

This list reflects the API as it exists today. Avoid zones exist as data but aren't yet factored into route penalty scoring, and there's no order-dashboard endpoint yet — see `ROADMAP.md`.

## Status

Original MVP scope (order/vehicle CRUD, routing engine, map, metrics, time windows, real distances, pickup depots, route lifecycle) is complete and working — see `ROADMAP.md` for the full breakdown.

A larger UX and data-model rework is in progress. Phase 1 (fleets, typed vehicle capacities, avoid-zone data model) and Phase 2 (settings additions, city/town resolution, duplicate-vehicle root cause) are done pending local apply + `alembic upgrade head`. Map-pick bugfix is blocked on a repro. Remaining phases (vehicle/fleet management UI, guided wizard, route planning UI, live dashboard) are tracked phase-by-phase in `ROADMAP.md`.

## Notes

- Vehicle capacity, depot location, and order volume/position are seeded randomly for MVP (`backend/app/seed.py`). Vehicle names are now unique (`uq_vehicles_name`) — reseeding into an already-populated DB renames collisions rather than erroring.
- PostgreSQL currently configured with `trust` authentication for local dev convenience — not suitable for shared/exposed environments
- Time-window enforcement (`services/time_windows.py`) uses a placeholder `VEHICLE_SPEED` constant, further modified per vehicle type by `speed_multiplier` in `services/vehicle_types.py`
- If order/vehicle counts grow unexpectedly across dev sessions (repeated `python app/seed.py` runs add on top of existing data, they don't replace it), reset with:
  ```sql
  TRUNCATE route_stops, routes, orders, vehicles RESTART IDENTITY CASCADE;
  ```
