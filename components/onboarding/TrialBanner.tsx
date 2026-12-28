"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/** "3 days 4 hours", "5 hours 12 minutes", "8 minutes". */
export function timeLeft(endsAt: string, now: number): string {
  const minutes = Math.max(0, Math.floor((new Date(endsAt).getTime() - now) / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const part = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

  if (days > 0) return `${part(days, "day")} ${part(hours, "hour")}`;
  if (hours > 0) return `${part(hours, "hour")} ${part(minutes % 60, "minute")}`;
  return part(minutes, "minute");
}

export default function TrialBanner({ endsAt, scheduled = false }: { endsAt: string; scheduled?: boolean }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const ends = new Date(endsAt).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" });

  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-50 flex w-max max-w-[92vw] -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl bg-blue-600 px-4 py-2 text-sm text-white shadow-lg">
      <span>
        <strong>{timeLeft(endsAt, now)}</strong> left on your free trial. It ends {ends}.
      </span>
      {scheduled ? (
        <span>Your paid plan starts then.</span>
      ) : (
        <Link href="/checkout" className="font-semibold underline underline-offset-2">
          Subscribe
        </Link>
      )}
    </div>
  );
}
