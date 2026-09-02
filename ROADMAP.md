# Roadmap

*Project 13 · Transportation & Logistics — Delivery Route Optimization Dashboard*

## Part A — Original MVP scope (complete)

| Requirement | Status |
|---|---|
| Order input (address/coords, time window, volume) | Done — `OrderForm` + API, plus CSV bulk import (`POST /orders/import`) |
| Bulk order import | Done — `POST /orders/import`, CSV validated row-by-row against `OrderCreate` |
| Fleet definition (capacity, depot, work hours) | Done, pre-rework — `Vehicle` model + `VehicleForm`. Superseded by Part B fleet/capacity rework below |
| Routing algorithm: nearest-neighbor + 2-opt, capacity-constrained | Done — `routing.py`, `assignment.py` |
| Map visualization with stop sequence | Done — `react-leaflet` map in `MapView.jsx`, OSM tiles, animated vehicles, route polylines |
| Metrics: total mileage, vehicle load, served orders | Done — `MetricsPanel` (has a known display glitch, see Part C) |
| Seed data (30–50 orders + vehicles) | Done — `seed.py` |
| Bonus: hard time-window constraints | Done — `enforce_time_windows`, wired into `POST /routes/plan` and `POST /routes/urgent-order` |
| Bonus: real distances via routing API | Done — `distance.py` queries OSRM `/table` and `/route`, falls back to Euclidean |
| Bonus: re-planning on urgent new order | Done — `POST /routes/urgent-order` |
| Pickup depots + precedence-constrained routing | Done — `routing.py` builds pickup+delivery node pairs, respects pickup-before-delivery |
| Route lifecycle (draft → active → completed) | Done — `POST /routes/{id}/activate`, per-stop completion tracking |
| Stop completion tracking | Done — `POST /routes/{id}/stops/{stop_id}/complete` |
| Insert stop into active route | Done — `POST /routes/{id}/insert-stop` |

Open maintenance item from this phase: `RouteStop.locked` exists on the model but isn't enforced — the urgent re-planning endpoint fully rebuilds a vehicle's stops regardless. Decide whether locked stops should be pinned before urgent re-optimization, if that behavior is ever needed.

---

## Part B — Current rework (in progress)

Driven by a full UX/workflow redesign: guided order-creation wizard, vehicle/fleet management, avoid-zones, live order dashboard. Phases are sequential unless noted parallel.

**Phase 1 — Data model rework** ✅ done, pending local apply
- Vehicle: typed, set payload-capacity ranges (small van, medium/large van, TIR, small car), override-able per vehicle. `vehicle_types.py` carries `capacity_min_kg` / `capacity_max_kg` / `default_capacity_kg` per type; old `"van"` type split into `small_van` / `large_van`, migrated via alembic data fix. `VehicleForm.jsx` updated to the new type list.
- Fleet: `Fleet` table added, `Vehicle.fleet_id` nullable FK. `assignment.py` rewritten to treat a fleet as one pooled-capacity unit for order eligibility, then bin-packs assigned orders across active fleet members by proximity — never assigns a single fleet member individually. New `fleets` router (CRUD + add/remove vehicle).
- AvoidZone: `AvoidZone` table added (rect/circle, coords, radius), new `avoid-zones` router (CRUD). Soft-penalty routing logic (surfacing danger-zone routes at the bottom of the list, flagged red) not yet implemented — deferred to Phase 5/7 where avoid-zones are actually drawn and routes are actually listed.
- Order volume switched from abstract units to kg, same scale as vehicle capacity. Frontend should render kg values ≥1000 as tons — not yet done, tracked for Phase 3/6 where vehicle/order values actually surface in new UI.
- Migration `d4e5f6a7b8c9` added (`fleets`, `avoid_zones`, `vehicles.fleet_id`, `van`→`large_van` data fix), plus `e5f6a7b8c9d0` (unique constraint on `vehicles.name`, renames existing duplicates rather than deleting). **Not yet run locally** — `alembic upgrade head` pending.

**Phase 2 — Bugfixes / quick wins**
- ✅ Settings: "Open API Docs" button → `http://localhost:8000/docs`.
- ✅ Settings: geocoding mode — Auto (online + offline fallback) / Online only / Offline only. Stored server-side via `AppSetting`, default `auto`.
- ✅ City/town reverse-resolve for order locations: `frontend/src/utils/geocode.js` — online-first (Nominatim, 1req/sec throttle, 2.5s timeout, in-memory cache), falls back to a bundled offline dataset of the 100 largest BG towns/cities (nearest-match, haversine) on timeout/no connection/offline mode. Wired into `OrderSummaryPanel`'s live preview; coordinates now shown as secondary info underneath the resolved name.
- ⏳ Fix map-pick-location flow (`pickMode`/`onMapPick`) — static code review found no structural bug (click handler correctly nested in `MapContainer`, state wiring correct). Waiting on a reproducible symptom (console error / nothing happens / banner missing) before patching.
- 🔍 "This plan — by vehicle" duplicate entries — diagnosed as a **data** issue, not a code bug: multiple vehicle rows with the same name (repeated seed runs, or seed + manual adds). `uq_vehicles_name` migration (`e5f6a7b8c9d0`) added to prevent recurrence; existing duplicates get renamed on upgrade, not deleted.
- ⏳ Fold arrival-time options into the main workflow, remove the separate 🕒 modal — deferred to Phase 4/5 (needs the guided wizard structure to exist first; building it into the current slide-out panel would be thrown away).

**Phase 3 — Vehicle Management UI** *(parallel with 4–8)*
- New button next to Settings.
- Tab: Vehicles — add/remove/rename, set capacity individually or in bulk.
- Tab: Fleets — group vehicles; fleets appear in search/filter/route-suggestion as a single unit.

**Phase 4 — Wizard container rework**
- Replace the always-open slide-out panel with a guided, step-based flow with back/forth navigation.
- After a location is picked on the map, the wizard panel recenters and floats over the map.

**Phase 5 — Order wizard, stage 1 (parameters)**
- Start/end points, stops, avoid-zone draw tool (button → drag rect/circle → save), volume, date/time pickers, in one guided stage.

**Phase 6 — Vehicle selection stage**
- System suggests 1..N best-fit vehicles first.
- Full checkbox list with filter/sort/search (name, type, fleet, volume threshold) and an auto-pick button (best count/capacity/time-of-arrival ratio, not "all compatible").
- No vehicles yet → show auto-generated suggested vehicles.

**Phase 7 — Route planning stage**
- Order metrics dashboard + suggested routes list (Waze-style), filter/sort/search, auto-pick button.
- Selecting a route visualizes it on the big map; UI compacts around it, routes list stays full-function on the side.
- Per-route key metrics inline; button for full advanced stats.
- Danger-zone routes (avoid-zone penalty) sort to the bottom, flagged in red, still selectable.
- "Finish order" button closes the flow.

**Phase 8 — Live orders dashboard** *(independent, needs Phase 1 for fleet-aware display)*
- New button next to Vehicle Management.
- List view: filter/sort/search, key stats per row, click to expand full detail.
- Loads a selected order's route onto the existing big map — no second map instance.
- Button for full detailed stats across all orders.

---

## Part C — Known issues going into the rework

- `MetricsPanel` "This plan — by vehicle" duplicate entries — root-caused to duplicate vehicle rows, not a rendering bug; see Phase 2. `uq_vehicles_name` constraint added.
- Map click-to-pick-location — no bug found by static review; needs a runtime repro before further action. See Phase 2.
- `Route.geometry` is a JSON column; confirm the frontend still degrades gracefully when a route has no OSRM geometry.
- Order volume and vehicle capacity are both kg now, but no UI anywhere formats large kg values as tons yet — plain numbers until Phase 3/6.
