import React, { useState, useEffect } from "react";
import MapView from "./components/MapView/MapView.jsx";
import OrderForm from "./components/OrderForm/OrderForm.jsx";
import VehicleForm from "./components/VehicleForm/VehicleForm.jsx";
import MetricsPanel from "./components/MetricsPanel/MetricsPanel.jsx";
import SettingsModal from "./components/SettingsModal/SettingsModal.jsx";
import OrderSummaryPanel from "./components/OrderSummaryPanel/OrderSummaryPanel.jsx";
import RouteVariantsModal from "./components/RouteVariantsModal/RouteVariantsModal.jsx";

function StepHeader({ number, title, done, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${
        active ? "bg-blue-50 dark:bg-blue-900/20" : "hover:bg-gray-50 dark:hover:bg-gray-700/50"
      }`}
    >
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
          done
            ? "bg-green-500 text-white"
            : active
            ? "bg-blue-600 text-white"
            : "bg-gray-200 dark:bg-gray-600 text-gray-500 dark:text-gray-300"
        }`}
      >
        {done ? "✓" : number}
      </span>
      <span className={`text-sm font-medium ${active ? "text-blue-700 dark:text-blue-300" : "text-gray-700 dark:text-gray-200"}`}>
        {title}
      </span>
    </button>
  );
}

function App() {
  const [routes, setRoutes] = useState([]);
  const [allRoutes, setAllRoutes] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("darkMode") === "true");
  const [pickMode, setPickMode] = useState(null);
  const [pickedPoint, setPickedPoint] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mode, setMode] = useState(() => localStorage.getItem("uiMode") || "simplified");
  const [activeStep, setActiveStep] = useState(1);
  const [orderDraft, setOrderDraft] = useState(null);
  const [orderVariants, setOrderVariants] = useState([]);
  const [variantsOpen, setVariantsOpen] = useState(false);
  const [addedOrderIds, setAddedOrderIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("addedOrderIds") || "[]");
    } catch {
      return [];
    }
  });
  const [addedVehicleIds, setAddedVehicleIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("addedVehicleIds") || "[]");
    } catch {
      return [];
    }
  });
  const [appSettings, setAppSettings] = useState({ seed_on_startup: "false" });

  useEffect(() => {
    localStorage.setItem("darkMode", String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem("addedOrderIds", JSON.stringify(addedOrderIds));
  }, [addedOrderIds]);

  useEffect(() => {
    localStorage.setItem("addedVehicleIds", JSON.stringify(addedVehicleIds));
  }, [addedVehicleIds]);

  useEffect(() => {
    fetch("/api/settings/")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (data) setAppSettings(data); })
      .catch(() => {});
  }, []);

  const handleSettingsChange = async (updates) => {
    const merged = { ...appSettings, ...updates };
    setAppSettings(merged);
    try {
      const res = await fetch("/api/settings/", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: updates }),
      });
      if (res.ok) setAppSettings(await res.json());
    } catch {
      // best-effort; UI already reflects the intended value
    }
  };

  useEffect(() => {
    localStorage.setItem("uiMode", mode);
  }, [mode]);

  const handleMapPick = (x, y) => {
    setPickedPoint({ x, y });
  };

  const clearPick = () => {
    setPickMode(null);
    setPickedPoint(null);
  };

  useEffect(() => {
    refreshData();
  }, []);

  const refreshData = async () => {
    const [vehiclesRes, ordersRes, allRoutesRes] = await Promise.all([
      fetch("/api/vehicles/"),
      fetch("/api/orders/"),
      fetch("/api/routes/"),
    ]);
    if (vehiclesRes.ok) setVehicles(await vehiclesRes.json());
    if (ordersRes.ok) setOrders(await ordersRes.json());
    if (allRoutesRes.ok) setAllRoutes(await allRoutesRes.json());
  };

  const handleActivateRoute = async (routeId) => {
    try {
      const res = await fetch(`/api/routes/${routeId}/activate`, { method: "POST" });
      if (!res.ok) throw new Error(`Activate failed: ${res.status}`);
      const allRoutesRes = await fetch("/api/routes/");
      if (allRoutesRes.ok) setAllRoutes(await allRoutesRes.json());
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePlanRoutes = async () => {
    setLoading(true);
    setError(null);
    try {
      const [planRes, vehiclesRes, ordersRes] = await Promise.all([
        fetch("/api/routes/plan", { method: "POST" }),
        fetch("/api/vehicles/"),
        fetch("/api/orders/"),
      ]);

      if (!planRes.ok) throw new Error(`Plan request failed: ${planRes.status}`);
      if (!vehiclesRes.ok) throw new Error(`Vehicles request failed: ${vehiclesRes.status}`);
      if (!ordersRes.ok) throw new Error(`Orders request failed: ${ordersRes.status}`);

      const planData = await planRes.json();
      const vehiclesData = await vehiclesRes.json();
      const ordersData = await ordersRes.json();

      const allRoutesRes = await fetch("/api/routes/");
      if (allRoutesRes.ok) setAllRoutes(await allRoutesRes.json());

      setRoutes(planData.routes);
      setOrderVariants(planData.order_variants || []);
      setVehicles(vehiclesData);
      setOrders(ordersData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const ordersAdded = addedOrderIds.length > 0;
  const vehiclesAdded = addedVehicleIds.length > 0;

  const isSimplified = mode === "simplified";

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="relative h-screen w-screen overflow-hidden bg-gray-100 dark:bg-gray-900">
        {/* Full-bleed map */}
        <div className="absolute inset-0">
          <MapView
            routes={routes}
            vehicles={vehicles}
            orders={orders}
            pickMode={pickMode}
            onMapPick={handleMapPick}
          />
        </div>

        {/* Top bar */}
        <div className="absolute top-0 left-0 right-0 z-[1000] flex items-center justify-between p-4 pointer-events-none">
          <div className="flex items-center gap-3 pointer-events-auto">
            <button
              onClick={() => setPanelOpen((o) => !o)}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white dark:bg-gray-800 shadow-md text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              title={panelOpen ? "Collapse panel" : "Expand panel"}
            >
              ☰
            </button>
            <h1 className="rounded-lg bg-white/90 dark:bg-gray-800/90 px-4 py-2 text-lg font-semibold text-gray-800 dark:text-gray-100 shadow-md backdrop-blur">
              Delivery Route Optimization
            </h1>
          </div>

          <div className="flex items-center gap-2 pointer-events-auto">
            {orderVariants.length > 0 && (
              <button
                onClick={() => setVariantsOpen(true)}
                className="relative flex h-10 w-10 items-center justify-center rounded-lg bg-white dark:bg-gray-800 shadow-md text-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition"
                title="Arrival Time Options"
              >
                🕒
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold text-white">
                  {orderVariants.length}
                </span>
              </button>
            )}
            <button
              onClick={() => setSettingsOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white dark:bg-gray-800 shadow-md text-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              title="Settings"
            >
              ⚙️
            </button>
            <button
              onClick={() => setDarkMode((d) => !d)}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white dark:bg-gray-800 shadow-md text-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              title="Toggle dark mode"
            >
              {darkMode ? "☀️" : "🌙"}
            </button>
          </div>
        </div>

        {/* Slide-out panel */}
        <div
          className={`absolute top-0 left-0 z-[999] h-full w-80 transform bg-white dark:bg-gray-800 shadow-xl transition-transform duration-300 ease-in-out ${
            panelOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex h-full flex-col overflow-y-auto pt-20 pb-4 px-4">

            {isSimplified ? (
              <>
                {/* Simplified: step wizard */}
                <div className="mb-2 flex flex-col gap-1">
                  <StepHeader number={1} title="Add Orders" done={ordersAdded} active={activeStep === 1} onClick={() => setActiveStep(1)} />
                  {activeStep === 1 && (
                    <div className="mb-3 rounded-lg border border-gray-200 dark:border-gray-700 p-3 ml-9">
                      <OrderForm
                        onOrderCreated={(created) => {
                          refreshData();
                          if (created?.id) setAddedOrderIds((ids) => [...ids, created.id]);
                        }}
                        onDraftChange={setOrderDraft}
                        pickActive={pickMode === "order"}
                        pickedPoint={pickMode === "order" ? pickedPoint : null}
                        onStartPick={() => { setPickMode("order"); setPickedPoint(null); }}
                        onPickConsumed={clearPick}
                      />
                      <button
                        onClick={() => setActiveStep(2)}
                        className="mt-2 w-full rounded border border-gray-300 dark:border-gray-600 py-1.5 text-xs text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                      >
                        Next: Add Vehicles →
                      </button>
                    </div>
                  )}

                  <StepHeader number={2} title="Add Vehicles" done={vehiclesAdded} active={activeStep === 2} onClick={() => setActiveStep(2)} />
                  {activeStep === 2 && (
                    <div className="mb-3 rounded-lg border border-gray-200 dark:border-gray-700 p-3 ml-9">
                      <VehicleForm
                        onVehicleCreated={(created) => {
                          refreshData();
                          if (created?.id) setAddedVehicleIds((ids) => [...ids, created.id]);
                        }}
                        pickActive={pickMode === "depot"}
                        pickedPoint={pickMode === "depot" ? pickedPoint : null}
                        onStartPick={() => { setPickMode("depot"); setPickedPoint(null); }}
                        onPickConsumed={clearPick}
                      />
                      <button
                        onClick={() => setActiveStep(3)}
                        className="mt-2 w-full rounded border border-gray-300 dark:border-gray-600 py-1.5 text-xs text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                      >
                        Next: Plan Routes →
                      </button>
                    </div>
                  )}

                  <StepHeader number={3} title="Plan Routes" done={routes.length > 0} active={activeStep === 3} onClick={() => setActiveStep(3)} />
                  {activeStep === 3 && (
                    <div className="mb-3 ml-9">
                      <button
                        onClick={handlePlanRoutes}
                        disabled={loading || !ordersAdded || !vehiclesAdded}
                        className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {loading ? "Planning…" : "▶ Plan Routes"}
                      </button>
                      {(!ordersAdded || !vehiclesAdded) && (
                        <p className="mt-2 text-xs text-amber-500">
                          Add at least one order and one vehicle first.
                        </p>
                      )}
                      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
                    </div>
                  )}
                </div>

                {/* Metrics — always visible once routes exist */}
                {routes.length > 0 && (
                  <section className="mb-2">
                    <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
                      Metrics
                    </h2>
                    <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 text-gray-800 dark:text-gray-100">
                      <MetricsPanel routes={routes} allRoutes={allRoutes} vehicles={vehicles} orders={orders} />
                    </div>
                  </section>
                )}
              </>
            ) : (
              <>
                {/* Advanced: everything visible */}
                <section className="mb-5">
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
                    Orders
                  </h2>
                  <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-3">
                    <OrderForm
                      onOrderCreated={(created) => {
                        refreshData();
                        if (created?.id) setAddedOrderIds((ids) => [...ids, created.id]);
                      }}
                      onDraftChange={setOrderDraft}
                      pickActive={pickMode === "order"}
                      pickedPoint={pickMode === "order" ? pickedPoint : null}
                      onStartPick={() => { setPickMode("order"); setPickedPoint(null); }}
                      onPickConsumed={clearPick}
                    />
                  </div>
                </section>

                <section className="mb-5">
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
                    Fleet
                  </h2>
                  <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-3">
                    <VehicleForm
                      onVehicleCreated={(created) => {
                        refreshData();
                        if (created?.id) setAddedVehicleIds((ids) => [...ids, created.id]);
                      }}
                      pickActive={pickMode === "depot"}
                      pickedPoint={pickMode === "depot" ? pickedPoint : null}
                      onStartPick={() => { setPickMode("depot"); setPickedPoint(null); }}
                      onPickConsumed={clearPick}
                    />
                  </div>
                </section>

                <section className="mb-5">
                  <button
                    onClick={handlePlanRoutes}
                    disabled={loading}
                    className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? "Planning…" : "▶ Plan Routes"}
                  </button>
                  {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
                </section>

                <section className="mb-5">
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
                    Routes
                  </h2>
                  <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 flex flex-col gap-2">
                    {allRoutes.filter((r) => r.status === "draft").length === 0 && (
                      <span className="text-xs text-gray-400 dark:text-gray-500">No draft routes to activate.</span>
                    )}
                    {allRoutes.filter((r) => r.status === "draft").map((r) => {
                      const vehicle = vehicles.find((v) => v.id === r.vehicle_id);
                      return (
                        <div key={r.id} className="flex items-center justify-between text-sm text-gray-700 dark:text-gray-200">
                          <span>{vehicle ? vehicle.name : `Vehicle ${r.vehicle_id}`} — {r.stops.length} stops</span>
                          <button
                            onClick={() => handleActivateRoute(r.id)}
                            className="rounded bg-green-600 px-2 py-1 text-xs font-medium text-white hover:bg-green-700"
                          >
                            Activate
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="mb-2">
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
                    Metrics
                  </h2>
                  <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 text-gray-800 dark:text-gray-100">
                    <MetricsPanel routes={routes} allRoutes={allRoutes} vehicles={vehicles} orders={orders} />
                  </div>
                </section>
              </>
            )}
          </div>
        </div>

        {/* Live order summary — right side, only while adding an order in step 1 (simplified) or Orders section (advanced) */}
        {((isSimplified && activeStep === 1) || !isSimplified) && orderDraft && (
          <div className="absolute top-20 right-4 z-[999]">
            <OrderSummaryPanel draft={orderDraft} vehicles={vehicles} geocodeMode={appSettings.geocode_mode} />
          </div>
        )}

        {settingsOpen && (
          <SettingsModal
            mode={mode}
            onModeChange={setMode}
            appSettings={appSettings}
            onSettingsChange={handleSettingsChange}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {variantsOpen && (
          <RouteVariantsModal
            orderVariants={orderVariants}
            onClose={() => setVariantsOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

export default App;