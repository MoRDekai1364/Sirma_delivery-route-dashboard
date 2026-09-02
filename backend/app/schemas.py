from pydantic import BaseModel
from typing import Optional, List
from datetime import time, datetime


class OrderBase(BaseModel):
    x: float
    y: float
    volume: float
    time_window_start: Optional[time] = None
    time_window_end: Optional[time] = None
    pickup_depot_id: Optional[int] = None


class OrderCreate(OrderBase):
    pass


class OrderOut(OrderBase):
    id: int
    status: str
    created_at: datetime
    pickup_depot_x: Optional[float] = None
    pickup_depot_y: Optional[float] = None

    class Config:
        from_attributes = True


class VehicleBase(BaseModel):
    name: str
    capacity: float
    depot_x: float
    depot_y: float
    work_start: Optional[time] = None
    work_end: Optional[time] = None
    active: bool = True
    vehicle_type: str = "small_van"
    fleet_id: Optional[int] = None


class VehicleCreate(VehicleBase):
    pass


class VehicleOut(VehicleBase):
    id: int

    class Config:
        from_attributes = True


class FleetBase(BaseModel):
    name: str


class FleetCreate(FleetBase):
    pass


class FleetOut(FleetBase):
    id: int
    vehicles: List[VehicleOut] = []

    class Config:
        from_attributes = True


class AvoidZoneBase(BaseModel):
    name: Optional[str] = None
    shape: str
    cx: Optional[float] = None
    cy: Optional[float] = None
    radius: Optional[float] = None
    x_min: Optional[float] = None
    y_min: Optional[float] = None
    x_max: Optional[float] = None
    y_max: Optional[float] = None
    active: bool = True


class AvoidZoneCreate(AvoidZoneBase):
    pass


class AvoidZoneOut(AvoidZoneBase):
    id: int

    class Config:
        from_attributes = True


class DepotBase(BaseModel):
    name: str
    x: float
    y: float


class DepotCreate(DepotBase):
    pass


class DepotOut(DepotBase):
    id: int

    class Config:
        from_attributes = True


class AppSettingsUpdate(BaseModel):
    settings: dict


class OrderImportResult(BaseModel):
    created: int
    rejected: List[dict]


class RouteStopOut(BaseModel):
    id: int
    order_id: int
    stop_type: str
    sequence: int
    locked: bool
    completed: bool

    class Config:
        from_attributes = True


class RouteOut(BaseModel):
    id: int
    vehicle_id: int
    total_distance: float
    status: str
    created_at: datetime
    stops: List[RouteStopOut] = []
    geometry: Optional[List[List[float]]] = None

    class Config:
        from_attributes = True


class RouteVariantOut(BaseModel):
    vehicle_id: int
    vehicle_name: str
    predicted_arrival: time
    target_diff_minutes: float
    total_distance: float
    distance_delta: Optional[float] = None


class OrderRouteVariants(BaseModel):
    order_id: int
    unserved: bool = False
    variants: List[RouteVariantOut] = []


class PlanResult(BaseModel):
    routes: List[RouteOut]
    order_variants: List[OrderRouteVariants] = []
