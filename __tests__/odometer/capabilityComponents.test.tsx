import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Vehicle } from '@/types'

vi.setConfig({ testTimeout: 30000 })

const ledger = { enabled: false, isLoading: false }
vi.mock('@/hooks/useOdometerLedger', () => ({ useOdometerLedger: () => ledger }))

import { VehicleForm } from '@/components/vehicles/VehicleForm'
import { TripVehicleInfo } from '@/components/trips/TripVehicleInfo'
import { PlaybackAssetCard } from '@/app/(portal)/tracking/playback/components/PlaybackAssetCard'
import { useReadingSubmit } from '@/hooks/useReadingSubmit'

const submitReadingWithEvidence = vi.fn()
vi.mock('@/lib/api/odometer', async importOriginal => ({
    ...(await importOriginal<typeof import('@/lib/api/odometer')>()),
    submitReadingWithEvidence: (...a: unknown[]) => submitReadingWithEvidence(...a),
}))

beforeAll(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
beforeEach(() => vi.clearAllMocks())

// What the vehicle API returns while the ledger is off: the legacy block, with no status or unit.
const legacy = { at_join_km: 100, lifetime_km: 12345, today_km: 20, source: 'device_native' }
const legacyEmpty = { at_join_km: 0, lifetime_km: null, today_km: null, source: null }
const vehicle = (odometer: unknown) =>
    ({ id: '1', attributes: { uuid: 'v-1', registration_number: 'LAG-123-XY', make: 'Toyota', model: 'Hilux', year: 2019, body_type: 'Pickup', color: 'White', fuel_type: 'Diesel', type: 'truck', status: 'active', device_id: null, odometer } }) as unknown as Vehicle

describe('with the ledger off', () => {
    it('the vehicle form has no odometer section and sends no reading', async () => {
        ledger.enabled = false
        const onSubmit = vi.fn()
        render(<VehicleForm initialData={vehicle(legacy)} onSubmit={onSubmit} />)
        const user = userEvent.setup()
        await user.click(screen.getByRole('tab', { name: 'Technical Specs' }))
        expect(await screen.findByText('Fuel Capacity')).toBeInTheDocument()
        expect(screen.queryByLabelText('Current dashboard reading')).not.toBeInTheDocument()
        expect(screen.queryByText(/Leave the reading blank/)).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Update Vehicle' }))
        await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
        expect(onSubmit.mock.calls[0][0].odometer_reading).toBeNull()
    })

    it('the vehicle form shows the odometer section when the ledger is on', async () => {
        render(<VehicleForm odometerLedger initialData={vehicle(legacy)} onSubmit={vi.fn()} />)
        await userEvent.setup().click(screen.getByRole('tab', { name: 'Technical Specs' }))
        expect(await screen.findByLabelText('Current dashboard reading')).toBeInTheDocument()
        expect(screen.getByText(/Leave the reading blank/)).toBeInTheDocument()
    })

    it('trip vehicle info shows the legacy total, and never "Odometer reading required"', () => {
        ledger.enabled = false
        const { unmount } = render(<TripVehicleInfo vehicle={vehicle(legacy) as never} />)
        expect(screen.getAllByText('12,345 km').length).toBeGreaterThan(0)
        unmount()
        render(<TripVehicleInfo vehicle={vehicle(legacyEmpty) as never} />)
        expect(screen.queryByText(/reading required/i)).not.toBeInTheDocument()
    })

    it('the playback card shows the legacy total, and never "Reading required"', () => {
        ledger.enabled = false
        const { unmount } = render(<PlaybackAssetCard vehicle={vehicle(legacy) as never} fallbackLabel="" rangeLabel="" />)
        expect(screen.getByText('12,345 km')).toBeInTheDocument()
        unmount()
        render(<PlaybackAssetCard vehicle={vehicle(legacyEmpty) as never} fallbackLabel="" rangeLabel="" />)
        expect(screen.queryByText(/reading required/i)).not.toBeInTheDocument()
    })

    it('submitting a reading makes no request', async () => {
        ledger.enabled = false
        const holder: { current?: ReturnType<typeof useReadingSubmit> } = {}
        const Probe = () => { const h = useReadingSubmit(); React.useEffect(() => { holder.current = h }); return null }
        render(<QueryClientProvider client={new QueryClient()}><Probe /></QueryClientProvider>)
        const res = await holder.current!.run('v-1', { payload: { value: 10 }, photo: null } as never)
        expect(res).toBeNull()
        expect(submitReadingWithEvidence).not.toHaveBeenCalled()
    })
})
