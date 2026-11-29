"use client";

import type { VehicleMapEntry } from "@/lib/api/vehicles";
import { CONNECTIVITY_STYLE } from "@/lib/connectivity";
import { cn } from "@/lib/utils";
import { VEHICLE_STATUS, matchesStatusBucket, type StatusBucket } from "@/lib/vehicleStatus";

export type StatusFilter =
  | "all"
  | "moving"
  | "idle"
  | "parked"
  | "online"
  | "offline"
  | "signal_lost"
  | "dormant"
  | "alarm";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "moving", label: "Moving" },
  { key: "idle", label: "Idle" },
  { key: "parked", label: "Parked" },
  { key: "signal_lost", label: "Signal lost" },
  { key: "offline", label: "Offline" },
  { key: "dormant", label: "Dormant" },
  { key: "online", label: "Online" },
  { key: "alarm", label: "Alarm" },
] as const;

const ACTIVE_TEXT: Record<StatusFilter, string> = {
  moving: VEHICLE_STATUS.moving.text,
  idle: VEHICLE_STATUS.idle.text,
  parked: VEHICLE_STATUS.parked.text,
  offline: VEHICLE_STATUS.offline.text,
  signal_lost: CONNECTIVITY_STYLE.signal_lost.text,
  dormant: CONNECTIVITY_STYLE.dormant.text,
  alarm: VEHICLE_STATUS.alarm.text,
  online: "text-blue-600",
  all: "text-slate-900",
};

interface StatusFiltersProps {
  vehicles: VehicleMapEntry[];
  locations: Record<string, any>;
  alarmState?: Record<string, boolean>;
  statusFilter: StatusFilter;
  onStatusChange: (status: StatusFilter) => void;
}

export function StatusFilters({
  vehicles,
  locations,
  alarmState = {},
  statusFilter,
  onStatusChange,
}: StatusFiltersProps) {
  return (
    <div className="flex gap-4 overflow-x-auto no-scrollbar border-b border-slate-100">
      {FILTERS.map(({ key: s, label }) => {
        const count =
          s === "all"
            ? vehicles.length
            : vehicles.filter((v: VehicleMapEntry) => {
                const loc = locations[v.id];
                const isOnline = loc?.is_online ?? false;
                return matchesStatusBucket(
                  s as StatusBucket,
                  { status: loc?.status, is_online: isOnline, speed: loc?.speed, connectivity: loc?.connectivity_state },
                  alarmState[v.id] === true,
                );
              }).length;

        const isActive = statusFilter === s;

        return (
          <button
            key={s}
            onClick={() => onStatusChange(s)}
            className={cn(
              "shrink-0 pb-2 pt-1 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors",
              ACTIVE_TEXT[s],
              isActive ? "border-current" : "border-transparent opacity-60 hover:opacity-100",
            )}
          >
            {label} {count}
          </button>
        );
      })}
    </div>
  );
}
