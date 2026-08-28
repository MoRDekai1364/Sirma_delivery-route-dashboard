import React, { useState, useEffect } from "react";

function OrderForm({ onOrderCreated, pickActive, pickedPoint, onStartPick, onPickConsumed }) {
  const [x, setX] = useState("");
  const [y, setY] = useState("");
  const [volume, setVolume] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [depots, setDepots] = useState([]);
  const [pickupDepotId, setPickupDepotId] = useState("");

  useEffect(() => {
    if (pickedPoint) {
      setX(String(pickedPoint.x));
      setY(String(pickedPoint.y));
      if (onPickConsumed) onPickConsumed();
    }
  }, [pickedPoint]);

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
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/orders/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          x: parseFloat(x),
          y: parseFloat(y),
          volume: parseFloat(volume),
          pickup_depot_id: pickupDepotId ? parseInt(pickupDepotId, 10) : null,
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to create order: ${response.status}`);
      }

      const created = await response.json();
      setX("");
      setY("");
      setVolume("");
      setPickupDepotId("");

      if (onOrderCreated) onOrderCreated(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
      <button
        type="button"
        onClick={onStartPick}
        style={{ border: "1px solid #2563eb", color: pickActive ? "#fff" : "#2563eb", background: pickActive ? "#2563eb" : "transparent", padding: "6px 10px", borderRadius: "4px" }}
      >
        {pickActive ? "Click map…" : "📍 Pick on map"}
      </button>
      <input
        type="number"
        placeholder="Horizontal pos (0-100)"
        value={x}
        onChange={(e) => setX(e.target.value)}
        required
        style={{ width: "150px" }}
      />
      <input
        type="number"
        placeholder="Vertical pos (0-100)"
        value={y}
        onChange={(e) => setY(e.target.value)}
        required
        style={{ width: "150px" }}
      />
      <input
        type="number"
        placeholder="Volume"
        value={volume}
        onChange={(e) => setVolume(e.target.value)}
        required
        style={{ width: "100px" }}
      />
      <select
        value={pickupDepotId}
        onChange={(e) => setPickupDepotId(e.target.value)}
        style={{ width: "160px" }}
      >
        <option value="">No pickup (direct delivery)</option>
        {depots.map((d) => (
          <option key={d.id} value={d.id}>Pickup: {d.name}</option>
        ))}
      </select>
      <button type="submit" disabled={submitting}>
        {submitting ? "Adding..." : "Add Order"}
      </button>
      <label style={{ cursor: "pointer" }}>
        <input
          type="file"
          accept=".csv"
          onChange={handleImport}
          disabled={importing}
          style={{ display: "none" }}
        />
        <span style={{ border: "1px solid #ccc", padding: "6px 10px", borderRadius: "4px" }}>
          {importing ? "Importing..." : "Import CSV"}
        </span>
      </label>
      {importResult && (
        <span style={{ fontSize: "13px" }}>
          Imported {importResult.created}, rejected {importResult.rejected.length}
        </span>
      )}
      {error && <span style={{ color: "red", fontSize: "13px" }}>{error}</span>}
    </form>
  );
}

export default OrderForm;
