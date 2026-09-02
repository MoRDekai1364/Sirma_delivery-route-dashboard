import React from "react";

const GEOCODE_MODES = [
  { value: "auto", label: "Auto", desc: "Try online lookup first, fall back to the offline dataset if it's slow or unavailable." },
  { value: "online", label: "Online only", desc: "Always use live lookup. No result if there's no connection." },
  { value: "offline", label: "Offline only", desc: "Always use the bundled dataset. No network calls." },
];

function SettingsModal({ mode, onModeChange, appSettings, onSettingsChange, onClose }) {
  const seedOnStartup = appSettings?.seed_on_startup === "true";
  const geocodeMode = appSettings?.geocode_mode || "auto";
  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/40">
      <div className="w-[420px] max-w-[90vw] rounded-lg bg-white dark:bg-gray-800 shadow-xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">Settings</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">✕</button>
        </div>

        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
          Interface Mode
        </div>

        <label className="mb-2 flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 dark:border-gray-700 p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50">
          <input
            type="radio"
            name="mode"
            checked={mode === "simplified"}
            onChange={() => onModeChange("simplified")}
            className="mt-1"
          />
          <div>
            <div className="text-sm font-medium text-gray-800 dark:text-gray-100">Simplified</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              Guided step-by-step workflow. Best for first-time use.
            </div>
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 dark:border-gray-700 p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50">
          <input
            type="radio"
            name="mode"
            checked={mode === "advanced"}
            onChange={() => onModeChange("advanced")}
            className="mt-1"
          />
          <div>
            <div className="text-sm font-medium text-gray-800 dark:text-gray-100">Advanced</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              All sections visible at once. Best for experienced users.
            </div>
          </div>
        </label>

        <div className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
          Startup
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 dark:border-gray-700 p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50">
          <input
            type="checkbox"
            checked={seedOnStartup}
            onChange={(e) => onSettingsChange && onSettingsChange({ seed_on_startup: e.target.checked ? "true" : "false" })}
            className="mt-1"
          />
          <div>
            <div className="text-sm font-medium text-gray-800 dark:text-gray-100">Load sample data on startup</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              Populates the dashboard with demo orders, vehicles, and depots when the backend starts, if the database is empty.
            </div>
          </div>
        </label>

        <div className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
          Location Lookup
        </div>

        {GEOCODE_MODES.map((m) => (
          <label
            key={m.value}
            className="mb-2 flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 dark:border-gray-700 p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50"
          >
            <input
              type="radio"
              name="geocodeMode"
              checked={geocodeMode === m.value}
              onChange={() => onSettingsChange && onSettingsChange({ geocode_mode: m.value })}
              className="mt-1"
            />
            <div>
              <div className="text-sm font-medium text-gray-800 dark:text-gray-100">{m.label}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">{m.desc}</div>
            </div>
          </label>
        ))}

        <div className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
          Developer
        </div>

        <button
          type="button"
          onClick={() => window.open("http://localhost:8000/docs", "_blank")}
          className="w-full rounded-lg border border-gray-200 dark:border-gray-700 p-3 text-left text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700/50"
        >
          Open API Docs ↗
          <div className="mt-0.5 text-xs font-normal text-gray-500 dark:text-gray-400">
            http://localhost:8000/docs
          </div>
        </button>
      </div>
    </div>
  );
}

export default SettingsModal;
