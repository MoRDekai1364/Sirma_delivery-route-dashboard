import React, { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { BULGARIA_MAP_BOUNDS, toLatLng, fromLatLng } from "../../utils/coords.js";

const VEHICLE_COLORS = [
  "#993556", "#0C447C", "#27500A", "#712B13",
  "#3C3489", "#085041", "#633806", "#791F1F",
];

function MapClickHandler({ active, onPick }) {
  useMapEvents({
    click(e) {
      if (!active) return;
      const { x, y } = fromLatLng(e.latlng.lat, e.latlng.lng);
      onPick(Math.round(x * 100) / 100, Math.round(y * 100) / 100);
    },
  });
  return null;
}

function buildPath(depot, stops) {
  return [depot, ...stops, depot];
}

function MapView({ routes, vehicles, orders, pickMode, onMapPick }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef();

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(!!document.fullscreenElement);
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  const vehicleById = Object.fromEntries((vehicles || []).map((v) => [v.id, v]));
  const orderById = Object.fromEntries((orders || []).map((o) => [o.id, o]));

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%", height: "100%" }}>
      <div style={{ position: "absolute", top: 70, right: 10, zIndex: 1000, display: "flex", gap: "8px", alignItems: "center", background: "rgba(255,255,255,0.9)", padding: "6px 10px", borderRadius: 8 }}>
        <button type="button" onClick={toggleFullscreen}>
          {isFullscreen ? "Exit" : "Fullscreen"}
        </button>
      </div>
      {pickMode && (
        <div style={{ position: "absolute", top: 10, left: "50%", transform: "translateX(-50%)", zIndex: 1000, background: "rgba(37,99,235,0.95)", color: "#fff", padding: "8px 16px", borderRadius: 8, fontSize: 13 }}>
          Click on the map to place the {pickMode === "depot" ? "depot" : "order"}
        </div>
      )}
      <MapContainer bounds={BULGARIA_MAP_BOUNDS} style={{ width: "100%", height: "100%", borderRadius: 12 }}>
        <TileLayer
          attribution='&copy; OpenStreetMap contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClickHandler active={!!pickMode} onPick={onMapPick} />
        {(!routes || routes.length === 0) && (vehicles || []).map((v) => (
          <CircleMarker key={`depot-${v.id}`} center={toLatLng(v.depot_x, v.depot_y)} radius={6} pathOptions={{ color: "#0C447C", fillColor: "#0C447C", fillOpacity: 1 }}>
            <Tooltip>{v.name} (depot)</Tooltip>
          </CircleMarker>
        ))}
        {(!routes || routes.length === 0) && (orders || []).map((o) => (
          <CircleMarker key={`order-${o.id}`} center={toLatLng(o.x, o.y)} radius={4} pathOptions={{ color: "#993556", fillColor: "#993556", fillOpacity: 1 }}>
            <Tooltip>Order #{o.id}</Tooltip>
          </CircleMarker>
        ))}
        {(routes || []).map((route, idx) => {
          const vehicle = vehicleById[route.vehicle_id];
          if (!vehicle || route.stops.length === 0) return null;

          const color = VEHICLE_COLORS[idx % VEHICLE_COLORS.length];
          const depot = toLatLng(vehicle.depot_x, vehicle.depot_y);
          const stopPoints = route.stops
            .map((stop) => {
              const order = orderById[stop.order_id];
              if (!order) return null;
              if (stop.stop_type === "pickup") {
                return {
                  latlng: toLatLng(order.pickup_depot_x, order.pickup_depot_y),
                  label: `Pickup for order #${order.id}`,
                };
              }
              return {
                latlng: toLatLng(order.x, order.y),
                label: `Delivery for order #${order.id}`,
              };
            })
            .filter(Boolean);

          const fullPath = route.geometry && route.geometry.length > 0
            ? route.geometry
            : buildPath(depot, stopPoints.map((s) => s.latlng));

          return (
            <React.Fragment key={route.id}>
              <Polyline positions={fullPath} pathOptions={{ color, weight: 4, opacity: 0.85 }} />
              <CircleMarker center={depot} radius={7} pathOptions={{ color, fillColor: color, fillOpacity: 1 }}>
                <Tooltip>{vehicle.name} (depot)</Tooltip>
              </CircleMarker>
              {stopPoints.map((s, i) => (
                <CircleMarker
                  key={i}
                  center={s.latlng}
                  radius={5}
                  pathOptions={
                    s.label.startsWith("Pickup")
                      ? { color, fillColor: color, fillOpacity: 1, weight: 2 }
                      : { color, fillColor: "#FFFFFF", fillOpacity: 1, weight: 2 }
                  }
                >
                  <Tooltip>Stop {i + 1} — {s.label}</Tooltip>
                </CircleMarker>
              ))}
            </React.Fragment>
          );
        })}
      </MapContainer>
    </div>
  );
}

export default MapView;