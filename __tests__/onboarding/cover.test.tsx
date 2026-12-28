import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import VehicleCoverCard from "@/components/onboarding/VehicleCoverCard";
import { getVehicleCover, moveVehiclePlace } from "@/lib/api/cover";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/api/cover", () => ({ getVehicleCover: vi.fn(), moveVehiclePlace: vi.fn() }));

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <VehicleCoverCard />
    </QueryClientProvider>,
  );

describe("vehicle cover", () => {
  it("warns of a late renewal and moves a place to an uncovered vehicle", async () => {
    vi.mocked(getVehicleCover).mockResolvedValue({
      places: { paid: 1, used: 1 },
      vehicles: [
        { id: "a", name: "Truck A", cover: "prepaid" },
        { id: "b", name: "Truck B", cover: "uncovered" },
      ],
      late: [{ state: "grace", due_on: "2027-02-01", lapses_on: "2027-02-05", vehicle_places: 1 }],
    });
    vi.mocked(moveVehiclePlace).mockResolvedValue(undefined);

    show();
    expect(await screen.findByRole("alert")).toHaveTextContent("Pay before 2027-02-05");
    fireEvent.change(screen.getByLabelText("Move from"), { target: { value: "a" } });
    fireEvent.change(screen.getByLabelText("Move to"), { target: { value: "b" } });
    fireEvent.click(screen.getByRole("button", { name: "Move place" }));

    await waitFor(() => expect(moveVehiclePlace).toHaveBeenCalledWith("a", "b"));
  });

  it("shows nothing when every vehicle is covered and nothing is late", async () => {
    vi.mocked(getVehicleCover).mockResolvedValue({ places: { paid: 1, used: 1 }, vehicles: [{ id: "a", name: "Truck A", cover: "prepaid" }], late: [] });
    const { container } = show();

    await waitFor(() => expect(getVehicleCover).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
