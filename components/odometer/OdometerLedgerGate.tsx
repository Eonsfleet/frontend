'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { useOdometerLedger } from '@/hooks/useOdometerLedger'

/**
 * Wraps a ledger-only page. Children (and so their API calls) mount only once the ledger is known to be on;
 * while it is off the visitor is sent to the vehicle list.
 */
export function OdometerLedgerGate({ children }: { children: React.ReactNode }) {
    const router = useRouter()
    const { enabled, isLoading } = useOdometerLedger()

    React.useEffect(() => {
        if (!isLoading && !enabled) router.replace('/vehicles')
    }, [isLoading, enabled, router])

    return enabled ? <>{children}</> : null
}
