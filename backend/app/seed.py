import os
import random
import logging
import tempfile
import shutil
from datetime import datetime

from database import SessionLocal, Base, engine
import models
from services.vehicle_types import VEHICLE_CHARACTERISTICS

ORDER_COUNT = 40
VEHICLE_COUNT = 4
MAP_SIZE = 100
GRID_STEP = 20

log_temp_path = os.path.join(tempfile.gettempdir(), f"seed_{datetime.now().strftime('%Y%m%d_%H%M%S')}.log")
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.FileHandler(log_temp_path), logging.StreamHandler()],
)
logger = logging.getLogger(__name__)


def print_progress(current, total, prefix="Progress"):
    filled = int(20 * current / total)
    bar = "#" * filled + "." * (20 - filled)
    percent = int(100 * current / total)
    print(f"\r{prefix}: [{bar}] {percent}%", end="", flush=True)
    if current == total:
        print()


def copy_log_to_project(source_dir):
    try:
        logs_dir = os.path.join(source_dir, "logs")
        os.makedirs(logs_dir, exist_ok=True)
        dest_path = os.path.join(logs_dir, os.path.basename(log_temp_path))
        shutil.copy2(log_temp_path, dest_path)
        logger.info(f"Log copied to {dest_path}")
        return dest_path
    except Exception as e:
        logger.error(f"Failed to copy log to project logs folder: {e}")
        return None


BULGARIA_BOUNDS = {"lonMin": 22.3, "lonMax": 28.6, "latMin": 41.2, "latMax": 44.2}

READY_DEPOTS = [
    {"name": "Sofia Central", "lat": 42.6977, "lon": 23.3219},
    {"name": "Plovdiv Hub", "lat": 42.1354, "lon": 24.7453},
    {"name": "Varna Port", "lat": 43.2141, "lon": 27.9147},
    {"name": "Burgas East", "lat": 42.5048, "lon": 27.4626},
    {"name": "Ruse North", "lat": 43.8564, "lon": 25.9704},
    {"name": "Stara Zagora Depot", "lat": 42.4258, "lon": 25.6345},
]


def latlon_to_xy(lat, lon):
    x = (lon - BULGARIA_BOUNDS["lonMin"]) / (BULGARIA_BOUNDS["lonMax"] - BULGARIA_BOUNDS["lonMin"]) * 100
    y = (lat - BULGARIA_BOUNDS["latMin"]) / (BULGARIA_BOUNDS["latMax"] - BULGARIA_BOUNDS["latMin"]) * 100
    return round(x, 2), round(y, 2)


def seed_depots(db):
    logger.info(f"Seeding {len(READY_DEPOTS)} depots")
    depots = []
    try:
        for i, d in enumerate(READY_DEPOTS):
            x, y = latlon_to_xy(d["lat"], d["lon"])
            depot = models.Depot(name=d["name"], x=x, y=y)
            db.add(depot)
            depots.append(depot)
            print_progress(i + 1, len(READY_DEPOTS), prefix="Depots")
        db.commit()
        logger.info(f"Successfully seeded {len(READY_DEPOTS)} depots")
    except Exception as e:
        db.rollback()
        logger.error(f"Depot seeding failed: {e}")
        raise
    return depots


def seed_orders(db, count):
    logger.info(f"Seeding {count} orders")
    orders = []
    try:
        for i in range(count):
            order = models.Order(
                x=random.randint(0, MAP_SIZE // GRID_STEP) * GRID_STEP,
                y=random.randint(0, MAP_SIZE // GRID_STEP) * GRID_STEP,
                volume=round(random.uniform(20, 900), 2),
                status="pending",
            )
            db.add(order)
            orders.append(order)
            print_progress(i + 1, count, prefix="Orders")
        db.commit()
        logger.info(f"Successfully seeded {count} orders")
    except Exception as e:
        db.rollback()
        logger.error(f"Order seeding failed: {e}")
        raise
    return orders


def seed_vehicles(db, count):
    logger.info(f"Seeding {count} vehicles")
    vehicles = []
    depots = db.query(models.Depot).all()
    types = ["small_car", "small_van", "large_van", "tir"]
    try:
        for i in range(count):
            depot = random.choice(depots) if depots else None
            v_type = types[i % len(types)]
            vehicle = models.Vehicle(
                name=f"Vehicle-{i + 1}",
                vehicle_type=v_type,
                capacity=round(random.uniform(
                    VEHICLE_CHARACTERISTICS[v_type]["capacity_min_kg"],
                    VEHICLE_CHARACTERISTICS[v_type]["capacity_max_kg"],
                ), 2),
                depot_x=depot.x if depot else random.randint(0, MAP_SIZE // GRID_STEP) * GRID_STEP,
                depot_y=depot.y if depot else random.randint(0, MAP_SIZE // GRID_STEP) * GRID_STEP,
                active=True,
            )
            db.add(vehicle)
            vehicles.append(vehicle)
            print_progress(i + 1, count, prefix="Vehicles")
        db.commit()
        logger.info(f"Successfully seeded {count} vehicles")
    except Exception as e:
        db.rollback()
        logger.error(f"Vehicle seeding failed: {e}")
        raise
    return vehicles


def main():
    logger.info("Seed script started")
    logger.info(f"Temp log path: {log_temp_path}")

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        if db.query(models.Depot).count() == 0:
            seed_depots(db)
        else:
            logger.info("Depots already exist, skipping depot seeding")
        if db.query(models.Order).count() == 0:
            seed_orders(db, ORDER_COUNT)
        else:
            logger.info("Orders already exist, skipping order seeding")
        if db.query(models.Vehicle).count() == 0:
            seed_vehicles(db, VEHICLE_COUNT)
        else:
            logger.info("Vehicles already exist, skipping vehicle seeding")
        logger.info("Seeding completed successfully")
    except Exception as e:
        logger.error(f"Seeding failed: {e}")
    finally:
        db.close()

    project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    final_log_path = copy_log_to_project(project_root)
    if final_log_path:
        print(f"\nLog file: {final_log_path}")
    else:
        print(f"\nLog file (temp only): {log_temp_path}")


if __name__ == "__main__":
    main()
