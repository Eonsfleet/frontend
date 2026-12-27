import { describe, it, expect } from 'vitest'
import { capabilitiesFrom, type FeatureEntitlement } from '@/lib/api/entitlements'

const feature = (use: boolean, view: boolean): FeatureEntitlement => ({ use, view, reason: null, plan: 'Basic' })

describe('capabilities from the backend features', () => {
    it('opens only what the backend lets the organisation view', () => {
        const capabilities = capabilitiesFrom({
            'fleet.vehicles.manage': feature(true, true),
            'incidents.records.manage': feature(false, true),
            'reports.custom.manage': feature(false, false),
        })

        expect(capabilities).toContain('vehicles')
        expect(capabilities).toContain('incidents') // old records stay readable
        expect(capabilities).toContain('users') // never locked
        expect(capabilities).not.toContain('reporting')
        expect(capabilities).not.toContain('fuel')
    })
})
