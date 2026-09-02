import React, { useState, useEffect } from "react";

function OrderForm({ onOrderCreated, pickActive, pickedPoint, onStartPick, onPickConsumed, onDraftChange }) {
  const [x, setX] = useState("");
  const [y, setY] = useState("");
  const [volume, setVolume] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [depots, setDepots] = useState([]);
  const [pickupDepotId, setPickupDepotId] = useState("");
  const [showAdvancedLocation, setShowAdvancedLocation] = useState(false);

  useEffect(() => {
    if (pickedPoint) {
      setX(String(pickedPoint.x));
      setY(String(pickedPoint.y));
      if (onPickConsumed) onPickConsumed();
    }
  }, [pickedPoint]);

  useEffect(() => {
    if (onDraftChange) {
      onDraftChange({ x, y, volume, arrivalTime, pickupDepotId });
    }
  }, [x, y, volume, arrivalTime, pickupDepotId]);

  useEffect(() => {
    const loadDepots = async () => {
      try {
        const res = await fetch("/api/depots/");
        if (res.ok) setDepots(await res.json());
      } catch {
        setDepots([]);
      }
    };
    loadDepots();
  }, []);

  const resetForm = () => {
    setX("");
    setY("");
    setVolume("");
    setArrivalTime("");
    setPickupDepotId("");
  };

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImporting(true);
    setError(null);
    setImportResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/orders/import", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Import failed: ${response.status}`);
      }

      const result = await response.json();
      setImportResult(result);

      if (onOrderCreated) onOrderCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (x === "" || y === "") {
      setError("Set a location first — pick it on the map or enter coordinates manually.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/orders/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          x: parseFloat(x),
          y: parseFloat(y),
          volume: parseFloat(volume),
          time_window_end: arrivalTime || null,
          pickup_depot_id: pickupDepotId ? parseInt(pickupDepotId, 10) : null,
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to create order: ${response.status}`);
      }

      const created = await response.json();
      resetForm();

      if (onOrderCreated) onOrderCreated(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = "rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 py-1.5 text-sm text-gray-800 dark:text-gray-100";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onStartPick}
        className={`rounded border px-3 py-1.5 text-sm font-medium transition ${
          pickActive
            ? "border-blue-600 bg-blue-600 text-white"
            : "border-blue-600 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
        }`}
      >
        {pickActive ? "Click map…" : "📍 Pick location on map"}
      </button>

      <div className="text-xs text-gray-500 dark:text-gray-400">
        {x !== "" && y !== "" ? `Location set (${x}, ${y})` : "No location set yet"}
      </div>

      <button
        type="button"
        onClick={() => setShowAdvancedLocation((s) => !s)}
        className="self-start text-xs text-blue-600 hover:underline"
      >
        {showAdvancedLocation ? "Hide manual coordinates" : "Enter coordinates manually"}
      </button>

      {showAdvancedLocation && (
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="X (0-100)"
            value={x}
            onChange={(e) => setX(e.target.value)}
            className={inputClass}
          />
          <input
            type="number"
            placeholder="Y (0-100)"
            value={y}
            onChange={(e) => setY(e.target.value)}
            className={inputClass}
          />
        </div>
      )}

      <input
        type="number"
        placeholder="Volume"
        value={volume}
        onChange={(e) => setVolume(e.target.value)}
        required
        className={inputClass}
      />

      <div>
        <label className="mb-1 block text-xs text-gray-400 dark:text-gray-500">Desired arrival time (optional)</label>
        <input
          type="time"
          value={arrivalTime}
          onChange={(e) => setArrivalTime(e.target.value)}
          className={`w-full ${inputClass}`}
        />
      </div>

      <select
        value={pickupDepotId}
        onChange={(e) => setPickupDepotId(e.target.value)}
        className={inputClass}
      >
        <option value="">No pickup (direct delivery)</option>
        {depots.map((d) => (
          <option key={d.id} value={d.id}>Pickup: {d.name}</option>
        ))}
      </select>

      <button
        type="submit"
        disabled={submitting}
        className="rounded bg-gray-800 dark:bg-gray-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-700 dark:hover:bg-gray-500 disabled:opacity-60"
      >
        {submitting ? "Adding..." : "Add Order"}
      </button>

      <label className="cursor-pointer">
        <input
          type="file"
          accept=".csv"
          onChange={handleImport}
          disabled={importing}
          className="hidden"
        />
        <span className="block rounded border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-center text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">
          {importing ? "Importing..." : "Import CSV"}
        </span>
      </label>

      {importResult && (
        <span className="text-xs text-gray-500 dark:text-gray-400">
          Imported {importResult.created}, rejected {importResult.rejected.length}
        </span>
      )}
      {error && <span className="text-xs text-red-500">{error}</span>}
    </form>
  );
}

export default OrderForm;