import React, { useState, useEffect } from "react";
import { resolvePlaceName } from "../../utils/geocode.js";

function Field({ label, value, valid, hint }) {
  return (
    <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 py-2 last:border-0">
      <span className="text-xs text-gray-500 dark:text-gray-400">{label}</span>
      <span className={`text-sm font-medium ${valid ? "text-gray-800 dark:text-gray-100" : "text-amber-500"}`}>
        {value || hint}
      </span>
    </div>
  );
}

function OrderSummaryPanel({ draft, vehicles, geocodeMode }) {
  const hasLocation = !!draft && draft.x !== "" && draft.y !== "";
  const [placeName, setPlaceName] = useState(null);

  useEffect(() => {
    if (!hasLocation) {
      setPlaceName(null);
      return;
    }
    let cancelled = false;
    resolvePlaceName(parseFloat(draft.x), parseFloat(draft.y), geocodeMode || "auto").then((name) => {
      if (!cancelled) setPlaceName(name);
    });
    return () => {
      cancelled = true;
    };
  }, [hasLocation, draft?.x, draft?.y, geocodeMode]);

  if (!draft) return null;

  const hasVolume = draft.volume !== "" && parseFloat(draft.volume) > 0;

  const maxCapacity = vehicles && vehicles.length > 0
    ? Math.max(...vehicles.map((v) => v.capacity))
    : null;
  const volumeExceedsFleet = hasVolume && maxCapacity !== null && parseFloat(draft.volume) > maxCapacity;

  const issues = [];
  if (!hasLocation) issues.push("Location not set yet");
  if (!hasVolume) issues.push("Volume not set yet");
  if (volumeExceedsFleet) issues.push(`Volume exceeds largest vehicle capacity (${maxCapacity})`);

  return (
    <div className="w-72 rounded-lg bg-white dark:bg-gray-800 shadow-xl p-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
        New Order — Live Preview
      </h3>

      <Field
        label="Location"
        value={hasLocation ? (placeName || "Resolving…") : null}
        valid={hasLocation}
        hint="Not set"
      />
      {hasLocation && (
        <div className="flex items-center justify-between py-1">
          <span className="text-[10px] text-gray-400 dark:text-gray-500">Coordinates</span>
          <span className="text-[10px] text-gray-400 dark:text-gray-500">x={draft.x}, y={draft.y}</span>
        </div>
      )}
      <Field
        label="Volume"
        value={hasVolume ? draft.volume : null}
        valid={hasVolume}
        hint="Not set"
      />
      <Field
        label="Arrival time"
        value={draft.arrivalTime || null}
        valid={true}
        hint="No preference"
      />
      <Field
        label="Pickup"
        value={draft.pickupDepotId ? "Depot pickup" : null}
        valid={true}
        hint="Direct delivery"
      />

      {issues.length > 0 && (
        <div className="mt-3 rounded-md bg-amber-50 dark:bg-amber-900/20 p-2">
          {issues.map((issue, i) => (
            <div key={i} className="text-xs text-amber-700 dark:text-amber-400">⚠ {issue}</div>
          ))}
        </div>
      )}

      {issues.length === 0 && (
        <div className="mt-3 rounded-md bg-green-50 dark:bg-green-900/20 p-2 text-xs text-green-700 dark:text-green-400">
          ✓ Ready to add
        </div>
      )}
    </div>
  );
}

export default OrderSummaryPanel;
