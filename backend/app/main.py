import threading
import webbrowser
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import Base, engine, SessionLocal
from routers import orders, vehicles, routes, depots, settings, fleets, avoid_zones
import models
import seed as seed_module

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Delivery Route Optimization Dashboard")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(orders.router)
app.include_router(vehicles.router)
app.include_router(routes.router)
app.include_router(depots.router)
app.include_router(settings.router)
app.include_router(fleets.router)
app.include_router(avoid_zones.router)

    
@app.get("/")
def root():
    return {"status": "ok"}


#@app.on_event("startup")
#def open_browser():
#    threading.Timer(1.5, lambda: webbrowser.open("http://localhost:8000/docs")).start()
@app.on_event("startup")
def maybe_seed():
    db = SessionLocal()
    try:
        setting = db.query(models.AppSetting).filter(models.AppSetting.key == "seed_on_startup").first()
        if setting and setting.value == "true":
            if db.query(models.Depot).count() == 0:
                seed_module.seed_depots(db)
            if db.query(models.Order).count() == 0:
                seed_module.seed_orders(db, seed_module.ORDER_COUNT)
            if db.query(models.Vehicle).count() == 0:
                seed_module.seed_vehicles(db, seed_module.VEHICLE_COUNT)
    finally:
        db.close()