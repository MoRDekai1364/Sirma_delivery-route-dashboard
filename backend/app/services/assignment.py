from services.distance import build_distance_matrix


class _FleetUnit:
    def __init__(self, fleet_id, members):
        self.id = f"fleet:{fleet_id}"
        self.fleet_id = fleet_id
        self.members = members
        self.active = any(m.active for m in members)
        self.capacity = sum(m.capacity for m in members if m.active)
        self.depot_x = members[0].depot_x
        self.depot_y = members[0].depot_y


def _build_units(vehicles):
    fleets = {}
    standalone = []
    for v in vehicles:
        if v.fleet_id is not None:
            fleets.setdefault(v.fleet_id, []).append(v)
        else:
            standalone.append(v)

    units = list(standalone)
    for fleet_id, members in fleets.items():
        units.append(_FleetUnit(fleet_id, members))
    return units


def _distribute_within_fleet(unit, orders_for_unit):
    members = sorted([m for m in unit.members if m.active], key=lambda m: -m.capacity)
    remaining = {m.id: m.capacity for m in members}
    per_vehicle = {m.id: [] for m in members}
    leftover = []

    for order in orders_for_unit:
        candidates = [m for m in members if remaining[m.id] >= order.volume]
        if not candidates:
            leftover.append(order)
            continue
        candidates.sort(key=lambda m: ((order.x - m.depot_x) ** 2 + (order.y - m.depot_y) ** 2))
        chosen = candidates[0]
        per_vehicle[chosen.id].append(order)
        remaining[chosen.id] -= order.volume

    return per_vehicle, leftover


def assign_orders_to_vehicles(orders, vehicles):
    assignments = {vehicle.id: [] for vehicle in vehicles}
    unserved = []

    if not orders or not vehicles:
        return assignments, list(orders)

    units = _build_units(vehicles)
    remaining_capacity = {unit.id: unit.capacity for unit in units}

    n_units = len(units)
    points = [(u.depot_x, u.depot_y) for u in units] + [(o.x, o.y) for o in orders]
    matrix = build_distance_matrix(points)

    def unit_order_distance(u_idx, o_idx):
        return matrix[u_idx][n_units + o_idx]

    sorted_order_indices = sorted(
        range(len(orders)),
        key=lambda oi: min(unit_order_distance(ui, oi) for ui in range(n_units))
    )

    unit_orders = {unit.id: [] for unit in units}

    for oi in sorted_order_indices:
        order = orders[oi]
        best_unit = None
        best_distance = None

        for ui, unit in enumerate(units):
            if not unit.active:
                continue
            if remaining_capacity[unit.id] < order.volume:
                continue

            dist = unit_order_distance(ui, oi)
            if best_distance is None or dist < best_distance:
                best_distance = dist
                best_unit = unit

        if best_unit is not None:
            unit_orders[best_unit.id].append(order)
            remaining_capacity[best_unit.id] -= order.volume
        else:
            unserved.append(order)

    for unit in units:
        if isinstance(unit, _FleetUnit):
            per_vehicle, leftover = _distribute_within_fleet(unit, unit_orders[unit.id])
            for vehicle_id, vehicle_orders in per_vehicle.items():
                assignments[vehicle_id] = vehicle_orders
            unserved.extend(leftover)
        else:
            assignments[unit.id] = unit_orders[unit.id]

    return assignments, unserved
