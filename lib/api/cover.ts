import apiClient from "./client";

export interface CoverVehicle {
  id: string;
  name: string;
  cover: "prepaid" | "uncovered" | "trial";
}

export interface LateRenewal {
  state: "grace" | "lapsed";
  due_on: string;
  /** First day on which cover stops if still unpaid. */
  lapses_on: string;
  vehicle_places: number;
}

export interface VehicleCover {
  places: { paid: number; used: number };
  /** Active vehicles only. */
  vehicles: CoverVehicle[];
  late: LateRenewal[];
}

export const getVehicleCover = async () => {
  const response = await apiClient.get<{ data: VehicleCover }>("/vehicle-cover");
  return response.data.data;
};

export const moveVehiclePlace = async (from: string, to: string) => {
  await apiClient.post("/vehicle-cover/move", { from, to });
};
