"use client";

import type { VehicleMapEntry } from "@/lib/api/vehicles";
import { memo } from "react";
import { cn } from "@/lib/utils";
import { formatFuelLevel } from "@/lib/fuel-format";
import { VEHICLE_STATUS, resolveStatusKey } from "@/lib/vehicleStatus";
import { ConnectivityBadge } from "@/components/connectivity/ConnectivityBadge";
import { describeConnectivityShort } from "@/lib/connectivity";
import { getVehicleTypeIcon } from "../utils";
import { useRelativeTime } from "@/hooks/useRelativeTime";

interface VehicleListItemProps {
  vehicle: VehicleMapEntry;
  loc: any;
  isSelected: boolean;
  onSelect: () => void;
  hasActiveAlarm?: boolean;
}

function VehicleListItemImpl({
  vehicle,
  loc,
  isSelected,
  onSelect,
  hasActiveAlarm = false,
}: VehicleListItemProps) {
  const statusKey = resolveStatusKey(
    { status: loc?.status, is_online: loc?.is_online, speed: loc?.speed, connectivity: loc?.connectivity_state },
    hasActiveAlarm,
  );
  const statusCfg = VEHICLE_STATUS[statusKey];
  const TypeIcon = getVehicleTypeIcon(undefined);
  const lastUpdate = useRelativeTime(loc?.lastPacket || loc?.lastUpdate);
  const fuelPct = loc?.fuel ?? loc?.fuel_level_percent ?? null;
  const fuelL = loc?.fuel_liters ?? loc?.fuel_level_liters ?? null;
  const fuelText = formatFuelLevel(fuelPct, fuelL, loc?.fuel_basis);

  return (
    <div
      onClick={onSelect}
      role="button"
      tabIndex={0}
      aria-label={`${vehicle.attributes.registration_number}, ${statusCfg.label}, ${loc?.speed ?? 0} km/h`}
      aria-pressed={isSelected}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        "group flex items-center gap-3 px-3 py-2.5 border-b border-slate-100 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset",
        isSelected ? "bg-blue-50" : "hover:bg-slate-50",
      )}
    >
      <div className="h-9 w-9 rounded-md shrink-0 flex items-center justify-center bg-slate-100 text-slate-400">
        <TypeIcon className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold text-slate-900 truncate uppercase">
            {vehicle.attributes.registration_number}
          </h4>
          <span className={cn("text-[11px] font-semibold shrink-0", statusCfg.text)}>{statusCfg.label}</span>
        </div>
        <div className="flex items-center justify-between gap-2 mt-0.5">
          <p className="text-[11px] text-slate-400 truncate">
            {vehicle.attributes.model}
          </p>
          <span className="text-[11px] text-slate-400 shrink-0">
            {loc?.speed ?? 0} km/h
          </span>
        </div>

        {loc?.connectivity && loc.connectivity.state !== "online" && (
          <div className="mt-1 flex flex-col gap-0.5">
            <ConnectivityBadge connectivity={loc.connectivity} />
            <span className="text-[10px] text-slate-500 truncate">
              {describeConnectivityShort(loc.connectivity)}
            </span>
          </div>
        )}

        {fuelPct != null ? (
          <div className="flex items-center justify-between mt-1">
            <div className="flex items-center gap-1.5">
              <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    fuelPct < 20 ? "bg-rose-500" : fuelPct < 40 ? "bg-amber-500" : "bg-emerald-500",
                  )}
                  style={{ width: `${fuelPct}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-slate-500">{fuelText}</span>
            </div>
            <p className="text-[10px] text-slate-300">{lastUpdate}</p>
          </div>
        ) : fuelText != null ? (
          // A tank reported in litres with no percentage: show the litres, no bar to fill.
          <div className="flex items-center justify-between mt-1">
            <span className="text-[10px] font-bold text-slate-500">{fuelText}</span>
            <p className="text-[10px] text-slate-300">{lastUpdate}</p>
          </div>
        ) : (
          <p className="text-[10px] text-slate-300 mt-0.5">{lastUpdate}</p>
        )}
      </div>
    </div>
  );
}

/**
 * A row re-renders only when its own vehicle, location, selection or alarm changes. The list
 * rebuilds on every packet from any vehicle, but a location update replaces only that vehicle's
 * entry, so the other rows keep the same objects. onSelect is left out of the comparison on
 * purpose: it is a fresh closure on every render of the list, and what it does depends on
 * isSelected, which is compared.
 */
export const VehicleListItem = memo(
  VehicleListItemImpl,
  (a, b) => a.vehicle === b.vehicle && a.loc === b.loc && a.isSelected === b.isSelected && a.hasActiveAlarm === b.hasActiveAlarm,
);
