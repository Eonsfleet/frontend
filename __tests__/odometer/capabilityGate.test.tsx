import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.setConfig({ testTimeout: 30000 })

const replace = vi.fn()
vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace, push: vi.fn() }),
    usePathname: () => '/vehicles',
    useParams: () => ({ id: '5' }),
}))

// The only network boundary: the portal's API client. Ledger calls are told apart by URL.
const get = vi.fn()
vi.mock('@/lib/api/client', () => ({
    default: { get: (...a: unknown[]) => get(...a), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}))

vi.mock('@/components/odometer/reviews/ReviewList', () => ({ ReviewList: () => { void import('@/lib/api/client').then(m => m.default.get('/odometer-reviews')); return <div>review list</div> } }))
vi.mock('@/components/odometer/reviews/ReviewDetail', () => ({ ReviewDetail: () => <div>review detail</div> }))
vi.mock('@/components/odometer/ReadingImport', () => ({ ReadingImport: () => <div>reading import</div> }))
vi.mock('@/components/odometer/OdometerSettingsForm', () => ({ OdometerSettingsForm: () => <div>settings form</div> }))
vi.mock('@/components/shared/RoleGate', () => ({ RoleGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }))

import { getOdometerCapability } from '@/lib/api/odometer'
import { useOdometerLedger } from '@/hooks/useOdometerLedger'
import OdometerReviewsPage from '@/app/(portal)/odometer/reviews/page'
import OdometerReviewPage from '@/app/(portal)/odometer/reviews/[id]/page'
import OdometerImportPage from '@/app/(portal)/odometer/import/page'
import OdometerSettingsPage from '@/app/(portal)/settings/odometer/page'

type Answer = 'on' | 'off' | 'fail'
const answer = (a: Answer) =>
    get.mockImplementation((url: string) => {
        if (url !== '/odometer-capability') return Promise.resolve({ data: { data: {} } })
        if (a === 'fail') return Promise.reject({ response: { status: 404 } })
        return Promise.resolve({ data: { message: 'ok', data: { odometer_ledger: a === 'on' }, status: 200 } })
    })

const wrap = (ui: React.ReactElement) =>
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)

const ledgerCalls = () => get.mock.calls.filter(c => c[0] !== '/odometer-capability')

function Probe() {
    const { enabled, isLoading } = useOdometerLedger()
    return <p data-testid="probe">{isLoading ? 'loading' : enabled ? 'enabled' : 'disabled'}</p>
}

beforeEach(() => vi.clearAllMocks())

describe('odometer capability', () => {
    it('reads GET /odometer-capability and is true only for an explicit true', async () => {
        answer('on')
        expect(await getOdometerCapability()).toBe(true)
        expect(get).toHaveBeenCalledWith('/odometer-capability')
        answer('off')
        expect(await getOdometerCapability()).toBe(false)
    })

    it('is off while loading, off when the request fails, on when the answer is true', async () => {
        answer('on')
        const { unmount } = wrap(<Probe />)
        expect(screen.getByTestId('probe')).toHaveTextContent('loading')
        await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('enabled'))
        unmount()

        answer('fail')
        wrap(<Probe />)
        await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('disabled'))
    })
})

const PAGES: [string, () => React.ReactElement, string][] = [
    ['reviews', () => <OdometerReviewsPage />, 'review list'],
    ['review detail', () => <OdometerReviewPage />, 'review detail'],
    ['import', () => <OdometerImportPage />, 'reading import'],
    ['settings', () => <OdometerSettingsPage />, 'settings form'],
]

describe.each(PAGES)('odometer %s page', (_name, page, marker) => {
    it.each<Answer>(['off', 'fail'])('redirects to /vehicles and makes no ledger request when capability is %s', async mode => {
        answer(mode)
        wrap(page())
        await waitFor(() => expect(replace).toHaveBeenCalledWith('/vehicles'))
        expect(screen.queryByText(marker)).not.toBeInTheDocument()
        expect(ledgerCalls()).toEqual([])
    })

    it('renders as before when the capability is on', async () => {
        answer('on')
        wrap(page())
        expect(await screen.findByText(marker)).toBeInTheDocument()
        expect(replace).not.toHaveBeenCalled()
    })
})
