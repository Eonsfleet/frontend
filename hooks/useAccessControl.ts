import { useAuthStore } from '@/store/authStore'
import { useSubscriptionStore } from '@/store/subscriptionStore'

/** Company settings, hidden from the owner of an individual (one-person) account */
export const OWNER_RESTRICTED_PATHS = [
    '/settings',          // Organization settings (exact match)
    '/settings/users',
    '/settings/notifications',
    '/settings/roles',
    '/integrations',
]

/** Routes accessible to users whose free trial has expired and have no active subscription */
export const TRIAL_EXPIRED_ALLOWED_PATHS = [
    '/dashboard',
    '/vehicles',
    '/drivers',
    '/clusters',
    '/profile',
    '/subscription',
]

export function useAccessControl() {
    const user = useAuthStore(s => s.user)
    const subscriptionStatus = useSubscriptionStore(s => s.subscriptionStatus)

    const role = Array.isArray(user?.attributes.role)
        ? user?.attributes.role[0]
        : user?.attributes.role

    const isOwner = role === 'owner'
    // A company's Owner runs the company; only a one-person account has no company settings.
    const accountType = useAuthStore(s =>
        (s.organization ?? s.user?.relationships?.organization)?.attributes?.account_type)
    const isIndividualOwner = isOwner && accountType === 'individual'
    const isExpiredTrial = subscriptionStatus === 'expired'
    const isActiveTrial = subscriptionStatus === 'trial'

    const isOwnerRestricted = (path: string): boolean => {
        if (!isIndividualOwner) return false
        return OWNER_RESTRICTED_PATHS.some(p =>
            p === '/settings'
                ? path === '/settings'
                : path === p || path.startsWith(p + '/')
        )
    }

    const isTrialExpiredRestricted = (path: string): boolean => {
        if (!isExpiredTrial) return false
        return !TRIAL_EXPIRED_ALLOWED_PATHS.some(p =>
            path === p || path.startsWith(p + '/')
        )
    }

    return {
        isOwner,
        isIndividualOwner,
        isActiveTrial,
        isExpiredTrial,
        isOwnerRestricted,
        isTrialExpiredRestricted,
    }
}
