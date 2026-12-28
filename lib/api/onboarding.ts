import apiClient from "./client";

export type OnboardingStep = "verify" | "organisation" | "choose" | "done";

export interface Onboarding {
  step: OnboardingStep;
  email: string;
  trial: {
    started_at: string;
    ends_at: string;
    active: boolean;
    vehicle_limit: number | null;
    /** A plan is paid for and starts when the trial ends. */
    scheduled?: boolean;
  } | null;
  /** Vehicles can only be activated up to the places bought (new sign-ups). */
  places_limited?: boolean;
}

/** Null while the new sign-up is switched off: the API answers 404. */
export const getOnboarding = async (): Promise<Onboarding | null> => {
  try {
    const response = await apiClient.get<{ data: Onboarding }>("/onboarding/status");
    return response.data.data;
  } catch (error) {
    if ((error as { response?: { status?: number } }).response?.status === 404) return null;
    throw error;
  }
};

export interface OrganisationDetails {
  name: string;
  industry?: string;
  business_contact_name: string;
  business_email: string;
  business_phone: string;
  billing_contact_name: string;
  billing_contact_email: string;
  billing_contact_phone: string;
  address: { street: string; city: string; state: string; country: string };
}

export const createOrganisation = async (details: OrganisationDetails) => {
  const response = await apiClient.post("/onboarding/organization", details);
  return response.data;
};

export const startFreeTrial = async () => {
  const response = await apiClient.post("/onboarding/trial");
  return response.data;
};
