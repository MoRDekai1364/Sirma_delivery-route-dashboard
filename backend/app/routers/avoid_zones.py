from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from database import get_db
import models
import schemas

router = APIRouter(prefix="/avoid-zones", tags=["avoid-zones"])


@router.post("/", response_model=schemas.AvoidZoneOut)
def create_avoid_zone(zone: schemas.AvoidZoneCreate, db: Session = Depends(get_db)):
    db_zone = models.AvoidZone(**zone.dict())
    db.add(db_zone)
    db.commit()
    db.refresh(db_zone)
    return db_zone


@router.get("/", response_model=List[schemas.AvoidZoneOut])
def list_avoid_zones(active: bool = None, db: Session = Depends(get_db)):
    query = db.query(models.AvoidZone)
    if active is not None:
        query = query.filter(models.AvoidZone.active == active)
    return query.all()


@router.put("/{zone_id}", response_model=schemas.AvoidZoneOut)
def update_avoid_zone(zone_id: int, zone_update: schemas.AvoidZoneCreate, db: Session = Depends(get_db)):
    zone = db.query(models.AvoidZone).filter(models.AvoidZone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Avoid zone not found")
    for field, value in zone_update.dict().items():
        setattr(zone, field, value)
    db.commit()
    db.refresh(zone)
    return zone


@router.delete("/{zone_id}")
def delete_avoid_zone(zone_id: int, db: Session = Depends(get_db)):
    zone = db.query(models.AvoidZone).filter(models.AvoidZone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Avoid zone not found")
    db.delete(zone)
    db.commit()
    return {"detail": "Avoid zone deleted"}