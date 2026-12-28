import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CheckoutPage from "@/app/checkout/page";
import { createOrder, getOrderStatus } from "@/lib/api/checkout";
import { openPayment } from "@/lib/paystack";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/lib/api/onboarding", () => ({ getOnboarding: vi.fn().mockResolvedValue({ step: "choose", trial: null }) }));
vi.mock("@/lib/api/billing", () => ({
  getSubscriptionPlans: vi.fn().mockResolvedValue({
    data: [
      { id: 2, attributes: { name: "Standard", vehicle_price_monthly: 7000 } },
      { id: 4, attributes: { name: "Enterprise", has_custom_pricing: true } },
    ],
  }),
}));
vi.mock("@/lib/api/checkout", () => ({
  getQuote: vi.fn().mockResolvedValue({
    currency: "NGN", unit_price_minor: 700000, vehicle_count: 1, subtotal_minor: 700000,
    discount_minor: 0, tax_rate_bps: 750, tax_minor: 52500, total_minor: 752500,
  }),
  createOrder: vi.fn().mockResolvedValue({ reference: "BG1-x", access_code: "code_1", total_minor: 752500, currency: "NGN" }),
  getOrderStatus: vi.fn(),
}));
vi.mock("@/lib/paystack", () => ({ openPayment: vi.fn().mockResolvedValue(undefined) }));

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CheckoutPage />
    </QueryClientProvider>,
  );

async function buy() {
  show();
  fireEvent.click(await screen.findByRole("radio"));
  fireEvent.click(screen.getByRole("checkbox"));
  const pay = await screen.findByRole("button", { name: /Pay .*7,525\.00/ });
  await waitFor(() => expect(pay).toBeEnabled());
  fireEvent.click(pay);
}

describe("checkout", () => {
  beforeEach(() => vi.mocked(createOrder).mockClear());

  it("opens the popup for the server's order and waits for the server to confirm", async () => {
    vi.mocked(getOrderStatus).mockResolvedValue({ reference: "BG1-x", status: "pending", cover: null, starts_on: null });
    await buy();

    await waitFor(() => expect(openPayment).toHaveBeenCalledWith("code_1", expect.any(Function)));
    expect(createOrder).toHaveBeenCalledWith(2, "monthly", 1);
    expect(screen.getByText("Confirming your payment")).toBeInTheDocument();
    expect(screen.queryByText("Payment received")).not.toBeInTheDocument();
  });

  it("says when a plan bought during a trial starts", async () => {
    vi.mocked(getOrderStatus).mockResolvedValue({ reference: "BG1-x", status: "paid", cover: "scheduled", starts_on: "2027-01-15" });
    await buy();

    expect(await screen.findByText(/starts on 2027-01-15/)).toBeInTheDocument();
  });
});
