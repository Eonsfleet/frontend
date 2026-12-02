import { describe, expect, it } from 'vitest'
import { breakdownLabel, breakdownParam, breakdownSuffix, supportsAccumulated } from '@/lib/reports/breakdown'

describe('breakdown helpers', () => {
    it('shows the control only when the catalog lists accumulated', () => {
        expect(supportsAccumulated(['individual', 'accumulated'])).toBe(true)
        expect(supportsAccumulated(['individual'])).toBe(false)
        expect(supportsAccumulated(undefined)).toBe(false)
    })
    it('sends breakdown only when accumulated', () => {
        expect(breakdownParam('accumulated')).toEqual({ breakdown: 'accumulated' })
        expect(breakdownParam('individual')).toEqual({})
        expect(breakdownParam(undefined)).toEqual({})
    })
    it('names files and schedules', () => {
        expect(breakdownSuffix('accumulated')).toBe('-accumulated')
        expect(breakdownSuffix('individual')).toBe('')
        expect(breakdownLabel('accumulated')).toBe('Accumulated per vehicle')
        expect(breakdownLabel(undefined)).toBeNull()
    })
})
