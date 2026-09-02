import React from "react";

function RouteVariantsModal({ orderVariants, onClose }) {
  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-lg bg-white dark:bg-gray-800 p-5 shadow-xl max-h-[80vh] overflow-y-auto">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">
            Arrival Time Options
          </h2>
          <button
            onClick={onClose}
            className="rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            ✕
          </button>
        </div>

        {orderVariants.length === 0 && (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            No orders with a desired arrival time in this plan.
          </p>
        )}

        <div className="flex flex-col gap-4">
          {orderVariants.map((ov) => (
            <div key={ov.order_id} className="rounded-lg border border-gray-200 dark:border-gray-700 p-3">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-200">
                Order #{ov.order_id}
                {ov.unserved && (
                  <span className="rounded bg-red-100 dark:bg-red-900/40 px-1.5 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-300">
                    Unserved in this plan
                  </span>
                )}
              </h3>
              {ov.variants.length === 0 && (
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  {ov.unserved
                    ? "No vehicle has capacity for this order at all."
                    : "No feasible variants found."}
                </p>
              )}
              <div className="flex flex-col gap-2">
                {ov.variants.map((v, i) => (
                  <div
                    key={`${ov.order_id}-${v.vehicle_id}-${i}`}
                    className="flex items-center justify-between gap-3 rounded border border-gray-100 dark:border-gray-600 px-2 py-1.5 text-xs"
                  >
                    <span className="font-medium text-gray-700 dark:text-gray-200">{v.vehicle_name}</span>
                    <span className="text-gray-500 dark:text-gray-400">Arrives {v.predicted_arrival}</span>
                    <span className="text-gray-500 dark:text-gray-400">±{v.target_diff_minutes}m</span>
                    {v.distance_delta === null ? (
                      <span className="text-gray-400 dark:text-gray-500">—</span>
                    ) : (
                      <span className={v.distance_delta > 0 ? "text-amber-500" : "text-green-500"}>
                        {v.distance_delta > 0 ? "+" : ""}{v.distance_delta} km
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default RouteVariantsModal;