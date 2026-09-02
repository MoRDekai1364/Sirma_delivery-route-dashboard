from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime

from database import get_db
import models
import schemas
from services.assignment import assign_orders_to_vehicles
from services.distance import euclidean_distance
from services.routing import build_vehicle_route, route_distance, get_route_geometry
from services.time_windows import enforce_time_windows, compute_stop_arrivals
from services.vehicle_types import VEHICLE_CHARACTERISTICS


def _build_order_variants(db, active_vehicles, vehicle_orders_by_id, committed_by_order, unserved_orders):
    order_variants = []
    unserved_ids = {o.id for o in unserved_orders}
    target_order_ids = set(committed_by_order.keys()) | unserved_ids

    for order_id in target_order_ids:
        order = db.query(models.Order).filter(models.Order.id == order_id).first()
        if not order or not order.time_window_end:
            continue

        committed = committed_by_order.get(order_id)
        candidates = []
        for vehicle in active_vehicles:
            existing_orders = [o for o in vehicle_orders_by_id.get(vehicle.id, []) if o.id != order_id]
            projected_load = sum(o.volume for o in existing_orders) + order.volume
            if projected_load > vehicle.capacity:
                continue

            depot = (vehicle.depot_x, vehicle.depot_y)
            characteristics = VEHICLE_CHARACTERISTICS.get(vehicle.vehicle_type, VEHICLE_CHARACTERISTICS["van"])
            trial_orders = existing_orders + [order]

            ordered_stops, total_distance = build_vehicle_route(depot, trial_orders, vehicle.vehicle_type)
            arrivals = compute_stop_arrivals(depot, ordered_stops, vehicle.work_start, characteristics["speed_multiplier"])
            predicted_arrival = arrivals.get(order.id)
            if predicted_arrival is None:
                continue

            target_dt = datetime.combine(predicted_arrival.date(), order.time_window_end)
            diff_minutes = abs((predicted_arrival - target_dt).total_seconds()) / 60.0

            candidates.append(schemas.RouteVariantOut(
                vehicle_id=vehicle.id,
                vehicle_name=vehicle.name,
                predicted_arrival=predicted_arrival.time(),
                target_diff_minutes=round(diff_minutes, 1),
                total_distance=round(total_distance, 2),
                distance_delta=round(total_distance - committed["total_distance"], 2) if committed else None,
            ))

        candidates.sort(key=lambda c: c.target_diff_minutes)
        order_variants.append(schemas.OrderRouteVariants(
            order_id=order_id,
            unserved=order_id in unserved_ids,
            variants=candidates[:3],
        ))

    return order_variants

router = APIRouter(prefix="/routes", tags=["routes"])


@router.get("/", response_model=List[schemas.RouteOut])
def list_routes(db: Session = Depends(get_db)):
    return db.query(models.Route).order_by(models.Route.created_at.desc()).all()


@router.post("/plan", response_model=schemas.PlanResult)
def plan_routes(db: Session = Depends(get_db)):
    pending_orders = db.query(models.Order).filter(
        models.Order.status.in_(["pending", "unserved"])
    ).all()
    active_vehicles = db.query(models.Vehicle).filter(models.Vehicle.active == True).all()

    assignments, unserved = assign_orders_to_vehicles(pending_orders, active_vehicles)

    result_routes = []
    committed_by_order = {}
    vehicle_orders_by_id = {}

    for vehicle in active_vehicles:
        vehicle_orders = assignments.get(vehicle.id, [])
        vehicle_orders_by_id[vehicle.id] = vehicle_orders
        depot = (vehicle.depot_x, vehicle.depot_y)
        characteristics = VEHICLE_CHARACTERISTICS.get(vehicle.vehicle_type, VEHICLE_CHARACTERISTICS["van"])

        ordered_stops, total_distance = build_vehicle_route(depot, vehicle_orders, vehicle.vehicle_type)

        feasible_stops, infeasible_orders = enforce_time_windows(
            depot, ordered_stops, vehicle.work_start, characteristics["speed_multiplier"]
        )
        unserved.extend(infeasible_orders)
        ordered_stops = feasible_stops
        total_distance = route_distance(depot, ordered_stops)

        db_route = models.Route(
            vehicle_id=vehicle.id,
            total_distance=total_distance,
            status="draft",
        )
        db.add(db_route)
        db.flush()

        for sequence, stop in enumerate(ordered_stops):
            db_stop = models.RouteStop(
                route_id=db_route.id,
                order_id=stop["order"].id,
                stop_type=stop["stop_type"],
                sequence=sequence,
                locked=False,
            )
            db.add(db_stop)
            stop["order"].status = "assigned"
            committed_by_order[stop["order"].id] = {
                "vehicle": vehicle,
                "total_distance": total_distance,
            }

        db_route.geometry = get_route_geometry(depot, ordered_stops)
        result_routes.append(db_route)

    for order in unserved:
        order.status = "unserved"

    db.commit()
    for route in result_routes:
        db.refresh(route)

    order_variants = _build_order_variants(db, active_vehicles, vehicle_orders_by_id, committed_by_order, unserved)

    return schemas.PlanResult(routes=result_routes, order_variants=order_variants)


@router.post("/urgent-order", response_model=schemas.RouteOut)
def insert_urgent_order(order: schemas.OrderCreate, db: Session = Depends(get_db)):
    db_order = models.Order(**order.dict())
    db.add(db_order)
    db.flush()

    active_vehicles = db.query(models.Vehicle).filter(models.Vehicle.active == True).all()

    best_vehicle = None
    best_route = None
    best_distance = None

    for vehicle in active_vehicles:
        route = (
            db.query(models.Route)
            .filter(models.Route.vehicle_id == vehicle.id, models.Route.status == "draft")
            .order_by(models.Route.created_at.desc())
            .first()
        )
        existing_orders = [stop.order for stop in route.stops] if route else []
        current_load = sum(o.volume for o in existing_orders)

        if current_load + db_order.volume > vehicle.capacity:
            continue

        dist = euclidean_distance(vehicle.depot_x, vehicle.depot_y, db_order.x, db_order.y)
        if best_distance is None or dist < best_distance:
            best_distance = dist
            best_vehicle = vehicle
            best_route = route

    if best_vehicle is None:
        db_order.status = "unserved"
        db.commit()
        raise HTTPException(status_code=422, detail="No vehicle with capacity available for urgent order")

    existing_orders = [stop.order for stop in best_route.stops] if best_route else []
    vehicle_orders = existing_orders + [db_order]
    depot = (best_vehicle.depot_x, best_vehicle.depot_y)
    characteristics = VEHICLE_CHARACTERISTICS.get(best_vehicle.vehicle_type, VEHICLE_CHARACTERISTICS["van"])

    ordered_stops, _ = build_vehicle_route(depot, vehicle_orders, best_vehicle.vehicle_type)

    feasible_stops, infeasible_orders = enforce_time_windows(
        depot, ordered_stops, best_vehicle.work_start, characteristics["speed_multiplier"]
    )
    for infeasible_order in infeasible_orders:
        infeasible_order.status = "unserved"

    ordered_stops = feasible_stops
    total_distance = route_distance(depot, ordered_stops)

    if best_route is None:
        best_route = models.Route(vehicle_id=best_vehicle.id, status="draft")
        db.add(best_route)
        db.flush()
    else:
        db.query(models.RouteStop).filter(models.RouteStop.route_id == best_route.id).delete()

    best_route.total_distance = total_distance
    best_route.geometry = get_route_geometry(depot, ordered_stops)

    for sequence, stop in enumerate(ordered_stops):
        db_stop = models.RouteStop(
            route_id=best_route.id,
            order_id=stop["order"].id,
            stop_type=stop["stop_type"],
            sequence=sequence,
            locked=False,
        )
        db.add(db_stop)
        stop["order"].status = "assigned"

    db.commit()
    db.refresh(best_route)
    return best_route


@router.post("/{route_id}/activate", response_model=schemas.RouteOut)
def activate_route(route_id: int, db: Session = Depends(get_db)):
    route = db.query(models.Route).filter(models.Route.id == route_id).first()
    if not route:
        raise HTTPException(status_code=404, detail="Route not found")
    if route.status != "draft":
        raise HTTPException(status_code=400, detail="Only draft routes can be activated")

    route.status = "active"
    db.commit()
    db.refresh(route)
    return route


@router.post("/{route_id}/stops/{stop_id}/complete", response_model=schemas.RouteOut)
def complete_stop(route_id: int, stop_id: int, db: Session = Depends(get_db)):
    route = db.query(models.Route).filter(models.Route.id == route_id).first()
    if not route:
        raise HTTPException(status_code=404, detail="Route not found")
    if route.status != "active":
        raise HTTPException(status_code=400, detail="Route is not active")

    stop = db.query(models.RouteStop).filter(
        models.RouteStop.id == stop_id, models.RouteStop.route_id == route_id
    ).first()
    if not stop:
        raise HTTPException(status_code=404, detail="Stop not found")

    stop.completed = True
    db.commit()

    remaining = db.query(models.RouteStop).filter(
        models.RouteStop.route_id == route_id, models.RouteStop.completed == False
    ).count()
    if remaining == 0:
        route.status = "completed"
        db.commit()

    db.refresh(route)
    return route


@router.post("/{route_id}/insert-stop", response_model=schemas.RouteOut)
def insert_stop(route_id: int, order: schemas.OrderCreate, db: Session = Depends(get_db)):
    route = db.query(models.Route).filter(models.Route.id == route_id).first()
    if not route:
        raise HTTPException(status_code=404, detail="Route not found")
    if route.status != "active":
        raise HTTPException(status_code=400, detail="Route is not active")

    vehicle = db.query(models.Vehicle).filter(models.Vehicle.id == route.vehicle_id).first()
    characteristics = VEHICLE_CHARACTERISTICS.get(vehicle.vehicle_type, VEHICLE_CHARACTERISTICS["van"])

    db_order = models.Order(**order.dict())
    db.add(db_order)
    db.flush()

    completed_stops = [s for s in route.stops if s.completed]
    remaining_orders = [s.order for s in route.stops if not s.completed]

    remaining_load = sum(o.volume for o in remaining_orders)
    if remaining_load + db_order.volume > vehicle.capacity:
        db.delete(db_order)
        db.commit()
        raise HTTPException(status_code=422, detail="Not enough remaining capacity on this route")

    depot = (vehicle.depot_x, vehicle.depot_y)
    vehicle_orders = remaining_orders + [db_order]

    ordered_stops, _ = build_vehicle_route(depot, vehicle_orders, vehicle.vehicle_type)
    feasible_stops, infeasible_orders = enforce_time_windows(
        depot, ordered_stops, vehicle.work_start, characteristics["speed_multiplier"]
    )
    for infeasible_order in infeasible_orders:
        infeasible_order.status = "unserved"

    ordered_stops = feasible_stops
    total_distance = route_distance(depot, ordered_stops)

    db.query(models.RouteStop).filter(
        models.RouteStop.route_id == route_id, models.RouteStop.completed == False
    ).delete()

    completed_count = len(completed_stops)
    for offset, stop in enumerate(ordered_stops):
        db_stop = models.RouteStop(
            route_id=route.id,
            order_id=stop["order"].id,
            stop_type=stop["stop_type"],
            sequence=completed_count + offset,
            locked=False,
        )
        db.add(db_stop)
        stop["order"].status = "assigned"

    route.total_distance = total_distance
    route.geometry = get_route_geometry(depot, ordered_stops)

    db.commit()
    db.refresh(route)
    return route