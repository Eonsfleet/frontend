'use client'

import { ConnectivitySettingsForm } from '@/components/connectivity/ConnectivitySettingsForm'

export default function ConnectivitySettingsPage() {
    return (
        <div className="max-w-2xl space-y-4 p-6">
            <div>
                <h1 className="text-xl font-bold text-slate-900">Connectivity</h1>
                <p className="text-sm text-slate-500">
                    How long a tracker can be quiet before it is shown as delayed, signal lost or offline.
                </p>
            </div>
            <ConnectivitySettingsForm />
        </div>
    )
}
