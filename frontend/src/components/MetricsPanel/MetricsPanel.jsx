import React from "react";

const VEHICLE_ICON = {
  tir: "🚛",
  van: "🚐",
  small_car: "🚗",
};

function CargoBar({ loadPercent }) {
  const totalBoxes = 10;
  const filledBoxes = Math.round((loadPercent / 100) * totalBoxes);

  const color =
    loadPercent >= 90 ? "text-red-500" :
    loadPercent >= 60 ? "text-amber-500" :
    "text-green-500";

  return (
    <div className="flex items-center gap-1">
      <div className="flex gap-0.5">
        {Array.from({ length: totalBoxes }).map((_, i) => (
          <span key={i} className={i < filledBoxes ? color : "text-gray-200 dark:text-gray-600"}>
            📦
          </span>
        ))}
      </div>
      <span className={`ml-1 text-xs font-semibold ${color}`}>{loadPercent}%</span>
    </div>
  );
}

function MetricsPanel({ routes, allRoutes, vehicles, orders }) {
  if (!routes || routes.length === 0) {
    return (
      <div className="text-sm text-gray-400 dark:text-gray-500">No metrics yet — plan routes first.</div>
    );
  }

  const vehicleById = Object.fromEntries((vehicles || []).map((v) => [v.id, v]));
  const orderById = Object.fromEntries((orders || []).map((o) => [o.id, o]));

  const totalDistance = routes.reduce((sum, r) => sum + r.total_distance, 0);
  const servedThisPlan = routes.reduce((sum, r) => sum + r.stops.length, 0);

  const allTimeDistance = (allRoutes || []).reduce((sum, r) => sum + r.total_distance, 0);
  const servedCount = (orders || []).filter((o) => o.status === "assigned").length;
  const unservedCount = (orders || []).filter((o) => o.status === "unserved").length;
  const pendingCount = (orders || []).filter((o) => o.status === "pending").length;

  const vehicleStats = routes
    .map((route) => {
      const vehicle = vehicleById[route.vehicle_id];
      if (!vehicle) return null;

      const usedVolume = route.stops.reduce((sum, stop) => {
        const order = orderById[stop.order_id];
        return sum + (order ? order.volume : 0);
      }, 0);

      const loadPercent = vehicle.capacity > 0
        ? Math.round((usedVolume / vehicle.capacity) * 100)
        : 0;

      return {
        id: vehicle.id,
        name: vehicle.name,
        type: vehicle.vehicle_type,
        stopCount: route.stops.length,
        distance: route.total_distance,
        loadPercent,
      };
    })
    .filter(Boolean);

  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">This plan</div>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div>
          <div className="text-xs text-gray-400 dark:text-gray-500">Distance</div>
          <div className="text-xl font-semibold text-gray-800 dark:text-gray-100">{totalDistance.toFixed(1)}</div>
        </div>
        <div>
          <div className="text-xs text-gray-400 dark:text-gray-500">Stops served</div>
          <div className="text-xl font-semibold text-gray-800 dark:text-gray-100">{servedThisPlan}</div>
        </div>
      </div>

      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">All-time</div>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div>
          <div className="text-xs text-gray-400 dark:text-gray-500">Total distance</div>
          <div className="text-xl font-semibold text-gray-800 dark:text-gray-100">{allTimeDistance.toFixed(1)}</div>
        </div>
        <div>
          <div className="text-xs text-gray-400 dark:text-gray-500">Served</div>
          <div className="text-xl font-semibold text-gray-800 dark:text-gray-100">{servedCount}</div>
        </div>
        <div>
          <div className="text-xs text-gray-400 dark:text-gray-500">Unserved</div>
          <div className={`text-xl font-semibold ${unservedCount > 0 ? "text-red-500" : "text-gray-800 dark:text-gray-100"}`}>
            {unservedCount}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-400 dark:text-gray-500">Pending</div>
          <div className="text-xl font-semibold text-gray-800 dark:text-gray-100">{pendingCount}</div>
        </div>
      </div>

      {(allRoutes || []).filter((r) => r.status === "active").length > 0 && (
        <>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">Active routes</div>
          <div className="mb-4 flex flex-col gap-2">
            {(allRoutes || []).filter((r) => r.status === "active").map((r) => {
              const vehicle = vehicleById[r.vehicle_id];
              const completedCount = r.stops.filter((s) => s.completed).length;
              const remainingCount = r.stops.length - completedCount;
              return (
                <div key={r.id} className="flex items-center justify-between text-sm text-gray-700 dark:text-gray-200">
                  <span>{vehicle ? vehicle.name : `Vehicle ${r.vehicle_id}`}</span>
                  <span className="text-xs text-gray-400 dark:text-gray-500">
                    {completedCount} done · {remainingCount} remaining
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">This plan — by vehicle</div>
      <div className="flex flex-col gap-3">
        {vehicleStats.map((v) => (
          <div key={v.id} className="rounded-lg border border-gray-200 dark:border-gray-700 p-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium text-gray-800 dark:text-gray-100">
                <span className="text-2xl leading-none">{VEHICLE_ICON[v.type] || "🚐"}</span>
                {v.name}
              </span>
              <span className="text-xs text-gray-400 dark:text-gray-500">
                {v.stopCount} stops · {v.distance.toFixed(1)} dist
              </span>
            </div>
            <CargoBar loadPercent={v.loadPercent} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default MetricsPanel;
