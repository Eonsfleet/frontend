import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { VehicleForm } from '@/components/vehicles/VehicleForm'
import { fieldErrorsFromApi } from '@/components/vehicles/VehicleModal'
import { nearestColorName } from '@/components/vehicles/ColorPicker'

beforeAll(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})

/** Choose a shade in the color picker the way the browser reports it: a change on the color input. */
const pickShade = (hex: string) => fireEvent.change(screen.getByLabelText('Pick a color'), { target: { value: hex } })

describe('required fields on a new vehicle', () => {
    it('marks registration number, make, model and year as required', () => {
        render(<VehicleForm onSubmit={vi.fn()} />)
        for (const label of ['Registration Number', 'Make', 'Model', 'Year', 'Color']) {
            expect(screen.getByText(label, { selector: 'label' }).textContent).toContain('*')
        }
        expect(screen.getByText('Display Number (Optional)', { selector: 'label' }).textContent).not.toContain('*')
    })

    it('blocks a blank submit without calling the backend', async () => {
        const user = userEvent.setup()
        const onSubmit = vi.fn()
        render(<VehicleForm onSubmit={onSubmit} />)
        await user.clear(screen.getByLabelText(/^Year/))
        await user.click(screen.getByRole('button', { name: 'Create Vehicle' }))
        expect(await screen.findByText('Registration number is required')).toBeInTheDocument()
        expect(screen.getByText('Year is required')).toBeInTheDocument()
        expect(screen.getByText('Color is required')).toBeInTheDocument()
        expect(onSubmit).not.toHaveBeenCalled()
    })

    it('rejects a year outside 1900 to 2050, as the backend does', async () => {
        const user = userEvent.setup()
        render(<VehicleForm onSubmit={vi.fn()} />)
        await user.clear(screen.getByLabelText(/^Year/))
        await user.type(screen.getByLabelText(/^Year/), '1800')
        await user.click(screen.getByRole('button', { name: 'Create Vehicle' }))
        expect(await screen.findByText('Enter a year between 1900 and 2050')).toBeInTheDocument()
    })

    it('needs a fuel capacity above 0 and opens the Technical Specs tab to show it', async () => {
        const user = userEvent.setup()
        const onSubmit = vi.fn()
        render(<VehicleForm onSubmit={onSubmit} />)
        await user.type(screen.getByLabelText(/^Registration Number/), 'ABC123')
        await user.type(screen.getByLabelText(/^Make/), 'Toyota')
        await user.type(screen.getByLabelText(/^Model/), 'Camry')
        pickShade('#c3c3c3')
        await user.click(screen.getByRole('button', { name: 'Create Vehicle' }))
        expect(await screen.findByText('Fuel capacity is required and must be greater than 0')).toBeInTheDocument()
        expect(screen.getByRole('tab', { name: 'Technical Specs' })).toHaveAttribute('data-state', 'active')
        expect(onSubmit).not.toHaveBeenCalled()

        await user.type(screen.getByLabelText(/^Fuel Capacity/), '60')
        await user.click(screen.getByRole('button', { name: 'Create Vehicle' }))
        await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
        expect(onSubmit.mock.calls[0][0]).toMatchObject({ registration_number: 'ABC123', fuel_capacity: 60, color: 'silver' })
    })

    it('shows backend errors on their fields and opens the right tab', () => {
        render(<VehicleForm onSubmit={vi.fn()} serverErrors={{ device_id: 'The selected device was not found.' }} />)
        expect(screen.getByText('The selected device was not found.')).toBeInTheDocument()
        expect(screen.getByRole('tab', { name: 'Technical Specs' })).toHaveAttribute('data-state', 'active')
    })
})

describe('the color picker', () => {
    it('turns any shade into the nearest color name, never a hex code', async () => {
        const user = userEvent.setup()
        const onSubmit = vi.fn()
        render(<VehicleForm onSubmit={onSubmit} />)
        await user.type(screen.getByLabelText(/^Registration Number/), 'ABC123')
        await user.type(screen.getByLabelText(/^Make/), 'Toyota')
        await user.type(screen.getByLabelText(/^Model/), 'Camry')
        pickShade('#1f5fe0')
        expect(screen.getByTestId('color-name')).toHaveTextContent('Blue')
        await user.click(screen.getByRole('tab', { name: 'Technical Specs' }))
        await user.type(screen.getByLabelText(/^Fuel Capacity/), '60')
        await user.click(screen.getByRole('button', { name: 'Create Vehicle' }))
        await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
        expect(onSubmit.mock.calls[0][0].color).toBe('blue')
    })

    it('shows nothing chosen until a shade is picked, and white can be picked', () => {
        render(<VehicleForm onSubmit={vi.fn()} />)
        expect(screen.getByTestId('color-name')).toHaveTextContent('Pick a color')
        pickShade('#ffffff')
        expect(screen.getByTestId('color-name')).toHaveTextContent('White')
    })

    it('keeps an existing color that is not in the list', () => {
        const vehicle = { id: '1', attributes: { uuid: 'v', registration_number: 'X1', make: 'A', model: 'B', year: 2019, color: 'Champagne', type: 'car', status: 'active', fuel_capacity: 50, fuel_capacity_unit: 'L' } } as never
        render(<VehicleForm initialData={vehicle} onSubmit={vi.fn()} />)
        expect(screen.getByTestId('color-name')).toHaveTextContent('Champagne')
    })
})

describe('fieldErrorsFromApi', () => {
    it('keys each error by the field in its source pointer', () => {
        const error = { response: { data: { errors: [
            { detail: 'The color field must be a string.', source: { pointer: '/data/attributes/color' } },
            { detail: 'Fuel tank capacity must be greater than 0.', source: { pointer: '/data/attributes/fuel_capacity' } },
            { detail: 'Too low', source: { pointer: '/data/attributes/tire_psi/front_left' } },
            { detail: 'No pointer' },
        ] } } }
        expect(fieldErrorsFromApi(error)).toEqual({
            color: 'The color field must be a string.',
            fuel_capacity: 'Fuel tank capacity must be greater than 0.',
            'tire_psi.front_left': 'Too low',
        })
    })
    it('is empty for an error with no field errors', () => {
        expect(fieldErrorsFromApi(new Error('boom'))).toEqual({})
        expect(fieldErrorsFromApi({ response: { data: { message: 'Asset capacity' } } })).toEqual({})
    })
})

describe('nearestColorName', () => {
    it('maps shades to the nearest vehicle color', () => {
        expect(nearestColorName('#ffffff')).toBe('white')
        expect(nearestColorName('#000000')).toBe('black')
        expect(nearestColorName('#c3c3c3')).toBe('silver')
        expect(nearestColorName('#b91c1c')).toBe('red')
        expect(nearestColorName('#0b1f6b')).toBe('navy')
    })
    it('rejects anything that is not a 6-digit hex', () => {
        expect(nearestColorName('red')).toBeNull()
        expect(nearestColorName('#fff')).toBeNull()
    })
})
