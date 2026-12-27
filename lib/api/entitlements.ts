import apiClient from '@/lib/api/client'
import type { Capability } from '@/store/subscriptionStore'

export interface FeatureEntitlement {
    use: boolean
    view: boolean
    reason: string | null
    plan: string
}

export interface Entitlements {
    /** False while the organisation is on its earlier rules: the app keeps its own behaviour. */
    enforced: boolean
    features: Record<string, FeatureEntitlement>
}

// The menu and page locks, and the backend feature that opens each one.
const CAPABILITY_KEYS: Record<Capability, string | null> = {
    vehicles: 'fleet.vehicles.manage',
    drivers: 'drivers.profiles.manage',
    users: null,
    fuel: 'fuel.expenses.manage',
    analytics: 'reports.standard.view',
    maintenance: 'maintenance.schedules.manage',
    incidents: 'incidents.records.manage',
    workflow: 'maintenance.workshop.manage',
    geofence: 'geofence.circular.manage',
    vendors: 'vendors.records.manage',
    notifications: 'notifications.essential.manage',
    webhooks: 'integrations.webhooks.manage',
    trips: 'trips.history.view',
    clusters: 'fleet.clusters.manage',
    documents: 'compliance.documents.manage',
    reporting: 'reports.custom.manage',
    custom_roles: 'users.roles.manage',
    fuel_card_va: 'fuel.cards.manage',
    notification_delegation: 'notifications.delegation.manage',
    notification_groups: 'notifications.groups.manage',
    notification_routing: 'notifications.routing.manage',
}

/** A page stays open when its records can be read, even if nothing can be added. */
export const capabilitiesFrom = (features: Entitlements['features']): Capability[] =>
    (Object.keys(CAPABILITY_KEYS) as Capability[]).filter((capability) => {
        const key = CAPABILITY_KEYS[capability]
        return key === null || features[key]?.view === true
    })

export const getEntitlements = async (): Promise<Entitlements> => {
    const response = await apiClient.get<{ data: Entitlements }>('/subscriptions/entitlements')
    return response.data.data
}
