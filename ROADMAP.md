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

**Phase 1 — Data model rework**
- Vehicle: typed, set payload-capacity ranges (small van, medium/large van, TIR, small car), override-able per vehicle.
- Fleet: new table; vehicles optionally belong to a fleet. Assignment/routing treats a fleet as atomic — never assigns a single fleet member individually.
- AvoidZone: new table (rect/circle, coords, radius). Routing applies a soft penalty for zone crossings — never a hard exclusion.
- Order dashboard support fields as needed.

**Phase 2 — Bugfixes / quick wins**
- Settings: "Open API Docs" button → `http://localhost:8000/docs`.
- Settings: geocoding mode — Auto (online + offline fallback) / Online only / Offline only.
- City/town reverse-resolve for order locations: online-first (Nominatim, rate-limited, cached), falls back to an offline bundled BG settlement dataset on timeout/no connection. Coordinates shown as secondary info.
- Fix map-pick-location flow (`pickMode`/`onMapPick`) — currently unreliable.
- Fix "This plan — by vehicle" duplicate/stale entry display glitch.
- Fold arrival-time options into the main workflow; remove the separate 🕒 modal.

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

- `MetricsPanel` "This plan — by vehicle" section shows duplicate/repeated vehicle entries — fix scoped into Phase 2.
- Map click-to-pick-location may not be reliably wiring through to the form — fix scoped into Phase 2.
- `Route.geometry` is a JSON column; confirm the frontend still degrades gracefully when a route has no OSRM geometry.
