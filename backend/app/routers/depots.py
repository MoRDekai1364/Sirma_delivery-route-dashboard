from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from database import get_db
import models
import schemas

router = APIRouter(prefix="/depots", tags=["depots"])


@router.post("/", response_model=schemas.DepotOut)
def create_depot(depot: schemas.DepotCreate, db: Session = Depends(get_db)):
    db_depot = models.Depot(**depot.dict())
    db.add(db_depot)
    db.commit()
    db.refresh(db_depot)
    return db_depot


@router.get("/", response_model=List[schemas.DepotOut])
def list_depots(db: Session = Depends(get_db)):
    return db.query(models.Depot).all()


@router.delete("/{depot_id}")
def delete_depot(depot_id: int, db: Session = Depends(get_db)):
    depot = db.query(models.Depot).filter(models.Depot.id == depot_id).first()
    if not depot:
        raise HTTPException(status_code=404, detail="Depot not found")
    db.delete(depot)
    db.commit()
    return {"detail": "Depot deleted"}
