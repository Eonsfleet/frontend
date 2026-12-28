"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createOrganisation, getOnboarding, startFreeTrial, type OrganisationDetails } from "@/lib/api/onboarding";
import { requestPasswordReset, verifyOtp } from "@/lib/api/auth";
import { getUser } from "@/lib/api/users";
import { extractApiError } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

/** The profile saved at sign-in has no organisation or role yet. */
async function reloadProfile() {
  const { user } = useAuthStore.getState();
  if (!user) return;
  const fresh = await getUser(user.id);
  useAuthStore.setState({ user: fresh, organization: fresh.relationships?.organization ?? null });
}

const FIELDS = [
  ["name", "Organisation name", "text"],
  ["industry", "Industry (optional)", "text"],
  ["business_contact_name", "Business contact name", "text"],
  ["business_email", "Business email", "email"],
  ["business_phone", "Business phone", "tel"],
  ["billing_contact_name", "Billing contact name", "text"],
  ["billing_contact_email", "Billing contact email", "email"],
  ["billing_contact_phone", "Billing contact phone", "tel"],
  ["street", "Street address", "text"],
  ["city", "City", "text"],
  ["state", "State", "text"],
  ["country", "Country", "text"],
] as const;

const BUTTON =
  "flex h-11 w-full items-center justify-center rounded-md bg-blue-600 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50";

export default function OnboardingPage() {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["onboarding"],
    queryFn: getOnboarding,
  });
  const [values, setValues] = useState<Record<string, string>>({ country: "Nigeria" });

  const finished = !isLoading && !isError && (data === null || data?.step === "done");
  useEffect(() => {
    if (finished) router.replace("/dashboard");
  }, [finished, router]);

  const fail = (fallback: string) => (error: unknown) => toast.error(extractApiError(error, fallback));

  const organisation = useMutation({
    mutationFn: createOrganisation,
    onSuccess: async () => {
      await reloadProfile();
      await refetch();
    },
    onError: fail("We couldn't save your organisation"),
  });
  const trial = useMutation({
    mutationFn: startFreeTrial,
    onSuccess: () => refetch(),
    onError: fail("We couldn't start your trial"),
  });
  // The code is entered here: a signed-in customer cannot open the public code page.
  const [otp, setOtp] = useState("");
  const code = useMutation({
    mutationFn: requestPasswordReset,
    onSuccess: () => toast.success("We sent you a code"),
    onError: fail("We couldn't send a code"),
  });
  const verify = useMutation({
    mutationFn: verifyOtp,
    onSuccess: () => refetch(),
    onError: fail("That code didn't work"),
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const { street, city, state, country, ...rest } = values;
    organisation.mutate({ ...rest, address: { street, city, state, country } } as OrganisationDetails);
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-lg space-y-6 rounded-2xl border bg-white p-8 shadow-sm">
        {isError && (
          <div className="space-y-4 text-center">
            <p className="text-sm text-slate-600">We couldn&apos;t load your account.</p>
            <button type="button" onClick={() => refetch()} className={BUTTON}>Try again</button>
          </div>
        )}

        {data?.step === "verify" && (
          <form
            className="space-y-4 text-center"
            onSubmit={(e) => {
              e.preventDefault();
              verify.mutate({ email: data.email, code: otp, type: "register" });
            }}
          >
            <h1 className="text-2xl font-bold text-slate-900">Verify your email</h1>
            <p className="text-sm text-slate-500">Enter the 6-digit code we emailed to {data.email}.</p>
            <input
              aria-label="Verification code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              className="h-12 w-full rounded-md border border-slate-300 text-center text-xl tracking-[0.5em]"
            />
            <button type="submit" disabled={verify.isPending || otp.length !== 6} className={BUTTON}>
              {verify.isPending ? "Verifying..." : "Verify"}
            </button>
            <button type="button" disabled={code.isPending} className="text-sm font-medium text-blue-600"
              onClick={() => code.mutate({ email: data.email, type: "register" })}>
              Send a new code
            </button>
          </form>
        )}

        {data?.step === "organisation" && (
          <form onSubmit={submit} className="space-y-4">
            <h1 className="text-2xl font-bold text-slate-900">Your organisation</h1>
            <div className="grid gap-4 sm:grid-cols-2">
              {FIELDS.map(([key, label, type]) => (
                <label key={key} className="space-y-1 text-sm font-medium text-slate-700">
                  <span>{label}</span>
                  <input
                    type={type}
                    required={key !== "industry"}
                    value={values[key] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                    className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm font-normal"
                  />
                </label>
              ))}
            </div>
            <button type="submit" disabled={organisation.isPending} className={BUTTON}>
              {organisation.isPending ? "Saving..." : "Continue"}
            </button>
          </form>
        )}

        {data?.step === "choose" && (
          <div className="space-y-4 text-center">
            <h1 className="text-2xl font-bold text-slate-900">Start your free trial</h1>
            <p className="text-sm text-slate-500">
              14 days of Professional features with up to 5 active vehicles. No card needed, and nothing is charged when it ends.
            </p>
            <button type="button" disabled={trial.isPending} onClick={() => trial.mutate()} className={BUTTON}>
              {trial.isPending ? "Starting..." : "Start free trial"}
            </button>
            <Link href="/checkout" className="block text-sm font-medium text-blue-600">Or buy a plan now</Link>
          </div>
        )}
      </div>
    </main>
  );
}
