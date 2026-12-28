"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getOnboarding } from "@/lib/api/onboarding";
import { setVehicleActive } from "@/lib/api/vehicles";
import { extractApiError } from "@/lib/utils";

/** Shown on a free trial only, where a limited number of vehicles can be active. */
export default function ActivationButton({ vehicleId, activatedAt }: { vehicleId: string; activatedAt?: string | null }) {
  const queryClient = useQueryClient();
  const { data: onboarding } = useQuery({ queryKey: ["onboarding"], queryFn: getOnboarding, retry: false });
  const active = Boolean(activatedAt);

  const { mutate, isPending } = useMutation({
    mutationFn: () => setVehicleActive(vehicleId, !active),
    onSuccess: () => {
      toast.success(active ? "Vehicle deactivated" : "Vehicle activated");
      queryClient.invalidateQueries({ queryKey: ["vehicle", vehicleId] });
    },
    onError: (error: unknown) => toast.error(extractApiError(error, "That didn't work")),
  });

  if (!onboarding?.trial?.active) return null;

  return (
    <Button variant="outline" disabled={isPending} onClick={() => mutate()}>
      {active ? "Deactivate" : "Activate"}
    </Button>
  );
}
