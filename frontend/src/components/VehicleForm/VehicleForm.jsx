import React, { useState, useEffect } from "react";

const VEHICLE_TYPES = [
  { value: "tir", label: "TIR" },
  { value: "large_van", label: "Medium/Large Van" },
  { value: "small_van", label: "Small Van" },
  { value: "small_car", label: "Small Car" },
];

function VehicleForm({ onVehicleCreated, pickActive, pickedPoint, onStartPick, onPickConsumed }) {
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("");
  const [depotId, setDepotId] = useState("");
  const [depots, setDepots] = useState([]);
  const [vehicleType, setVehicleType] = useState("small_van");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [pendingPoint, setPendingPoint] = useState(null);
  const [newDepotName, setNewDepotName] = useState("");
  const [savingDepot, setSavingDepot] = useState(false);

  const loadDepots = async () => {
    try {
      const res = await fetch("/api/depots/");
      if (res.ok) {
        const data = await res.json();
        setDepots(data);
        if (data.length > 0 && !depotId) setDepotId(String(data[0].id));
      }
    } catch {
      // silent — depot list is optional convenience, form still usable
    }
  };

  useEffect(() => {
    loadDepots();
  }, []);

  const handleDepotSaved = (depot) => {
    setDepots((prev) => [...prev, depot]);
    setDepotId(String(depot.id));
  };

  useEffect(() => {
    if (pickedPoint) {
      setPendingPoint(pickedPoint);
      if (onPickConsumed) onPickConsumed();
    }
  }, [pickedPoint]);

  const handleSaveNewDepot = async () => {
    if (!newDepotName || !pendingPoint) return;
    setSavingDepot(true);
    setError(null);
    try {
      const response = await fetch("/api/depots/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newDepotName, x: pendingPoint.x, y: pendingPoint.y }),
      });
      if (!response.ok) throw new Error(`Failed to save depot: ${response.status}`);
      const created = await response.json();
      handleDepotSaved(created);
      setPendingPoint(null);
      setNewDepotName("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingDepot(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const selectedDepot = depots.find((d) => String(d.id) === depotId);
    if (!selectedDepot) {
      setError("Select or add a depot first");
      setSubmitting(false);
      return;
    }

    try {
      const response = await fetch("/api/vehicles/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          capacity: parseFloat(capacity),
          depot_x: selectedDepot.x,
          depot_y: selectedDepot.y,
          active: true,
          vehicle_type: vehicleType,
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to create vehicle: ${response.status}`);
      }

      const created = await response.json();
      setName("");
      setCapacity("");
      setVehicleType("small_van");

      if (onVehicleCreated) onVehicleCreated(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <input
          type="text"
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 py-1.5 text-sm text-gray-800 dark:text-gray-100"
        />
        <input
          type="number"
          placeholder="Capacity"
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
          required
          className="rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 py-1.5 text-sm text-gray-800 dark:text-gray-100"
        />

        <div className="flex gap-2">
          <select
            value={depotId}
            onChange={(e) => setDepotId(e.target.value)}
            className="flex-1 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 py-1.5 text-sm text-gray-800 dark:text-gray-100"
          >
            {depots.length === 0 && <option value="">No depots yet</option>}
            {depots.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={onStartPick}
            className={`rounded border px-2 py-1.5 text-sm ${pickActive ? "border-blue-600 bg-blue-600 text-white" : "border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"}`}
          >
            {pickActive ? "Click map…" : "+ New depot"}
          </button>
        </div>

        {pendingPoint && (
          <div className="flex gap-2 rounded border border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/30 p-2">
            <input
              type="text"
              placeholder="Depot name"
              value={newDepotName}
              onChange={(e) => setNewDepotName(e.target.value)}
              className="flex-1 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 py-1 text-sm text-gray-800 dark:text-gray-100"
            />
            <button
              type="button"
              onClick={handleSaveNewDepot}
              disabled={savingDepot || !newDepotName}
              className="rounded bg-blue-600 px-3 py-1 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {savingDepot ? "Saving..." : "Save"}
            </button>
          </div>
        )}

        <select
          value={vehicleType}
          onChange={(e) => setVehicleType(e.target.value)}
          className="rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-2 py-1.5 text-sm text-gray-800 dark:text-gray-100"
        >
          {VEHICLE_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>

        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-gray-800 dark:bg-gray-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-700 dark:hover:bg-gray-500 disabled:opacity-60"
        >
          {submitting ? "Adding..." : "Add Vehicle"}
        </button>

        {error && <span className="text-xs text-red-500">{error}</span>}
      </form>

    </>
  );
}

export default VehicleForm;
