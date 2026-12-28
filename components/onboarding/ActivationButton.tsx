"use client";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getOnboarding } from "@/lib/api/onboarding";
import { setVehicleActive } from "@/lib/api/vehicles";
import { extractApiError } from "@/lib/utils";

/** Shown where the number of active vehicles is limited: on a trial, or to the places bought. */
export default function ActivationButton({ vehicleId, activatedAt }: { vehicleId: string; activatedAt?: string | null }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { data: onboarding } = useQuery({ queryKey: ["onboarding"], queryFn: getOnboarding, retry: false });
  const active = Boolean(activatedAt);

  const { mutate, isPending } = useMutation({
    mutationFn: () => setVehicleActive(vehicleId, !active),
    onSuccess: () => {
      toast.success(active ? "Vehicle deactivated" : "Vehicle activated");
      queryClient.invalidateQueries({ queryKey: ["vehicle", vehicleId] });
    },
    onError: (error: unknown) => {
      const full = axios.isAxiosError(error) && error.response?.data?.errors?.[0]?.code === "LIMIT_REACHED";
      toast.error(
        extractApiError(error, "That didn't work"),
        full ? { action: { label: "Add vehicles", onClick: () => router.push("/checkout") } } : undefined,
      );
    },
  });

  if (!onboarding?.trial?.active && !onboarding?.places_limited) return null;

  return (
    <Button variant="outline" disabled={isPending} onClick={() => mutate()}>
      {active ? "Deactivate" : "Activate"}
    </Button>
  );
}
