import Link from "next/link";

export default function TrialEndedPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl border bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Your free trial has ended</h1>
        <p className="text-sm text-slate-500">
          You have not been charged. Your records are still here. Choose a plan to carry on.
        </p>
        <Link href="/subscription" className="flex h-11 w-full items-center justify-center rounded-md bg-blue-600 text-sm font-medium text-white hover:bg-blue-700">
          Choose a plan
        </Link>
      </div>
    </main>
  );
}
