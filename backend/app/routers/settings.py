from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import Dict

from database import get_db
import models
import schemas

router = APIRouter(prefix="/settings", tags=["settings"])

DEFAULTS = {
    "seed_on_startup": "false",
    "geocode_mode": "auto",
}


def _all_settings(db: Session) -> Dict[str, str]:
    rows = db.query(models.AppSetting).all()
    result = dict(DEFAULTS)
    for row in rows:
        result[row.key] = row.value
    return result


@router.get("/", response_model=Dict[str, str])
def get_settings(db: Session = Depends(get_db)):
    return _all_settings(db)


@router.put("/", response_model=Dict[str, str])
def update_settings(update: schemas.AppSettingsUpdate, db: Session = Depends(get_db)):
    for key, value in update.settings.items():
        row = db.query(models.AppSetting).filter(models.AppSetting.key == key).first()
        if row:
            row.value = str(value)
        else:
            row = models.AppSetting(key=key, value=str(value))
            db.add(row)
    db.commit()
    return _all_settings(db)