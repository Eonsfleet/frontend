import { create } from "zustand";
import type { DateRange } from "react-day-picker";

export type RouteHistoryPreset = "today" | "yesterday" | "7d" | "30d" | "custom";

/**
 * The current /tracking/history search (vehicle, date range, highlighted journey).
 * Kept outside the page component so opening a replay and coming back restores the
 * same search instead of resetting to "today". The journeys themselves stay in the
 * React Query cache under the same vehicle/range, so they reappear without a refetch.
 */
interface RouteHistoryState {
  vehicleId: string | null;
  preset: RouteHistoryPreset;
  custom: DateRange | undefined;
  selectedId: string | null;
  set: (patch: Partial<Omit<RouteHistoryState, "set">>) => void;
}

export const useRouteHistoryStore = create<RouteHistoryState>((set) => ({
  vehicleId: null,
  preset: "today",
  custom: undefined,
  selectedId: null,
  set: (patch) => set(patch),
}));
