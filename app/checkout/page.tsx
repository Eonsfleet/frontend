"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createOrder, getOrderStatus, getQuote, type Cycle, type Order } from "@/lib/api/checkout";
import { getSubscriptionPlans } from "@/lib/api/billing";
import { getOnboarding } from "@/lib/api/onboarding";
import { openPayment } from "@/lib/paystack";
import { extractApiError } from "@/lib/utils";

const CYCLES: [Cycle, string][] = [
  ["monthly", "Monthly"],
  ["quarterly", "Quarterly (3% off)"],
  ["yearly", "Yearly (5% off)"],
];

const WEBSITE = process.env.NEXT_PUBLIC_WEBSITE_URL || "https://www.eonsfleet.io";

const BUTTON =
  "flex h-11 w-full items-center justify-center rounded-md bg-blue-600 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50";

const money = (minor: number, currency = "NGN") =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency }).format(minor / 100);

export default function CheckoutPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [planId, setPlanId] = useState<number | null>(null);
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const [vehicles, setVehicles] = useState("1");
  const [accepted, setAccepted] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [closed, setClosed] = useState(false);

  const onboarding = useQuery({ queryKey: ["onboarding"], queryFn: getOnboarding });
  // Null means the new sign-up is switched off: buying stays where it was.
  const off = onboarding.data === null;
  useEffect(() => {
    if (off) router.replace("/subscription");
  }, [off, router]);

  const plans = useQuery({ queryKey: ["plans", "checkout"], queryFn: getSubscriptionPlans });
  const sold = (plans.data?.data ?? []).filter(
    (plan) => !plan.attributes.has_custom_pricing && !!plan.attributes.vehicle_price_monthly,
  );
  const plan = sold.find((p) => p.id === planId) ?? null;
  const quantity = Number(vehicles);
  const validQuantity = Number.isInteger(quantity) && quantity >= 1 && quantity <= 10000;

  const quote = useQuery({
    queryKey: ["quote", planId, cycle, quantity],
    queryFn: () => getQuote(planId as number, cycle, quantity),
    enabled: !!plan && validQuantity,
  });

  const status = useQuery({
    queryKey: ["order", order?.reference],
    queryFn: () => getOrderStatus(order!.reference),
    enabled: !!order,
    refetchInterval: (query) => (query.state.data && query.state.data.status !== "pending" ? false : 5000),
  });
  const paid = status.data?.status === "paid";
  useEffect(() => {
    if (paid) {
      queryClient.invalidateQueries({ queryKey: ["onboarding"] });
      queryClient.invalidateQueries({ queryKey: ["subscription"] });
    }
  }, [paid, queryClient]);

  const open = async (next: Order) => {
    setClosed(false);
    try {
      await openPayment(next.access_code, () => setClosed(true));
    } catch (error) {
      setClosed(true);
      toast.error((error as Error).message);
    }
  };

  const pay = useMutation({
    mutationFn: () => createOrder(planId as number, cycle, quantity),
    onSuccess: (next) => {
      setOrder(next);
      void open(next);
    },
    onError: (error) => toast.error(extractApiError(error, "We couldn't start the payment")),
  });

  if (onboarding.isLoading || off) return null;

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-lg space-y-6 rounded-2xl border bg-white p-8 shadow-sm">
        {order ? (
          <div role="status" className="space-y-4 text-center">
            {paid ? (
              <>
                <h1 className="text-2xl font-bold text-slate-900">Payment received</h1>
                <p className="text-sm text-slate-600">
                  {status.data?.cover === "scheduled"
                    ? `Your plan starts on ${status.data.starts_on}, when your free trial ends. You keep the trial until then.`
                    : "Your plan is active now."}
                </p>
                <Link href="/dashboard" className={BUTTON}>Go to dashboard</Link>
              </>
            ) : status.data?.status === "held" ? (
              <>
                <h1 className="text-2xl font-bold text-slate-900">We have your payment</h1>
                <p className="text-sm text-slate-600">
                  It was for an order you had replaced, so our finance team will check it. Please contact support.
                </p>
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold text-slate-900">
                  {status.data?.status === "failed" ? "The payment failed" : closed ? "Payment not completed" : "Confirming your payment"}
                </h1>
                <p className="text-sm text-slate-600">
                  {money(order.total_minor, order.currency)}. Your order is kept, and nothing is active until the payment is confirmed.
                </p>
                <button type="button" onClick={() => open(order)} className={BUTTON}>Pay again</button>
                <button type="button" onClick={() => setOrder(null)} className="text-sm font-medium text-blue-600">
                  Change my order
                </button>
              </>
            )}
          </div>
        ) : (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              pay.mutate();
            }}
          >
            <h1 className="text-2xl font-bold text-slate-900">Choose a plan</h1>
            {onboarding.data?.trial?.active && (
              <p className="rounded-md bg-blue-50 p-3 text-sm text-blue-800">
                You are on a free trial. A plan bought now starts when the trial ends.
              </p>
            )}
            {plans.isError && (
              <p className="text-sm text-red-600">
                We couldn&apos;t load the plans. <button type="button" className="underline" onClick={() => plans.refetch()}>Try again</button>
              </p>
            )}
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-slate-700">Plan</legend>
              {sold.map((p) => (
                <label key={p.id} className="flex cursor-pointer items-center justify-between rounded-md border p-3 text-sm has-[:checked]:border-blue-600">
                  <span className="flex items-center gap-2">
                    <input type="radio" name="plan" checked={planId === p.id} onChange={() => setPlanId(p.id)} />
                    {p.attributes.name}
                  </span>
                  <span className="text-slate-500">{money(p.attributes.vehicle_price_monthly! * 100)} per vehicle a month</span>
                </label>
              ))}
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1 text-sm font-medium text-slate-700">
                <span>Billing</span>
                <select value={cycle} onChange={(e) => setCycle(e.target.value as Cycle)} className="h-10 w-full rounded-md border border-slate-300 px-2 font-normal">
                  {CYCLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-sm font-medium text-slate-700">
                <span>Vehicles</span>
                <input type="number" min={1} max={10000} value={vehicles} onChange={(e) => setVehicles(e.target.value)} className="h-10 w-full rounded-md border border-slate-300 px-3 font-normal" />
              </label>
            </div>
            {quote.data && validQuantity && (
              <dl className="space-y-1 rounded-md bg-slate-50 p-3 text-sm">
                {[
                  [`${quote.data.vehicle_count} x ${money(quote.data.unit_price_minor, quote.data.currency)}`, quote.data.subtotal_minor],
                  ...(quote.data.discount_minor ? [["Discount", -quote.data.discount_minor]] : []),
                  [`VAT ${quote.data.tax_rate_bps / 100}%`, quote.data.tax_minor],
                ].map(([label, value]) => (
                  <div key={String(label)} className="flex justify-between">
                    <dt className="text-slate-500">{label}</dt>
                    <dd>{money(Number(value), quote.data.currency)}</dd>
                  </div>
                ))}
                <div className="flex justify-between border-t pt-1 font-semibold">
                  <dt>Total</dt>
                  <dd>{money(quote.data.total_minor, quote.data.currency)}</dd>
                </div>
              </dl>
            )}
            <label className="flex items-start gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1" />
              <span>
                I accept the <a href={`${WEBSITE}/terms`} target="_blank" rel="noreferrer" className="text-blue-600 underline">terms of service</a>.
              </span>
            </label>
            <button type="submit" disabled={!plan || !validQuantity || !accepted || !quote.data || pay.isPending} className={BUTTON}>
              {pay.isPending ? "Starting..." : quote.data && plan ? `Pay ${money(quote.data.total_minor, quote.data.currency)}` : "Pay"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
