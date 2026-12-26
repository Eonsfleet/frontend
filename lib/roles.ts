/** Roles that run an organisation. "owner" is retired; accounts still holding it are Administrators. */
export const ADMIN_ROLES = ['owner', 'administrator']

const first = (role: unknown): string => String(Array.isArray(role) ? role[0] : role ?? '')

export const isAdminRole = (role: unknown): boolean => ADMIN_ROLES.includes(first(role))

/** Mirrors the API: only an Administrator acts on an Administrator. */
export const canManageUser = (viewerRole: unknown, targetRole: unknown): boolean =>
    !isAdminRole(targetRole) || isAdminRole(viewerRole)

/** Mirrors the API: an Administrator is removed by another Administrator, never by themselves. */
export const canRemoveUser = (
    viewer: { id?: string | number; role?: unknown },
    target: { id: string | number; role: unknown },
): boolean =>
    canManageUser(viewer.role, target.role)
    && !(isAdminRole(target.role) && String(viewer.id) === String(target.id))
