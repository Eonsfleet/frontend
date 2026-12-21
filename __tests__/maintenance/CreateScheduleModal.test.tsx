import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'
import { CreateMaintenanceScheduleModal } from '@/components/maintenance/CreateScheduleModal'

vi.mock('@/lib/api/maintenance', () => ({
    createSchedule: vi.fn(),
    getChecklistTemplates: vi.fn(),
    createChecklistItem: vi.fn(),
}))
vi.mock('@/lib/api/vendors', () => ({ getVendors: vi.fn().mockResolvedValue({ data: [] }) }))
vi.mock('@/hooks/useVehiclesDropdown', () => ({ useVehiclesDropdown: () => ({ data: { data: [] } }) }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { createSchedule, getChecklistTemplates } from '@/lib/api/maintenance'

// jsdom has no ResizeObserver / scrollIntoView, which the dropdowns (Radix popover + cmdk) use.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
Element.prototype.scrollIntoView ??= function () {}

function renderModal() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return render(
        <QueryClientProvider client={qc}>
            <CreateMaintenanceScheduleModal open onOpenChange={vi.fn()} preselectedVehicleId="5" preselectedVehicleReg="EPE98HM" />
        </QueryClientProvider>,
    )
}

const click = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }))

/** Step 1 → step 2 (vehicle preselected; choose a service category; describe it). */
async function toStep2() {
    fireEvent.click(screen.getByText('What kind of service?').closest('button')!)
    fireEvent.click(await screen.findByText('Preventive'))
    fireEvent.change(screen.getByPlaceholderText(/specific details/i), { target: { value: 'Quarterly oil change' } })
    click(/Configure Logic/i)
    await screen.findByText('Recurring Cycle')
}

describe('Schedule maintenance: required fields', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.mocked(getChecklistTemplates).mockResolvedValue({
            data: { checklists: [{ id: '11', attributes: { name: 'Oil Change Kit' } }] },
        } as never)
    })

    it('says what is missing on step 1, including the required description', async () => {
        renderModal()
        expect(screen.getByText('Required')).toBeInTheDocument() // next to Brief Description
        click(/Configure Logic/i)
        expect(await screen.findByText('Select a service category')).toBeInTheDocument()
        expect(screen.getByText(/the description is required/i)).toBeInTheDocument()
        fireEvent.change(screen.getByPlaceholderText(/specific details/i), { target: { value: 'Oil change' } })
        expect(screen.queryByText(/the description is required/i)).not.toBeInTheDocument()
    })

    it('requires an interval once Recurring is on, and stays on step 2', async () => {
        renderModal()
        await toStep2()
        fireEvent.click(screen.getByRole('switch'))
        expect(screen.getAllByText('Required').length).toBeGreaterThan(0)
        click(/Continue/i)
        expect(await screen.findByText(/a recurring cycle needs an interval/i)).toBeInTheDocument()
        expect(screen.getByText('Recurring Cycle')).toBeInTheDocument() // still on step 2

        fireEvent.change(screen.getByPlaceholderText('e.g. 3'), { target: { value: '3' } })
        expect(screen.queryByText(/a recurring cycle needs an interval/i)).not.toBeInTheDocument()
        click(/Continue/i)
        expect(await screen.findByText(/Standard Checklists/i)).toBeInTheDocument()
    })

    it('requires at least one checklist before moving on', async () => {
        renderModal()
        await toStep2()
        click(/Continue/i) // not recurring: interval optional
        expect(await screen.findByText(/Required — at least one/i)).toBeInTheDocument()
        click(/Continue/i)
        expect(await screen.findByText('Select at least one checklist')).toBeInTheDocument()
        fireEvent.click(screen.getByText('Search & Select Checklists').closest('button')!)
        fireEvent.click(await screen.findByText('Oil Change Kit'))
        expect(screen.queryByText('Select at least one checklist')).not.toBeInTheDocument()
        click(/Continue/i)
        expect(await screen.findByRole('button', { name: /Authorize Plan/i })).toBeInTheDocument()
        expect(createSchedule).not.toHaveBeenCalled()
    })

    it("shows the API's field error on its own step", async () => {
        vi.mocked(createSchedule).mockRejectedValue(
            new AxiosError('422', '422', undefined, undefined, {
                status: 422, statusText: 'Unprocessable', headers: {}, config: { headers: new AxiosHeaders() },
                data: { errors: [{ status: '422', code: 'validation', title: 'Invalid', detail: 'The interval value field is required.', source: { pointer: '/data/attributes/interval_value' } }] },
            } as never),
        )
        renderModal()
        await toStep2()
        click(/Continue/i)
        fireEvent.click(screen.getByText('Search & Select Checklists').closest('button')!)
        fireEvent.click(await screen.findByText('Oil Change Kit'))
        click(/Continue/i)
        click(/Authorize Plan/i)
        await waitFor(() => expect(createSchedule).toHaveBeenCalled())
        expect(await screen.findByText('The interval value field is required.')).toBeInTheDocument()
        expect(screen.getByText('Recurring Cycle')).toBeInTheDocument() // jumped back to step 2
    })
})
