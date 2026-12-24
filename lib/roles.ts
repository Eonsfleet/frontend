/** Roles that run an organisation: the Owner has everything an Administrator has. */
export const ADMIN_ROLES = ['owner', 'administrator']

const first = (role: unknown): string => String(Array.isArray(role) ? role[0] : role ?? '')

export const isAdminRole = (role: unknown): boolean => ADMIN_ROLES.includes(first(role))

/** Mirrors the API: only an Owner acts on an Owner, and only an admin role on an Administrator. */
export const canManageUser = (viewerRole: unknown, targetRole: unknown): boolean => {
    if (first(targetRole) === 'owner') return first(viewerRole) === 'owner'
    if (first(targetRole) === 'administrator') return isAdminRole(viewerRole)
    return true
}
