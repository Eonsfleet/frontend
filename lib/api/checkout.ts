import apiClient from "./client";

export type Cycle = "monthly" | "quarterly" | "yearly";

/** All amounts are in kobo and come from the server. */
export interface Quote {
  currency: string;
  unit_price_minor: number;
  vehicle_count: number;
  subtotal_minor: number;
  discount_minor: number;
  tax_rate_bps: number;
  tax_minor: number;
  total_minor: number;
}

export interface Order {
  reference: string;
  access_code: string;
  total_minor: number;
  currency: string;
}

export interface OrderStatus {
  reference: string;
  status: "pending" | "paid" | "failed" | "held";
  cover: "active" | "scheduled" | null;
  starts_on: string | null;
}

export const getQuote = async (plan_id: number, billing_cycle: Cycle, vehicle_count: number) => {
  const response = await apiClient.post<{ data: Quote }>("/subscriptions/pricing/calculate", {
    plan_id,
    billing_cycle,
    vehicle_count,
  });
  return response.data.data;
};

export const createOrder = async (plan_id: number, billing_cycle: Cycle, quantity: number) => {
  const response = await apiClient.post<{ data: Order }>("/checkout", {
    plan_id,
    billing_cycle,
    quantity,
    accept_terms: true,
  });
  return response.data.data;
};

/** The server asks Paystack while the order still looks unpaid. */
export const getOrderStatus = async (reference: string) => {
  const response = await apiClient.get<{ data: OrderStatus }>(`/checkout/${encodeURIComponent(reference)}`);
  return response.data.data;
};
