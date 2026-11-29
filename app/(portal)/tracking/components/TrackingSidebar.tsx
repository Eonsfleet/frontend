"use client";

import { useRef, useState, useMemo } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  Navigation,
  Search,
  ChevronRight,
  ChevronLeft,
  SlidersHorizontal,
  RefreshCw,
  ChevronDown,
} from "lucide-react";
import type { VehicleMapEntry } from "@/lib/api/vehicles";
import { cn } from "@/lib/utils";
import type { StatusFilter } from "./StatusFilters";
import { VehicleListItem } from "./VehicleListItem";
import { TripListItem } from "./TripListItem";
import { AssetCardSkeleton } from "./AssetCardSkeleton";
import { VIRTUALIZE_LIST_THRESHOLD } from "@/lib/config";
import { useTrackingUiStore } from "@/store/trackingUiStore";
import { matchesStatusBucket } from "@/lib/vehicleStatus";
import type { Cluster, Geofence } from "@/types";
import { ActiveFilterChips } from "./ActiveFilterChips";
import type { FilterState } from "./FilterPanelDrawer";

interface TrackingSidebarProps {
  viewMode: "all" | "focused";
  vehicles: VehicleMapEntry[];
  /** Every active filter applied EXCEPT status — what the summary cards count against. */
  cardScopedVehicles: VehicleMapEntry[];
  filteredVehicles: VehicleMapEntry[];
  locations: Record<string, any>;
  selectedVehicleId: string | null;
  setSelectedVehicleId: (id: string | null) => void;
  isLoadingVehicles: boolean;
  statusFilter: StatusFilter;
  setStatusFilter: (filter: StatusFilter) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  ongoingTripsCount: number;
  ongoingTripsData: any[];
  onReplayVehicle: (vehicleId: string, tripId: string | null) => void;
  isLoadingTrips: boolean;
  alarmState?: Record<string, boolean>;
  isFilterActive: boolean;
  onOpenFilterDrawer: () => void;
  onRefresh: () => void;
  viewType: "listing" | "cluster";
  clusters: Cluster[];
  geofences: Geofence[];
  filters: FilterState;
  onApplyFilters: (filters: FilterState) => void;
  onResetFilters: () => void;
}

export function TrackingSidebar({
  viewMode,
  vehicles,
  cardScopedVehicles,
  filteredVehicles,
  locations,
  selectedVehicleId,
  setSelectedVehicleId,
  isLoadingVehicles,
  statusFilter,
  setStatusFilter,
  searchQuery,
  setSearchQuery,
  ongoingTripsCount,
  ongoingTripsData,
  onReplayVehicle,
  isLoadingTrips,
  alarmState = {},
  isFilterActive,
  onOpenFilterDrawer,
  onRefresh,
  viewType,
  clusters,
  geofences,
  filters,
  onApplyFilters,
  onResetFilters,
}: TrackingSidebarProps) {
  const [expandedClusters, setExpandedClusters] = useState<
    Record<string, boolean>
  >({});
  const listParentRef = useRef<HTMLDivElement>(null);
  const shouldVirtualize =
    filteredVehicles.length > VIRTUALIZE_LIST_THRESHOLD &&
    viewType !== "cluster";
  const { isAssetListCollapsed, toggleAssetList } = useTrackingUiStore();

  const virtualizer = useVirtualizer({
    count: filteredVehicles.length,
    getScrollElement: () => listParentRef.current,
    estimateSize: () => 92,
    overscan: 8,
    enabled: shouldVirtualize,
  });

  const renderCard = (v: VehicleMapEntry) => (
    <VehicleListItem
      key={v.id}
      vehicle={v}
      loc={locations[v.id]}
      isSelected={String(selectedVehicleId) === String(v.id)}
      hasActiveAlarm={alarmState[v.id] === true}
      onSelect={() => {
        const isSelected = String(selectedVehicleId) === String(v.id);
        setSelectedVehicleId(isSelected ? null : v.id);
      }}
    />
  );

  const toggleCluster = (clusterId: string) => {
    setExpandedClusters((prev) => ({
      ...prev,
      [clusterId]: prev[clusterId] === false,
    }));
  };

  const groupedClusters = useMemo(() => {
    if (viewType !== "cluster") return [];

    const map: Record<string, VehicleMapEntry[]> = {};
    const clusterMap = new Map<string, string>();
    clusters.forEach((c) => {
      clusterMap.set(String(c.id), c.attributes?.name || `Cluster ${c.id}`);
    });

    filteredVehicles.forEach((v) => {
      const cId =
        v.attributes.cluster_id != null
          ? String(v.attributes.cluster_id)
          : "unassigned";
      if (!map[cId]) {
        map[cId] = [];
      }
      map[cId].push(v);
    });

    return Object.keys(map)
      .map((cId) => ({
        id: cId,
        name:
          cId === "unassigned"
            ? "Unassigned"
            : clusterMap.get(cId) || `Cluster ${cId}`,
        vehicles: map[cId],
      }))
      .sort((a, b) => {
        if (a.id === "unassigned") return 1;
        if (b.id === "unassigned") return -1;
        return b.vehicles.length - a.vehicles.length;
      });
  }, [filteredVehicles, clusters, viewType]);

  // Totals scoped to every active filter EXCEPT status (cardScopedVehicles),
  // so clicking one status card doesn't collapse the others to zero — they
  // stay comparable, while cluster/geofence/fuel/etc. filters still narrow
  // the numbers as expected. Connectivity (online/offline) and movement
  // (moving/stopped-parked) are independent dimensions — a vehicle
  // contributes to exactly one bucket in each row, never both counted
  // against a single combined status.
  const fleetSummary = useMemo(() => {
    let online = 0;
    let offline = 0;
    let signalLost = 0;
    let moving = 0;
    let stopped = 0;
    let alarm = 0;

    for (const v of cardScopedVehicles) {
      const loc = locations[v.id];
      const input = {
        status: loc?.status,
        is_online: loc?.is_online ?? false,
        speed: loc?.speed,
        connectivity: loc?.connectivity_state,
      };
      const hasAlarm = alarmState[v.id] === true;
      if (hasAlarm) alarm++;
      // Online includes delayed. Signal lost is its own bucket; dormant and
      // not-yet-connected trackers are neither online nor an offline incident.
      if (matchesStatusBucket("online", input, hasAlarm)) online++;
      else if (matchesStatusBucket("signal_lost", input, hasAlarm)) signalLost++;
      else if (loc?.connectivity_state) {
        if (loc.connectivity_state === "offline") offline++;
      } else offline++;
      if (matchesStatusBucket("moving", input, hasAlarm)) moving++;
      else if (matchesStatusBucket("parked", input, hasAlarm)) stopped++;
    }
    return {
      total: cardScopedVehicles.length,
      online,
      offline,
      signalLost,
      moving,
      stopped,
      alarm,
    };
  }, [cardScopedVehicles, locations, alarmState]);

  if (isAssetListCollapsed) {
    return (
      <div className="hidden lg:block relative h-full pointer-events-none">
        <button
          onClick={toggleAssetList}
          aria-label="Expand asset list"
          className="pointer-events-auto absolute left-0 top-2 z-500 h-12 w-8 rounded-r-2xl bg-white border border-slate-200 shadow-lg flex items-center justify-center text-slate-400 hover:text-blue-600 transition-colors"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col bg-white overflow-hidden">
      <div className="p-4 border-b border-slate-100 shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-bold text-slate-900">
              {viewMode === "all" ? "Assets" : "Active Trips"}
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              ({viewMode === "all" ? vehicles.length : ongoingTripsCount})
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onOpenFilterDrawer}
              aria-label="Filter assets"
              className={cn(
                "h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors",
                isFilterActive && "bg-blue-50 text-blue-600 hover:bg-blue-100",
              )}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
            <button
              onClick={onRefresh}
              aria-label="Re-sync fleet data"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              onClick={toggleAssetList}
              aria-label="Collapse asset list"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder={viewMode === "all" ? "Search vehicle" : "Search trips"}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-700 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {viewMode === "all" && (
          <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-hide -mx-4 px-4 pb-0.5">
            {(
              [
                {
                  key: "all",
                  label: "Total",
                  value: fleetSummary.total,
                  tint: "bg-slate-50",
                  text: "text-slate-900",
                  labelText: "text-slate-400",
                },
                {
                  key: "online",
                  label: "Online",
                  value: fleetSummary.online,
                  tint: "bg-emerald-50",
                  text: "text-emerald-600",
                  labelText: "text-emerald-500",
                },
                {
                  key: "signal_lost",
                  label: "Signal lost",
                  value: fleetSummary.signalLost,
                  tint: "bg-amber-50",
                  text: "text-amber-600",
                  labelText: "text-amber-500",
                },
                {
                  key: "offline",
                  label: "Offline",
                  value: fleetSummary.offline,
                  tint: "bg-red-50",
                  text: "text-red-600",
                  labelText: "text-red-500",
                },
                {
                  key: "moving",
                  label: "Moving",
                  value: fleetSummary.moving,
                  tint: "bg-amber-50",
                  text: "text-amber-600",
                  labelText: "text-amber-500",
                },
                {
                  key: "parked",
                  label: "Stopped",
                  value: fleetSummary.stopped,
                  tint: "bg-slate-100",
                  text: "text-slate-700",
                  labelText: "text-slate-500",
                },
                {
                  key: "alarm",
                  label: "Alarm",
                  value: fleetSummary.alarm,
                  tint: "bg-purple-50",
                  text: "text-purple-600",
                  labelText: "text-purple-500",
                },
              ] as const
            ).map((card) => {
              const isActive = statusFilter === card.key;
              return (
                <button
                  key={card.key}
                  onClick={() => setStatusFilter(isActive ? "all" : card.key)}
                  className={cn(
                    "shrink-0 rounded-lg px-3 py-1.5 text-center transition-all min-w-[62px] border",
                    card.tint,
                    isActive
                      ? "border-blue-400"
                      : "border-transparent hover:opacity-80",
                  )}
                >
                  <p
                    className={cn("text-xs font-black tabular-nums", card.text)}
                  >
                    {card.value}
                  </p>
                  <p
                    className={cn(
                      "text-[8px] font-bold uppercase tracking-wider",
                      card.labelText,
                    )}
                  >
                    {card.label}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {viewMode === "all" && filteredVehicles.length !== vehicles.length && (
          <p className="mt-2 text-[11px] font-semibold text-slate-500">
            Showing{" "}
            <span className="text-slate-900">{filteredVehicles.length}</span> of{" "}
            <span className="text-slate-900">{vehicles.length}</span> assets
          </p>
        )}
      </div>

      {viewMode === "all" && (
        <ActiveFilterChips
          filters={filters}
          clusters={clusters}
          geofences={geofences}
          onApplyFilters={onApplyFilters}
          onResetFilters={onResetFilters}
        />
      )}

      <div className="flex-1 overflow-hidden flex flex-col">
        {viewMode === "all" ? (
          <>
            {isLoadingVehicles ? (
              <div className="flex-1 overflow-y-auto no-scrollbar">
                {Array.from({ length: 8 }).map((_, i) => (
                  <AssetCardSkeleton key={i} />
                ))}
              </div>
            ) : filteredVehicles.length === 0 ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="p-8 text-center">
                  <Navigation className="h-8 w-8 text-slate-300 mx-auto mb-3" />
                  <p className="text-xs font-semibold text-slate-400">
                    {vehicles.length === 0
                      ? "No assets yet"
                      : "No assets match your filters"}
                  </p>
                </div>
              </div>
            ) : viewType === "cluster" ? (
              <div className="flex-1 overflow-y-auto no-scrollbar">
                {groupedClusters.map((cluster) => {
                  const isExpanded = expandedClusters[cluster.id] !== false;
                  return (
                    <div
                      key={cluster.id}
                      className="border-b border-slate-100 last:border-0"
                    >
                      {/* Cluster Header */}
                      <button
                        onClick={() => toggleCluster(cluster.id)}
                        className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800 uppercase">
                            {cluster.name}
                          </span>
                          <span className="text-[10px] font-black bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded-full">
                            {cluster.vehicles.length}
                          </span>
                        </div>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 text-slate-400 transition-transform duration-200",
                            isExpanded
                              ? "transform rotate-0"
                              : "transform -rotate-90",
                          )}
                        />
                      </button>

                      {/* Nested Vehicles */}
                      {isExpanded && (
                        <div className="bg-white">
                          {cluster.vehicles.map((v) => renderCard(v))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : shouldVirtualize ? (
              <div
                ref={listParentRef}
                className="flex-1 overflow-y-auto no-scrollbar"
              >
                <div
                  style={{
                    height: virtualizer.getTotalSize(),
                    position: "relative",
                  }}
                >
                  {virtualizer.getVirtualItems().map((virtualRow) => (
                    <div
                      key={filteredVehicles[virtualRow.index].id}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                    >
                      {renderCard(filteredVehicles[virtualRow.index])}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto no-scrollbar">
                {filteredVehicles.map(renderCard)}
              </div>
            )}
          </>
        ) : (
          <div className="flex-1 overflow-y-auto no-scrollbar">
            {isLoadingTrips ? (
              Array.from({ length: 6 }).map((_, i) => (
                <AssetCardSkeleton key={i} />
              ))
            ) : ongoingTripsData.length === 0 ? (
              <div className="p-8 text-center">
                <Navigation className="h-8 w-8 text-slate-300 mx-auto mb-3" />
                <p className="text-xs font-semibold text-slate-400">
                  No ongoing missions
                </p>
              </div>
            ) : (
              ongoingTripsData.map((trip) => (
                <TripListItem
                  key={trip.id}
                  trip={trip}
                  isSelected={
                    String(selectedVehicleId) === String(trip.vehicleId)
                  }
                  locations={locations}
                  onSelect={() => {
                    if (trip.vehicleId) {
                      setSelectedVehicleId(trip.vehicleId);
                      onReplayVehicle(trip.vehicleId, trip.id ?? null);
                    }
                  }}
                />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
