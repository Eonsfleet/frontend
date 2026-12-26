import { isAdminRole } from '@/lib/roles'
import { useAuthStore } from '@/store/authStore'
import { useSubscriptionStore } from '@/store/subscriptionStore'

/** Company settings, hidden on an individual (one-person) account */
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

    const isAdmin = isAdminRole(role)
    // Individual accounts are told apart by account type, not by role.
    const accountType = useAuthStore(s =>
        (s.organization ?? s.user?.relationships?.organization)?.attributes?.account_type)
    const isIndividualOwner = isAdmin && accountType === 'individual'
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
        isAdmin,
        isIndividualOwner,
        isActiveTrial,
        isExpiredTrial,
        isOwnerRestricted,
        isTrialExpiredRestricted,
    }
}
