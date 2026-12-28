import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import ActivationButton from "@/components/onboarding/ActivationButton";
import { getOnboarding } from "@/lib/api/onboarding";
import { setVehicleActive } from "@/lib/api/vehicles";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/api/onboarding", () => ({ getOnboarding: vi.fn() }));
vi.mock("@/lib/api/vehicles", () => ({ setVehicleActive: vi.fn() }));

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ActivationButton vehicleId="v1" />
    </QueryClientProvider>,
  );

describe("activating a vehicle after buying places", () => {
  it("offers to add vehicles when every place is in use", async () => {
    vi.mocked(getOnboarding).mockResolvedValue({ step: "done", trial: null, places_limited: true } as never);
    const full = new AxiosError("full");
    full.response = { data: { errors: [{ code: "LIMIT_REACHED", detail: "All 2 places are in use." }] } } as never;
    vi.mocked(setVehicleActive).mockRejectedValue(full);

    show();
    fireEvent.click(await screen.findByRole("button", { name: "Activate" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("All 2 places are in use.", {
        action: expect.objectContaining({ label: "Add vehicles" }),
      }),
    );
  });

  it("is hidden for a customer with no limit", async () => {
    vi.mocked(getOnboarding).mockResolvedValue({ step: "done", trial: null } as never);
    show();

    await waitFor(() => expect(getOnboarding).toHaveBeenCalled());
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
