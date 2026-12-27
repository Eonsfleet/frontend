import React from 'react'
import { redirect } from 'next/navigation'
import { BILLING_MOCKS_ENABLED } from '@/lib/config'

// These pages still run on made-up data (lib/api/billing-groups.ts), so customers
// must not see them until the backend endpoints exist.
export default function BillingGroupsLayout({ children }: { children: React.ReactNode }) {
    if (!BILLING_MOCKS_ENABLED) redirect('/subscription')

    return <>{children}</>
}
