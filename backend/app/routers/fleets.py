from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from database import get_db
import models
import schemas

router = APIRouter(prefix="/fleets", tags=["fleets"])


@router.post("/", response_model=schemas.FleetOut)
def create_fleet(fleet: schemas.FleetCreate, db: Session = Depends(get_db)):
    db_fleet = models.Fleet(**fleet.dict())
    db.add(db_fleet)
    db.commit()
    db.refresh(db_fleet)
    return db_fleet


@router.get("/", response_model=List[schemas.FleetOut])
def list_fleets(db: Session = Depends(get_db)):
    return db.query(models.Fleet).all()


@router.get("/{fleet_id}", response_model=schemas.FleetOut)
def get_fleet(fleet_id: int, db: Session = Depends(get_db)):
    fleet = db.query(models.Fleet).filter(models.Fleet.id == fleet_id).first()
    if not fleet:
        raise HTTPException(status_code=404, detail="Fleet not found")
    return fleet


@router.put("/{fleet_id}", response_model=schemas.FleetOut)
def update_fleet(fleet_id: int, fleet_update: schemas.FleetCreate, db: Session = Depends(get_db)):
    fleet = db.query(models.Fleet).filter(models.Fleet.id == fleet_id).first()
    if not fleet:
        raise HTTPException(status_code=404, detail="Fleet not found")
    for field, value in fleet_update.dict().items():
        setattr(fleet, field, value)
    db.commit()
    db.refresh(fleet)
    return fleet


@router.delete("/{fleet_id}")
def delete_fleet(fleet_id: int, db: Session = Depends(get_db)):
    fleet = db.query(models.Fleet).filter(models.Fleet.id == fleet_id).first()
    if not fleet:
        raise HTTPException(status_code=404, detail="Fleet not found")
    db.query(models.Vehicle).filter(models.Vehicle.fleet_id == fleet_id).update({"fleet_id": None})
    db.delete(fleet)
    db.commit()
    return {"detail": "Fleet deleted"}


@router.post("/{fleet_id}/vehicles/{vehicle_id}", response_model=schemas.VehicleOut)
def add_vehicle_to_fleet(fleet_id: int, vehicle_id: int, db: Session = Depends(get_db)):
    fleet = db.query(models.Fleet).filter(models.Fleet.id == fleet_id).first()
    if not fleet:
        raise HTTPException(status_code=404, detail="Fleet not found")
    vehicle = db.query(models.Vehicle).filter(models.Vehicle.id == vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    vehicle.fleet_id = fleet_id
    db.commit()
    db.refresh(vehicle)
    return vehicle


@router.delete("/{fleet_id}/vehicles/{vehicle_id}", response_model=schemas.VehicleOut)
def remove_vehicle_from_fleet(fleet_id: int, vehicle_id: int, db: Session = Depends(get_db)):
    vehicle = db.query(models.Vehicle).filter(
        models.Vehicle.id == vehicle_id, models.Vehicle.fleet_id == fleet_id
    ).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle not in that fleet")
    vehicle.fleet_id = None
    db.commit()
    db.refresh(vehicle)
    return vehicle