'use client'
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouter, usePathname } from 'next/navigation'
import { useAuthStore } from '@/store/authStore'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { getOrganizationSubscription } from '@/lib/api/billing'
import { capabilitiesFrom, getEntitlements } from '@/lib/api/entitlements'
import { STALE_TIME_STATIC } from '@/lib/config'
import { TRIAL_EXPIRED_ALLOWED_PATHS } from '@/hooks/useAccessControl'
import AppShell from '@/components/layout/AppShell'
import TrialBanner from '@/components/onboarding/TrialBanner'
import { getOnboarding } from '@/lib/api/onboarding'

/** Still open once a trial has ended: buying, and the customer's own profile. */
const AFTER_TRIAL_PATHS = ['/subscription', '/profile']

export default function PortalLayout({ children }: { children: React.ReactNode }) {
    const [mounted, setMounted] = useState(false)
    const router = useRouter()
    const pathname = usePathname()
    const { token, clearAuth, _hasHydrated } = useAuthStore()
    const setSubscription = useSubscriptionStore((s) => s.setSubscription)
    const subscriptionStatus = useSubscriptionStore((s) => s.subscriptionStatus)

    useEffect(() => {
        setMounted(true)
    }, [])

    useEffect(() => {
        if (mounted && _hasHydrated && !token) {
            clearAuth()
            router.replace('/login')
        }
    }, [mounted, _hasHydrated, token, router, clearAuth])

    // Redirect expired-trial users to billing when they navigate to restricted routes
    useEffect(() => {
        if (subscriptionStatus !== 'expired') return
        const allowed = TRIAL_EXPIRED_ALLOWED_PATHS.some(
            p => pathname === p || pathname.startsWith(p + '/')
        )
        if (!allowed) {
            router.replace('/subscription')
        }
    }, [subscriptionStatus, pathname, router])

    // Where a new sign-up has got to, and the trial's end. Null while switched off.
    const { data: onboarding, isFetched: onboardingChecked } = useQuery({
        queryKey: ['onboarding'],
        queryFn: getOnboarding,
        enabled: !!token,
        staleTime: STALE_TIME_STATIC,
        retry: false,
    })
    const unfinished = !!onboarding && onboarding.step !== 'done'
    const trial = onboarding?.trial
    // A customer who has bought has a subscription that is no longer on trial.
    const trialOver = !!trial && !trial.active && !AFTER_TRIAL_PATHS.some(p => pathname.startsWith(p))

    // Nothing tenant-specific is asked for until there is an organisation.
    const ready = !!token && onboardingChecked && !unfinished

    useEffect(() => {
        if (unfinished) router.replace('/onboarding')
        else if (trialOver) router.replace('/trial-ended')
    }, [unfinished, trialOver, router])

    const { data: sub } = useQuery({
        queryKey: ['org-subscription'],
        queryFn: getOrganizationSubscription,
        enabled: ready,
        staleTime: STALE_TIME_STATIC,
    })

    // What the backend will allow, once feature rules apply to this organisation.
    const { data: entitlements } = useQuery({
        queryKey: ['entitlements'],
        queryFn: getEntitlements,
        enabled: ready,
        staleTime: STALE_TIME_STATIC,
        retry: false,
    })

    useEffect(() => {
        if (sub) {
            setSubscription(
                sub.plan?.tier ?? null,
                sub.plan?.name ?? null,
                entitlements?.enforced ? capabilitiesFrom(entitlements.features) : sub.capabilities,
                sub.dunning_stage ?? null,
                sub.status ?? null
            )
        } else if (sub === null) {
            setSubscription(null, null, [], null, null)
        }
    }, [sub, entitlements, setSubscription])

    if (!mounted || !_hasHydrated) return null
    if (!token) return null

    if (!onboardingChecked || unfinished) return null

    return (
        <>
            {trial?.active && <TrialBanner endsAt={trial.ends_at} scheduled={trial.scheduled} />}
            <AppShell>{children}</AppShell>
        </>
    )
}
