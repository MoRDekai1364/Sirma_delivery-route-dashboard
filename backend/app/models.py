from sqlalchemy import Column, Integer, Float, String, Boolean, DateTime, Time, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    x = Column(Float, nullable=False)
    y = Column(Float, nullable=False)
    volume = Column(Float, nullable=False)
    time_window_start = Column(Time, nullable=True)
    time_window_end = Column(Time, nullable=True)
    status = Column(String, default="pending")
    pickup_depot_id = Column(Integer, ForeignKey("depots.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    pickup_depot = relationship("Depot")
    stops = relationship("RouteStop", back_populates="order")

    @property
    def pickup_depot_x(self):
        return self.pickup_depot.x if self.pickup_depot else None

    @property
    def pickup_depot_y(self):
        return self.pickup_depot.y if self.pickup_depot else None


class AppSetting(Base):
    __tablename__ = "app_settings"

    key = Column(String, primary_key=True, index=True)
    value = Column(String, nullable=False)


class Depot(Base):
    __tablename__ = "depots"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    x = Column(Float, nullable=False)
    y = Column(Float, nullable=False)


class Fleet(Base):
    __tablename__ = "fleets"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)

    vehicles = relationship("Vehicle", back_populates="fleet")


class Vehicle(Base):
    __tablename__ = "vehicles"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    capacity = Column(Float, nullable=False)
    depot_x = Column(Float, nullable=False)
    depot_y = Column(Float, nullable=False)
    work_start = Column(Time, nullable=True)
    work_end = Column(Time, nullable=True)
    active = Column(Boolean, default=True)
    vehicle_type = Column(String, default="small_van")
    fleet_id = Column(Integer, ForeignKey("fleets.id"), nullable=True)

    routes = relationship("Route", back_populates="vehicle")
    fleet = relationship("Fleet", back_populates="vehicles")


class AvoidZone(Base):
    __tablename__ = "avoid_zones"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=True)
    shape = Column(String, nullable=False)
    cx = Column(Float, nullable=True)
    cy = Column(Float, nullable=True)
    radius = Column(Float, nullable=True)
    x_min = Column(Float, nullable=True)
    y_min = Column(Float, nullable=True)
    x_max = Column(Float, nullable=True)
    y_max = Column(Float, nullable=True)
    active = Column(Boolean, default=True)


class Route(Base):
    __tablename__ = "routes"

    id = Column(Integer, primary_key=True, index=True)
    vehicle_id = Column(Integer, ForeignKey("vehicles.id"), nullable=False)
    total_distance = Column(Float, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    status = Column(String, default="draft")
    geometry = Column(JSON, nullable=True)

    # status: "draft" -> "active" -> "completed"

    vehicle = relationship("Vehicle", back_populates="routes")
    stops = relationship("RouteStop", back_populates="route", order_by="RouteStop.sequence")


class RouteStop(Base):
    __tablename__ = "route_stops"

    id = Column(Integer, primary_key=True, index=True)
    route_id = Column(Integer, ForeignKey("routes.id"), nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    stop_type = Column(String, default="delivery")
    sequence = Column(Integer, nullable=False)
    locked = Column(Boolean, default=False)
    completed = Column(Boolean, default=False)

    route = relationship("Route", back_populates="stops")
    order = relationship("Order", back_populates="stops")
