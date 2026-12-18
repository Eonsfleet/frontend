import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { IncidentList } from '@/components/incidents/IncidentList'

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => '/incidents',
    useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/lib/api/incidents', () => ({ getIncidents: vi.fn(), getIncidentById: vi.fn() }))
// The drawer isn't under test here.
vi.mock('@/components/incidents/IncidentDrawer', () => ({ IncidentDrawer: () => null }))

import { getIncidentById, getIncidents } from '@/lib/api/incidents'

/** The list as the API sends it today: `relationships: []`, `pagination.lastPage`. */
const row = (id: string, ref: string) => ({
    id,
    attributes: {
        reference: ref, reference_number: ref, type: 'breakdown', status: 'reported', priority: 'high',
        description: 'vehicle brokedown on the road', occured_date: '2026-12-02T23:00:00.000000Z', occured_time: '17:06:00 pm',
    },
    relationships: [],
})

function renderList() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return render(<QueryClientProvider client={qc}><IncidentList /></QueryClientProvider>)
}

describe('IncidentList vehicle column', () => {
    beforeEach(() => vi.clearAllMocks())

    it('shows the vehicle from the incident detail when the list sends none', async () => {
        vi.mocked(getIncidents).mockResolvedValue({
            message: 'success',
            data: { incidents: [row('2', 'INC-B515AA'), row('1', 'INC-07B22A')], pagination: { current: 1, lastPage: 1, total: 2, perPage: 10 } },
        } as never)
        vi.mocked(getIncidentById).mockImplementation(async (id: string) => ({
            message: 'success',
            data: id === '1'
                ? { ...row('1', 'INC-07B22A'), relationships: { vehicle: { id: 7, make: 'Toyota', model: 'Hilux', registration_number: 'EPE98HM' } } }
                : { ...row('2', 'INC-B515AA'), relationships: { vehicle: null } },
        }) as never)

        renderList()
        expect(await screen.findByText('EPE98HM')).toBeInTheDocument()
        expect(screen.getByText('Toyota Hilux')).toBeInTheDocument()
        // An incident whose detail has no vehicle says so plainly, not "General / No Vehicle".
        expect(await screen.findByText('No vehicle')).toBeInTheDocument()
        expect(screen.queryByText('General / No Vehicle')).not.toBeInTheDocument()
        expect(getIncidentById).toHaveBeenCalledTimes(2)
    })

    it('uses the vehicle in the list when it is there, without fetching the detail', async () => {
        vi.mocked(getIncidents).mockResolvedValue({
            message: 'success',
            data: { incidents: [{ ...row('3', 'INC-3'), relationships: { vehicle: { id: 9, registration_number: 'KJA-123-AB' } } }], pagination: { current: 1, lastPage: 1, total: 1, perPage: 10 } },
        } as never)
        renderList()
        expect(await screen.findByText('KJA-123-AB')).toBeInTheDocument()
        expect(getIncidentById).not.toHaveBeenCalled()
    })

    it('shows the pagination from `lastPage`', async () => {
        vi.mocked(getIncidents).mockResolvedValue({
            message: 'success',
            data: { incidents: [{ ...row('4', 'INC-4'), relationships: { vehicle: { id: 1, registration_number: 'X' } } }], pagination: { current: 1, lastPage: 3, total: 25, perPage: 10 } },
        } as never)
        renderList()
        await waitFor(() => expect(screen.getByText('Page 1 of 3')).toBeInTheDocument())
    })
})
