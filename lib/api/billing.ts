import apiClient from './client'
import { BILLING_MOCKS_ENABLED } from '@/lib/config'
import type { DunningStage, PlanTier, Capability } from '@/store/subscriptionStore'
import type { BillingCycle, InvoiceStatus, Money, PaymentStatus, SubscriptionStatus } from '@/types/subscription'

export interface OrganizationSubscription {
    /** Vehicle places bought; 0 until something is paid for. */
    paid_capacity?: number
    /** Places holding an active vehicle. */
    used_capacity?: number
    price_basis?: 'per_vehicle' | 'flat' | null
    /** What is billed each cycle, including tax, in Naira. */
    recurring_prices?: { billing_cycle: string; currency: string; amount: number }[]
    id: number
    status: 'active' | 'trial' | 'grace' | 'restricted' | 'suspended' | 'expired'
    dunning_stage: DunningStage
    /** The backend's payment_state, e.g. "current". Separate from the subscription status. */
    payment_state: string | null
    billing_cycle: 'monthly' | 'quarterly' | 'yearly'
    plan: { id: number; name: string; tier: PlanTier; price: number }
    capabilities: Capability[]
    vehicle_limit: number | null
    user_limit?: number | null
    admin_limit?: number | null
    vehicle_count: number
    /** Vehicles registered to the organisation; falls back to vehicle_count when the API omits it. */
    registered_vehicle_count: number
    /** Vehicles currently active; falls back to vehicle_count when the API omits it. */
    active_vehicle_count: number
    starts_at: string
    ends_at: string | null
    currency: string
}

const FEATURE_OVERRIDES: Record<number, Capability[]> = {
    // Example: Organization 1001 gets everything regardless of plan
    // 1001: ['maintenance', 'incidents', 'geofence', 'fuel', 'reporting', 'analytics', 'webhooks'],
}

export interface SubscriptionApiResponse {
    message: string
    data: {
        id: number
        attributes: {
            paid_capacity?: number
            used_capacity?: number
            price_basis?: 'per_vehicle' | 'flat' | null
            recurring_prices?: { billing_cycle: string; currency: string; amount: number }[]
            started_at: string
            ended_at: string | null
            organization_id: number
            status: 'active' | 'trial' | 'grace' | 'restricted' | 'suspended' | 'expired'
            subscription_type?: string | null
            payment_state?: string | null
            billing_cycle?: 'monthly' | 'quarterly' | 'yearly' | null
            price?: number | string | null
            next_billing_date?: string | null
            trial_ends_at?: string | null
            vehicle_count?: number | null
            registered_vehicle_count?: number | null
            active_vehicle_count?: number | null
            currency?: string | null
            is_payment_restricted?: boolean
            scheduled_plan_id?: number | null
            plan_change_effective_at?: string | null
        }
        relationships: {
            plan: {
                id: number
                name: string
                vehicle_limit?: number | null
                user_limit?: number | null
                admin_limit?: number | null
                core_modules?: { name: string; slug: string }[]
                advanced_capabilities?: { name: string; slug: string }[]
                currency?: string | null
            }
        }
        billing_cycle?: 'monthly' | 'quarterly' | 'yearly'
    }
}

export const toMoney = (amount: number | string | null | undefined, currency = 'NGN'): Money => ({
    amount: Number(amount ?? 0),
    currency,
})

export const normalizeBillingCycle = (cycle?: string | null): BillingCycle => {
    if (cycle === 'quarterly' || cycle === 'QUARTERLY') return 'QUARTERLY'
    return cycle === 'yearly' || cycle === 'annual' || cycle === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY'
}

export const normalizeSubscriptionStatus = (status?: string | null): SubscriptionStatus => {
    const normalized = String(status ?? '').toLowerCase()
    if (['active', 'trial', 'grace'].includes(normalized)) return 'ACTIVE'
    if (['past_due', 'past-due', 'restricted'].includes(normalized)) return 'PAST_DUE'
    if (normalized === 'suspended') return 'SUSPENDED'
    if (normalized === 'cancelled' || normalized === 'canceled') return 'CANCELLED'
    if (normalized === 'expired') return 'EXPIRED'
    if (normalized === 'pending_activation' || normalized === 'pending') return 'PENDING_ACTIVATION'
    return 'DRAFT'
}

export const normalizeInvoiceStatus = (status?: string | null): InvoiceStatus => {
    const normalized = String(status ?? '').toLowerCase()
    if (normalized === 'paid') return 'PAID'
    if (normalized === 'partially_paid' || normalized === 'partially-paid') return 'PARTIALLY_PAID'
    if (normalized === 'overdue' || normalized === 'failed') return 'OVERDUE'
    if (normalized === 'void') return 'VOID'
    if (normalized === 'cancelled' || normalized === 'canceled') return 'CANCELLED'
    if (normalized === 'issued' || normalized === 'pending') return 'ISSUED'
    return 'DRAFT'
}

export const normalizePaymentStatus = (status?: string | null): PaymentStatus => {
    const normalized = String(status ?? '').toLowerCase()
    if (['success', 'successful', 'paid', 'completed'].includes(normalized)) return 'SUCCESSFUL'
    if (normalized === 'processing') return 'PROCESSING'
    if (normalized === 'failed') return 'FAILED'
    if (normalized === 'cancelled' || normalized === 'canceled') return 'CANCELLED'
    if (normalized === 'refunded') return 'REFUNDED'
    if (normalized === 'partially_refunded' || normalized === 'partially-refunded') return 'PARTIALLY_REFUNDED'
    return 'PENDING'
}

/** The backend's payment_state / is_payment_restricted as the app's dunning stage. "current" and anything unknown is no stage. */
export const dunningStageFrom = (paymentState?: string | null, restricted?: boolean | null): DunningStage => {
    const state = String(paymentState ?? '').toLowerCase()
    if (state === 'grace' || state === 'restricted' || state === 'suspended') return state
    return restricted ? 'restricted' : null
}

export const getOrganizationSubscription = async (): Promise<OrganizationSubscription | null> => {
    const response = await apiClient.get<SubscriptionApiResponse>('/subscriptions/organization/current')

    const rawData = response.data.data
    if (!rawData) {
        return null
    }
    const planName = rawData.relationships.plan.name

    const lName = planName.toLowerCase()
    let tier: PlanTier = 'starter'
    if (lName.includes('growth') || lName.includes('professional')) tier = 'growth'
    if (lName.includes('enterprise')) tier = 'enterprise'

    // Extract capabilities from API if available
    const planCaps = rawData.relationships.plan
    let capabilities: Capability[] = []

    if (planCaps.core_modules || planCaps.advanced_capabilities) {
        const caps = [
            ...(planCaps.core_modules || []),
            ...(planCaps.advanced_capabilities || [])
        ].map(m => m.slug as Capability)
        capabilities = Array.from(new Set(caps))
    } else {
        // Fallback for older API or hardcoded logic
        if (tier === 'starter') {
            capabilities = ['maintenance', 'incidents', 'vehicles', 'drivers', 'trips']
        } else if (tier === 'growth') {
            capabilities = [
                'maintenance', 'incidents', 'geofence', 'fuel', 'reporting',
                'vehicles', 'drivers', 'trips', 'analytics'
            ]
        } else {
            capabilities = [
                'maintenance', 'incidents', 'geofence', 'fuel', 'reporting',
                'analytics', 'webhooks', 'vehicles', 'drivers', 'trips',
                'custom_roles', 'fuel_card_va', 'notification_delegation'
            ]
        }
    }

    // Apply Overrides if any
    const overrides = FEATURE_OVERRIDES[rawData.attributes.organization_id]
    if (overrides) {
        capabilities = Array.from(new Set([...capabilities, ...overrides]))
    }

    const currency = rawData.attributes.currency || rawData.relationships?.plan?.currency || 'NGN'
    const billingCycle = rawData.attributes.billing_cycle ?? rawData.billing_cycle ?? 'monthly'
    return {
        id: rawData.id,
        status: rawData.attributes.status,
        dunning_stage: dunningStageFrom(rawData.attributes.payment_state, rawData.attributes.is_payment_restricted),
        payment_state: rawData.attributes.payment_state ?? null,
        billing_cycle: billingCycle,
        plan: {
            id: rawData.relationships.plan.id,
            name: planName,
            tier: tier,
            price: Number(rawData.attributes.price ?? 0),
        },
        capabilities,
        paid_capacity: Number(rawData.attributes.paid_capacity ?? 0),
        used_capacity: Number(rawData.attributes.used_capacity ?? 0),
        price_basis: rawData.attributes.price_basis ?? null,
        recurring_prices: rawData.attributes.recurring_prices ?? [],
        vehicle_limit: rawData.relationships.plan.vehicle_limit ?? null,
        user_limit: rawData.relationships.plan.user_limit ?? null,
        admin_limit: rawData.relationships.plan.admin_limit ?? null,
        vehicle_count: rawData.attributes.vehicle_count ?? 0,
        registered_vehicle_count: rawData.attributes.registered_vehicle_count ?? rawData.attributes.vehicle_count ?? 0,
        active_vehicle_count: rawData.attributes.active_vehicle_count ?? rawData.attributes.vehicle_count ?? 0,
        starts_at: rawData.attributes.started_at,
        ends_at: rawData.attributes.next_billing_date ?? rawData.attributes.ended_at,
        currency,
    }
}

export interface SubscriptionPlan {
    id: number
    attributes: {
        name: string
        description: string
        /**
         * Per-asset pricing in Naira major units. PlansResource converts from
         * the integer-kobo columns via Money::majorFromMinor before serialising,
         * so these render as-is — never divide by 100.
         *
         * These are the only price keys GET /subscriptions/plans returns. The
         * plan-level `price_monthly`/`price_yearly` columns and the raw `*_kobo`
         * columns exist in the database but are not exposed on this endpoint.
         */
        vehicle_price_monthly?: number
        vehicle_price_quarterly?: number | null
        vehicle_price_yearly?: number
        has_custom_pricing?: boolean
        vehicle_limit: number | null
        user_limit: number | null
        admin_limit: number | null
    }
    relationships: {
        core_modules: { name: string; slug: string }[]
        advanced_capabilities: { name: string; slug: string }[]
    }
}

export const getSubscriptionPlans = async (): Promise<{ data: SubscriptionPlan[] }> => {
    const response = await apiClient.get<{ data: SubscriptionPlan[] }>('/subscriptions/plans')
    return response.data
}

export interface Invoice {
    id: number
    invoice_number: string
    billing_period_start?: string | null
    billing_period_end?: string | null
    subtotal?: number
    vat?: number
    tax?: number
    tax_label?: string
    reference_currency?: string
    fx_rate?: number
    discount?: number
    credit_applied?: number
    amount_due?: number
    total: number
    currency: string
    status: string
    issued_at: string
    pdf_available: boolean
}

export const getInvoices = async (params?: { page?: number; per_page?: number; status?: string }): Promise<{ data: { data: Invoice[]; meta: { current_page: number; last_page: number; total?: number } } }> => {
    const response = await apiClient.get<{ data: { data: Invoice[]; meta: { current_page: number; last_page: number } } }>('/subscriptions/invoices', { params })
    return response.data
}

export interface InvoiceDetail extends Invoice {
    line_items?: Array<{
        description: string
        quantity: number
        unit_price: number
        total: number
    }>
    subtotal?: number
    tax?: number
    discount?: number
}

export const getInvoiceDetails = async (invoiceId: string | number): Promise<{ data: InvoiceDetail }> => {
    const response = await apiClient.get<{ data: InvoiceDetail }>(`/subscriptions/invoices/${invoiceId}`)
    return response.data
}

export const getInvoicePdfUrl = (id: number): string => {
    return `${process.env.NEXT_PUBLIC_API_URL || ''}/api/v1/subscriptions/invoices/${id}/pdf`
}

export const downloadInvoicePdf = async (invoiceId: string | number): Promise<Blob> => {
    const response = await apiClient.get(`/subscriptions/invoices/${invoiceId}/pdf`, {
        responseType: 'blob'
    })
    return response.data
}

export interface ChangePlanPayload {
    subscription_id: number
    plan_id: number
    billing_cycle: 'monthly' | 'quarterly' | 'yearly'
    redirect_url: string
}

export interface ChangePlanResponse {
    message: string
    data: {
        payment_url: string
        reference: string
        public_key: string
    }
}

export const changePlan = async (data: ChangePlanPayload): Promise<ChangePlanResponse> => {
    const response = await apiClient.post<ChangePlanResponse>('/subscriptions/change-plan', data)
    return response.data
}

export interface SubscriptionTransaction {
    id: string | number
    attributes: {
        reference: string | null
        amount: number | string
        currency: string
        payment_method: string | null
        status: string
        paid_at: string | null
        created_at: string
    }
    relationships?: {
        subscription?: {
            id: number
            billing_cycle?: string | null
            status?: string | null
            plan?: { id: number; name: string } | null
        }
    }
}

export const getSubscriptionTransactions = async (
    params?: { page?: number; per_page?: number; status?: string }
): Promise<{ data: { data: SubscriptionTransaction[]; meta: { current_page: number; last_page: number; total?: number } } }> => {
    const response = await apiClient.get<{ data: { data: SubscriptionTransaction[]; meta: { current_page: number; last_page: number; total?: number } } }>('/subscriptions/transactions', { params })
    return response.data
}

export const upgradeSubscription = async (planId: number): Promise<{ message: string; data?: unknown }> => {
    const response = await apiClient.post('/subscriptions/upgrade', { plan_id: planId })
    return response.data
}

export const downgradeSubscription = async (planId: number): Promise<{ message: string; data?: unknown }> => {
    const response = await apiClient.post('/subscriptions/downgrade', { plan_id: planId })
    return response.data
}

export const cancelSubscription = async (subscriptionId: number): Promise<{ message: string; data?: unknown }> => {
    const response = await apiClient.post(`/subscriptions/${subscriptionId}/cancel`)
    return response.data
}

/**
 * Response of POST /subscriptions/capacity/purchase.
 *
 * NOTE: `amount_due_minor` is integer kobo, not Naira. SubscriptionController
 * builds this payload directly instead of through a Resource, so it skips the
 * Money::majorFromMinor conversion every other billing response goes through.
 * Divide by 100 before display.
 */
export interface PurchaseCapacityResponse {
    billing_group_id: number
    transaction_id: number
    invoice_id: number
    invoice_number: string
    renewal_reference: string | null
    amount_due_minor: number
    currency: string
    next_renewal_at: string
}

/**
 * Buy additional asset slots under the current plan. Pricing and proration are
 * computed server-side from the subscription's plan — the client only says how
 * many slots it wants. Requires an active production subscription.
 */
export const purchaseCapacity = async (
    quantity: number
): Promise<{ message: string; data: PurchaseCapacityResponse }> => {
    const response = await apiClient.post<{ message: string; data: PurchaseCapacityResponse }>(
        '/subscriptions/capacity/purchase',
        { quantity }
    )
    return response.data
}

export const reduceCapacity = async (quantity: number): Promise<{ message: string; data?: unknown }> => {
    const response = await apiClient.post('/subscriptions/capacity/reduce', { quantity })
    return response.data
}

export const getSubscriptionHistory = async (params?: { page?: number }): Promise<{ data: { subscriptions: unknown[]; paginate: unknown } }> => {
    const response = await apiClient.get<{ data: { subscriptions: unknown[]; paginate: unknown } }>('/subscriptions/organization/', { params })
    return response.data
}

export const getSubscriptionAddons = async (): Promise<{ data: unknown[] }> => {
    const response = await apiClient.get<{ data: unknown[] }>('/subscriptions/addons')
    return response.data
}

// ─── Per-asset Subscriptions ──────────────────────────────────────────────────

export type AssetSubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'cancelled' | 'expired'
export type AssetDunningStage = 'grace' | 'restricted' | 'suspended' | null

export interface AssetSubscription {
    id: number
    subscribable_type: 'Vehicle' | 'Device' | string
    subscribable_id: number
    billing_cycle: 'monthly' | 'quarterly' | 'yearly'
    price_kobo: number
    price_naira: number
    currency: string
    status: AssetSubscriptionStatus
    status_label: string
    dunning_stage: AssetDunningStage
    started_at: string | null
    current_period_start: string | null
    current_period_end: string | null
    next_billing_at: string | null
    dunning_started_at: string | null
    cancelled_at: string | null
    expires_at: string | null
    last_billed_at: string | null
    plan: { id: number; name: string } | null
}

export interface AssetSubscriptionSummary {
    total: number
    active: number
    trialing: number
    past_due: number
    cancelled: number
    expired: number
    monthly_arr_kobo: number
    monthly_arr_naira: number
}

export interface AssetSubscriptionListParams {
    status?: AssetSubscriptionStatus
    type?: 'Vehicle' | 'Device'
    per_page?: number
    page?: number
}

export const getAssetSubscriptions = async (
    params?: AssetSubscriptionListParams
): Promise<{ data: AssetSubscription[]; meta: { current_page: number; last_page: number; total: number } }> => {
    const response = await apiClient.get('/subscriptions/assets', { params })
    return response.data
}

export const getAssetSubscriptionSummary = async (): Promise<AssetSubscriptionSummary> => {
    const response = await apiClient.get<{ data: AssetSubscriptionSummary }>('/subscriptions/assets/summary')
    return response.data.data
}

export const getAssetSubscription = async (id: number): Promise<AssetSubscription> => {
    const response = await apiClient.get<{ data: AssetSubscription }>(`/subscriptions/assets/${id}`)
    return response.data.data
}

export const cancelAssetSubscription = async (id: number): Promise<AssetSubscription> => {
    const response = await apiClient.post<{ data: AssetSubscription }>(`/subscriptions/assets/${id}/cancel`)
    return response.data.data
}

export interface InitializeSubscriptionPayload {
    organization_id: number | string
    plan_id: number
    billing_cycle: 'monthly' | 'quarterly' | 'yearly'
    redirect_url: string
    addon_id?: number[]
}

export interface InitializeSubscriptionResponse {
    message: string
    data: {
        authorization_url: string
        reference: string
        public_key: string
    }
}

export const initializeSubscription = async (data: InitializeSubscriptionPayload): Promise<InitializeSubscriptionResponse> => {
    const response = await apiClient.post<InitializeSubscriptionResponse>('/subscriptions/payments/initialize', data)
    return response.data
}

/**
 * Guards a stand-in helper that has no endpoint behind it. Throwing keeps the
 * absence loud: a caller wired to one of these fails visibly in development
 * instead of quietly rendering state the server knows nothing about.
 */
const assertMocksEnabled = (feature: string): void => {
    if (!BILLING_MOCKS_ENABLED) {
        throw new Error(
            `${feature} has no backend endpoint yet. Set NEXT_PUBLIC_ENABLE_BILLING_MOCKS=true to use the in-memory stand-in.`
        )
    }
}

// ─── Payment Methods (NO BACKEND) ─────────────────────────────────────────────
//
// There is no card-vault endpoint on the client billing surface — no route
// stores, lists or removes payment instruments. Card capture happens entirely
// on the payment provider's own checkout page, which the subscribe/upgrade
// flows redirect to. The helpers below are in-memory stand-ins, disabled
// unless BILLING_MOCKS_ENABLED is set, so nothing presents fabricated cards
// as if they were real.

export interface PaymentMethod {
    id: string
    brand: string
    last4: string
    exp_month: number
    exp_year: number
    is_default: boolean
}

// In-memory mock storage for payment methods, initialised with a default Visa card
const mockCards: PaymentMethod[] = [
    { id: 'pm_1', brand: 'visa', last4: '4242', exp_month: 12, exp_year: 2028, is_default: true }
]

export const getPaymentMethods = async (): Promise<PaymentMethod[]> => {
    assertMocksEnabled('Saved payment methods')
    return new Promise((resolve) => {
        setTimeout(() => {
            resolve([...mockCards])
        }, 300)
    })
}

export const addPaymentMethod = async (data: { brand: string; last4: string; exp_month: number; exp_year: number }): Promise<PaymentMethod> => {
    assertMocksEnabled('Saved payment methods')
    return new Promise((resolve) => {
        setTimeout(() => {
            const newCard: PaymentMethod = {
                id: `pm_${Date.now()}`,
                brand: data.brand.toLowerCase(),
                last4: data.last4,
                exp_month: data.exp_month,
                exp_year: data.exp_year,
                is_default: mockCards.length === 0,
            }
            mockCards.push(newCard)
            resolve(newCard)
        }, 500)
    })
}

export const removePaymentMethod = async (id: string): Promise<void> => {
    assertMocksEnabled('Saved payment methods')
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            const index = mockCards.findIndex(c => c.id === id)
            if (index === -1) {
                reject(new Error('Card not found.'))
                return
            }
            mockCards.splice(index, 1)
            resolve()
        }, 500)
    })
}

// ─── B2B Change Requests (NO BACKEND) ─────────────────────────────────────────
//
// No change-request route exists. Downgrades and cancellations go through the
// real endpoints (POST /subscriptions/downgrade, POST /subscriptions/{id}/cancel)
// rather than an approval queue. Disabled unless BILLING_MOCKS_ENABLED.

export interface BillingChangeRequest {
    id: number
    type: 'downgrade' | 'cancellation'
    reason: string
    details?: string
    status: 'pending' | 'approved' | 'rejected'
    submitted_at: string
}

const mockRequests: BillingChangeRequest[] = []

export const submitBillingRequest = async (data: { type: 'downgrade' | 'cancellation'; reason: string; details?: string }): Promise<{ success: boolean; data: BillingChangeRequest }> => {
    assertMocksEnabled('Billing change requests')
    return new Promise((resolve) => {
        setTimeout(() => {
            const newReq: BillingChangeRequest = {
                id: Date.now(),
                type: data.type,
                reason: data.reason,
                details: data.details,
                status: 'pending',
                submitted_at: new Date().toISOString(),
            }
            mockRequests.push(newReq)
            resolve({ success: true, data: newReq })
        }, 600)
    })
}

export const getBillingRequests = async (): Promise<BillingChangeRequest[]> => {
    assertMocksEnabled('Billing change requests')
    return new Promise((resolve) => {
        setTimeout(() => {
            resolve([...mockRequests])
        }, 300)
    })
}
