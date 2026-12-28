"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getVehicleCover, moveVehiclePlace } from "@/lib/api/cover";
import { extractApiError } from "@/lib/utils";

const SELECT = "h-9 rounded-md border border-slate-300 px-2 text-sm";

/** Late renewals, vehicles without a place, and moving a place between vehicles. */
export default function VehicleCoverCard() {
  const queryClient = useQueryClient();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { data } = useQuery({ queryKey: ["vehicle-cover"], queryFn: getVehicleCover });

  const move = useMutation({
    mutationFn: () => moveVehiclePlace(from, to),
    onSuccess: () => {
      toast.success("Place moved");
      setFrom("");
      setTo("");
      queryClient.invalidateQueries({ queryKey: ["vehicle-cover"] });
    },
    onError: (error: unknown) => toast.error(extractApiError(error, "The place could not be moved")),
  });

  if (!data) return null;
  const covered = data.vehicles.filter((v) => v.cover === "prepaid");
  const uncovered = data.vehicles.filter((v) => v.cover === "uncovered");
  if (!data.late.length && !uncovered.length) return null;
  const places = (n: number) => `${n} vehicle place${n === 1 ? "" : "s"}`;

  return (
    <section className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
      {data.late.map((late) => (
        <p role="alert" key={`${late.state}-${late.due_on}`}>
          {late.state === "grace"
            ? `A renewal for ${places(late.vehicle_places)} was due on ${late.due_on}. Pay before ${late.lapses_on} to keep your cover.`
            : `The cover for ${places(late.vehicle_places)} has stopped because the renewal due on ${late.due_on} is unpaid.`}{" "}
          <Link href="/subscription/invoices" className="font-semibold underline">View invoices</Link>
        </p>
      ))}

      {uncovered.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-semibold">Not covered: {uncovered.map((v) => v.name).join(", ")}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild className="h-9"><Link href="/checkout">Add vehicles</Link></Button>
            {covered.length > 0 && (
              <>
                <span>or move a place from</span>
                <select aria-label="Move from" className={SELECT} value={from} onChange={(e) => setFrom(e.target.value)}>
                  <option value="">Choose a vehicle</option>
                  {covered.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
                <span>to</span>
                <select aria-label="Move to" className={SELECT} value={to} onChange={(e) => setTo(e.target.value)}>
                  <option value="">Choose a vehicle</option>
                  {uncovered.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
                <Button variant="outline" className="h-9" disabled={!from || !to || move.isPending} onClick={() => move.mutate()}>
                  Move place
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
